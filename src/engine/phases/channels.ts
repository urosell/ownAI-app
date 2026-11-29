// Canales de venta (Fase 2+): app de chat por suscripción, partners de nube y API.
// Los tres se reparten la misma capacidad de inferencia; los contratos enterprise van siempre primero.
import { B } from '../balance';
import { earn, spend } from '../economy';
import { activeCapability, activeModel, apiDemand, clamp, marketGrowth, rlhfDemandFactor, serviceCapacity } from '../formulas';
import { addLog } from '../log';
import type { ChannelId, ChannelStats, GameState, PartnerDeal } from '../state';
import { fmt, money } from '../format';

export type PartnerDef = (typeof B.CLOUD_PARTNERS)[number];

export const CHANNEL_LABEL: Record<ChannelId, string> = { subs: 'App de chat', cloud: 'Partners de nube', api: 'API' };

const capFactor = (s: GameState) => {
  const m = activeModel(s);
  return m?.released ? (activeCapability(s) / B.DEMAND_CAP_REF) ** B.DEMAND_CAP_EXP : 0;
};

/** € por token/s servido a precio de API (1 s de juego = 3.600 s de tokens). */
const perTps = (pricePerM: number) => (pricePerM * B.TOKEN_SECONDS_PER_REAL_SECOND) / 1e6;

// ── App de chat ──────────────────────────────────────────

export function chatLimit(s: GameState) {
  return B.CHAT_LIMITS[clamp(Math.round(s.chat.limit), 0, B.CHAT_LIMITS.length - 1)];
}

/** Usuarios (gratis + pago) a los que tiende la app con servicio completo. */
export function chatUsersTarget(s: GameState): number {
  if (!s.chat.launched || s.phase < 2) return 0;
  return B.CHAT_USERS_BASE * capFactor(s) * (1 + s.hype / 100) * (0.5 + s.reputation / 100) * rlhfDemandFactor(s) * marketGrowth(s) * chatLimit(s).appeal;
}

/** Fracción de usuarios que paga, según el precio del plan y el límite de uso. */
export function chatPaidFraction(s: GameState): number {
  const p = clamp(s.chat.price, B.CHAT_PRICE_MIN, B.CHAT_PRICE_MAX);
  return clamp(B.CHAT_CONV_BASE * (B.CHAT_PRICE_START / p) ** B.CHAT_CONV_EXP * chatLimit(s).conv, 0, B.CHAT_CONV_MAX);
}

export function chatPaidUsers(s: GameState): number {
  return s.chat.users * chatPaidFraction(s);
}

/** tok/s que pide la app: los gratis gastan poco, los de pago mucho (y más con límite generoso). */
export function chatDemand(s: GameState): number {
  const paid = chatPaidUsers(s);
  const free = s.chat.users - paid;
  return (free * B.CHAT_TOKENS_FREE + paid * B.CHAT_TOKENS_PAID) * chatLimit(s).usage;
}

/** €/s de las suscripciones (pagan aunque haya límites de uso: por eso se van). */
export function chatRevenue(s: GameState): number {
  return (chatPaidUsers(s) * s.chat.price) / B.SECONDS_PER_MONTH;
}

export function launchChat(s: GameState): void {
  if (s.phase < 2 || s.chat.launched || !activeModel(s)?.released) return;
  if (!spend(s, B.CHAT_LAUNCH_COST)) return;
  s.chat.launched = true;
  addLog(s, 'success', 'Lanzas OwnAI Chat: plan gratis y plan Plus. La landing tiene un botón enorme y una letra pequeña aún más grande.');
}

export function setChatPrice(s: GameState, value: number): void {
  if (!Number.isFinite(value)) return;
  s.chat.price = clamp(value, B.CHAT_PRICE_MIN, B.CHAT_PRICE_MAX);
}

export function setChatLimit(s: GameState, level: number): void {
  s.chat.limit = clamp(Math.round(level), 0, B.CHAT_LIMITS.length - 1);
}

// ── Partners de nube ─────────────────────────────────────

export function partnerDef(id: string): PartnerDef | undefined {
  return B.CLOUD_PARTNERS.find((p) => p.id === id);
}

/** tok/s que piden los clientes del partner (no dependen de tu precio de API: el partner pone el suyo). */
export function partnerDemand(s: GameState, deal: PartnerDeal): number {
  const def = partnerDef(deal.id);
  if (!def) return 0;
  const ramp = clamp((s.t - deal.signedAt) / B.CLOUD_RAMP_SECONDS, 0, 1);
  return B.CLOUD_BASE * def.size * capFactor(s) * marketGrowth(s) * ramp;
}

/** € que te llegan por cada tok/s servido: precio de mercado menos lo que se queda el partner. */
export function partnerPerTps(s: GameState, def: PartnerDef): number {
  return perTps(s.marketPrice) * (1 - def.share);
}

export function partnerUpfront(s: GameState, def: PartnerDef): number {
  return def.upfront > 0 ? Math.max(B.CLOUD_UPFRONT_MIN, def.upfront * s.valuation) : 0;
}

export function signBlockedReason(s: GameState, id: string): string | null {
  const def = partnerDef(id);
  if (!def || s.phase < 2) return 'Aún no.';
  if (!activeModel(s)?.released) return 'Primero lanza un modelo.';
  if (s.partners.some((p) => p.id === id)) return 'Ya tienes un acuerdo con ellos.';
  const excl = s.partners.find((p) => partnerDef(p.id)?.exclusive);
  if (excl) return `Tu acuerdo con ${partnerDef(excl.id)!.name} es exclusivo.`;
  if (def.exclusive && s.partners.length > 0) return 'Piden exclusividad: rompe antes tus otros acuerdos.';
  return null;
}

export function signPartner(s: GameState, id: string): void {
  if (signBlockedReason(s, id)) return;
  const def = partnerDef(id)!;
  const upfront = partnerUpfront(s, def);
  s.money += upfront;
  s.partners.push({ id, signedAt: s.t, satisfaction: 100, upfront });
  addLog(
    s,
    'success',
    `Firmas con ${def.name}: tu modelo estará dentro de ${def.product}. Se quedan el ${Math.round(def.share * 100)} % de lo que facturen` +
      (upfront > 0 ? ` y te adelantan ${money(upfront)} en "créditos estratégicos".` : '.'),
  );
}

export function partnerCancelFee(deal: PartnerDeal): number {
  return deal.upfront * B.CLOUD_CANCEL_REFUND;
}

export function cancelPartner(s: GameState, id: string): void {
  const deal = s.partners.find((p) => p.id === id);
  if (!deal || !spend(s, partnerCancelFee(deal))) return;
  s.partners = s.partners.filter((p) => p !== deal);
  const def = partnerDef(id);
  addLog(s, 'fail', `Rompes con ${def?.name ?? id}.` + (deal.upfront > 0 ? ` Devuelves el adelanto con intereses: ${money(partnerCancelFee(deal))}.` : ' Sus clientes migran a otro modelo en una tarde.'));
}

// ── Prioridad de canales ─────────────────────────────────

export function moveChannel(s: GameState, id: ChannelId, dir: number): void {
  const i = s.channelOrder.indexOf(id);
  const j = i + Math.sign(dir);
  if (i < 0 || j < 0 || j >= s.channelOrder.length) return;
  const order = [...s.channelOrder];
  [order[i], order[j]] = [order[j], order[i]];
  s.channelOrder = order;
}

// ── Reparto de la capacidad ──────────────────────────────

const stats = (): ChannelStats => ({ demand: 0, served: 0, revenue: 0 });

/**
 * Reparte la capacidad: primero los contratos (SLA), luego los canales en el orden elegido.
 * Cobra, aplica las consecuencias de quedarse corto y devuelve la penalización (€/s) de los SLA.
 */
export function tickChannels(s: GameState, dt: number, onApi: (demand: number, free: number) => void): number {
  const capacity = serviceCapacity(s);
  const cap = activeCapability(s);
  const ch = { subs: stats(), cloud: stats(), api: stats(), contracts: stats() };
  let free = capacity;
  let penalty = 0;

  // Contratos enterprise
  for (const c of s.contracts.filter((x) => x.accepted)) {
    const okCap = cap >= c.minCapability;
    const served = okCap ? Math.min(free, c.tokensPerSecond) : 0;
    free -= served;
    const frac = c.tokensPerSecond > 0 ? served / c.tokensPerSecond : 1;
    const got = c.revenuePerSecond * frac;
    earn(s, got * dt);
    ch.contracts.demand += c.tokensPerSecond;
    ch.contracts.served += served;
    ch.contracts.revenue += got;
    if (frac < 0.999) {
      const lost = c.revenuePerSecond * (1 - frac);
      penalty += lost * B.CONTRACT_SLA_PENALTY;
      c.breached += lost * B.CONTRACT_SLA_PENALTY * dt;
    }
  }

  for (const id of s.channelOrder) {
    if (id === 'subs') {
      const demand = chatDemand(s);
      const served = Math.min(Math.max(0, free), demand);
      free -= served;
      const frac = demand > 0 ? served / demand : 1;
      s.chat.served = frac;
      const revenue = chatRevenue(s);
      earn(s, revenue * dt);
      Object.assign(ch.subs, { demand, served, revenue });
      // Usuarios: tienden al objetivo, que cae si les pones límites de uso por falta de GPUs.
      const target = chatUsersTarget(s) * (B.CHAT_THROTTLE_FLOOR + (1 - B.CHAT_THROTTLE_FLOOR) * frac);
      s.chat.users += (target - s.chat.users) * Math.min(1, B.CHAT_APPROACH * dt);
      if (s.chat.users < 1 && target < 1) s.chat.users = 0;
      if (s.chat.launched && frac < 0.8) s.reputation = clamp(s.reputation + B.CHAT_THROTTLE_REP * dt, 0, 100);
    } else if (id === 'cloud') {
      for (const deal of [...s.partners]) {
        const def = partnerDef(deal.id);
        if (!def) continue;
        const demand = partnerDemand(s, deal);
        const served = Math.min(Math.max(0, free), demand);
        free -= served;
        const frac = demand > 0 ? served / demand : 1;
        const revenue = served * partnerPerTps(s, def);
        earn(s, revenue * dt);
        ch.cloud.demand += demand;
        ch.cloud.served += served;
        ch.cloud.revenue += revenue;
        deal.satisfaction = clamp(
          deal.satisfaction + (frac >= 0.95 ? B.CLOUD_SAT_RECOVER : -B.CLOUD_SAT_DROP * (1 - frac)) * dt,
          0,
          100,
        );
        if (deal.satisfaction <= 0) {
          // Se van y reclaman el adelanto.
          s.partners = s.partners.filter((p) => p !== deal);
          s.money -= deal.upfront;
          s.reputation = clamp(s.reputation + B.CLOUD_SAT_REP, 0, 100);
          addLog(
            s,
            'fail',
            `${def.name} rompe el acuerdo: sus clientes llevaban semanas sin servicio.` + (deal.upfront > 0 ? ` Reclaman el adelanto (${money(deal.upfront)}).` : ''),
          );
        }
      }
    } else {
      const demand = apiDemand(s);
      const served = Math.min(Math.max(0, free), demand);
      const revenue = served * perTps(s.apiPrice);
      earn(s, revenue * dt);
      Object.assign(ch.api, { demand, served, revenue });
      onApi(demand, Math.max(0, free));
      free -= served;
    }
  }

  s.channels = ch;
  s.servedTps = capacity - Math.max(0, free);
  s.demandTps = ch.contracts.demand + ch.subs.demand + ch.cloud.demand + ch.api.demand;
  return penalty;
}

/** Texto corto del estado de un partner para la UI. */
export function partnerMood(sat: number): string {
  if (sat >= 80) return 'contentos';
  if (sat >= 40) return 'molestos';
  return `a punto de irse (${fmt(sat, { decimals: 0 })})`;
}
