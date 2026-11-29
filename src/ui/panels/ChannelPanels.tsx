// Canales de venta (Fase 2+): app de chat, partners de nube y reparto de la capacidad.
import { B } from '../../engine/balance';
import { fmt, money, pct } from '../../engine/format';
import { activeModel, serviceCapacity } from '../../engine/formulas';
import {
  CHANNEL_LABEL,
  chatDemand,
  chatLimit,
  chatPaidFraction,
  chatPaidUsers,
  chatRevenue,
  chatUsersTarget,
  partnerCancelFee,
  partnerDef,
  partnerDemand,
  partnerMood,
  partnerPerTps,
  partnerUpfront,
  signBlockedReason,
} from '../../engine/phases/channels';
import type { ChannelId, GameState } from '../../engine/state';
import { TIPS } from '../../content/text';
import { Bar, Btn, Panel, Row, Slider, Small, SplitBar, Warn } from '../kit';
import type { Dispatch } from '../types';

export const CHANNEL_COLOR: Record<ChannelId | 'contracts', string> = {
  contracts: '#c98bff',
  cloud: '#6aa9ff',
  subs: '#ffb84d',
  api: '#5fd3bc',
};

// ── Reparto de capacidad ─────────────────────────────────

export function CapacityPanel({ s, d }: { s: GameState; d: Dispatch }) {
  const capacity = serviceCapacity(s);
  const ch = s.channels;
  const free = Math.max(0, capacity - s.servedTps);
  const rows: { id: ChannelId | 'contracts'; label: string }[] = [
    { id: 'contracts', label: 'Contratos (siempre primero)' },
    ...s.channelOrder.map((id) => ({ id, label: CHANNEL_LABEL[id] })),
  ];
  return (
    <Panel title="Reparto de capacidad" id="capacity" aside={`${fmt(s.servedTps)} / ${fmt(capacity)} tok/s`}>
      <SplitBar
        parts={[
          ...rows.map((r) => ({ value: ch[r.id].served, color: CHANNEL_COLOR[r.id] })),
          { value: free, color: '#26232f' },
        ]}
      />
      <Small>Cuando no hay GPUs para todos, se sirve en este orden. El último se queda con lo que sobre.</Small>
      <div className="flex flex-col gap-1.5">
        {rows.map((r) => {
          const c = ch[r.id];
          const short = c.demand > 0 && c.served < c.demand * 0.95;
          const i = r.id === 'contracts' ? -1 : s.channelOrder.indexOf(r.id);
          return (
            <div key={r.id} className="flex items-center gap-2 text-[13px] border border-line px-2 py-1">
              <span className="w-2.5 h-2.5 shrink-0" style={{ background: CHANNEL_COLOR[r.id] }} />
              <span className="flex-1 min-w-0">
                <span className="block truncate">{r.label}</span>
                <span className={`block text-xs tabular-nums ${short ? 'text-bad' : 'text-muted'}`}>
                  {fmt(c.served)} / {fmt(c.demand)} tok/s · +{fmt(c.revenue)} €/s
                </span>
              </span>
              {i >= 0 && (
                <span className="flex gap-1">
                  <Btn small onClick={() => d({ type: 'moveChannel', id: r.id as ChannelId, dir: -1 })} disabled={i === 0} tip="Subir prioridad">
                    ↑
                  </Btn>
                  <Btn small onClick={() => d({ type: 'moveChannel', id: r.id as ChannelId, dir: 1 })} disabled={i === s.channelOrder.length - 1} tip="Bajar prioridad">
                    ↓
                  </Btn>
                </span>
              )}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

// ── App de chat ──────────────────────────────────────────

export function ChatPanel({ s, d }: { s: GameState; d: Dispatch }) {
  const released = !!activeModel(s)?.released;
  if (!s.chat.launched) {
    return (
      <Panel title="OwnAI Chat" id="chat">
        <Small>
          Una app de chat con plan gratis y plan de pago. Ingresos recurrentes que la junta adora, pero los usuarios gastan GPUs aunque no
          paguen, y los que pagan gastan muchas.
        </Small>
        <Btn primary onClick={() => d({ type: 'launchChat' })} disabled={!released || s.money < B.CHAT_LAUNCH_COST} tip={TIPS.launchChat}>
          Lanzar la app · {money(B.CHAT_LAUNCH_COST)}
        </Btn>
        {!released && <Small tone="bad">Necesitas un modelo lanzado.</Small>}
      </Panel>
    );
  }
  const paid = chatPaidUsers(s);
  const limit = chatLimit(s);
  const target = chatUsersTarget(s);
  return (
    <Panel title="OwnAI Chat" id="chat" aside={`${fmt(s.chat.users, { decimals: 0 })} usuarios`}>
      <Row label="Usuarios de pago" tip={TIPS.chatPaid} value={`${fmt(paid, { decimals: 0 })} (${pct(chatPaidFraction(s))})`} />
      <Row label="Usuarios gratis" value={fmt(s.chat.users - paid, { decimals: 0 })} />
      <Row label="Suscripciones" tip={TIPS.chatRevenue} value={`+${fmt(chatRevenue(s))} €/s`} tone="good" />
      <Row label="Consumo" value={`${fmt(chatDemand(s))} tok/s`} />
      <Slider
        label="Precio del plan Plus"
        tip={TIPS.chatPrice}
        value={s.chat.price}
        min={B.CHAT_PRICE_MIN}
        max={B.CHAT_PRICE_MAX}
        step={1}
        onChange={(v) => d({ type: 'setChatPrice', value: v })}
        display={`${fmt(s.chat.price, { decimals: 0 })} € / mes`}
      />
      <div className="flex flex-col gap-1 text-[13px]">
        <span className="text-muted">Límite de mensajes</span>
        <div className="flex gap-1.5">
          {B.CHAT_LIMITS.map((l, i) => (
            <Btn key={l.label} small primary={s.chat.limit === i} onClick={() => d({ type: 'setChatLimit', level: i })} tip={TIPS[`chatLimit${i}`]}>
              {l.label}
            </Btn>
          ))}
        </div>
        <Small>
          Consumo ×{fmt(limit.usage)} · atractivo ×{fmt(limit.appeal)} · conversión ×{fmt(limit.conv)}
        </Small>
      </div>
      <div className="flex flex-col gap-1">
        <Row label="Servicio" tip={TIPS.chatServed} value={pct(s.chat.served)} tone={s.chat.served < 0.8 ? 'bad' : s.chat.served < 0.99 ? 'warn' : 'good'} />
        <Bar value={s.chat.served} color={s.chat.served < 0.8 ? '#ff6b6b' : '#ffb84d'} height={6} />
      </div>
      {s.chat.served < 0.8 && <Warn label="Límites de uso por falta de GPUs: los usuarios se van" tip={TIPS.chatServed} />}
      {target > 0 && <Small>Potencial ahora: {fmt(target, { decimals: 0 })} usuarios (sube con la capacidad del modelo, el hype y la reputación).</Small>}
    </Panel>
  );
}

// ── Partners de nube ─────────────────────────────────────

export function PartnersPanel({ s, d }: { s: GameState; d: Dispatch }) {
  return (
    <Panel title="Partners de nube" id="partners">
      <Small>Revenden tu modelo a sus clientes corporativos. Mucho volumen y estable, pero se quedan una parte y exigen servicio.</Small>
      {B.CLOUD_PARTNERS.map((def) => {
        const deal = s.partners.find((p) => p.id === def.id);
        const blocked = signBlockedReason(s, def.id);
        const upfront = partnerUpfront(s, def);
        return (
          <div key={def.id} className="border border-line p-2 flex flex-col gap-1 text-[13px]">
            <div className="flex justify-between gap-2 flex-wrap">
              <span className="text-ink">{def.name}</span>
              <span className="text-muted text-xs">dentro de "{def.product}"</span>
            </div>
            <Row label="Se quedan" value={`${Math.round(def.share * 100)} % · te pagan ${fmt(partnerPerTps(s, def) * 1e6 / B.TOKEN_SECONDS_PER_REAL_SECOND, { decimals: 2 })} € / M tokens`} />
            <Row label="Tamaño" value={`×${fmt(def.size)}${def.exclusive ? ' · exclusivo' : ''}`} tone={def.exclusive ? 'warn' : undefined} />
            {deal ? (
              <>
                <Row label="Piden" value={`${fmt(partnerDemand(s, deal))} tok/s`} />
                <Row label="Clientes" value={partnerMood(deal.satisfaction)} tone={deal.satisfaction >= 80 ? 'good' : deal.satisfaction >= 40 ? 'warn' : 'bad'} />
                <Bar value={deal.satisfaction / 100} color={deal.satisfaction >= 40 ? '#6aa9ff' : '#ff6b6b'} height={6} />
                <Btn small onClick={() => d({ type: 'cancelPartner', id: def.id })} disabled={s.money < partnerCancelFee(deal)} tip={TIPS.cancelPartner}>
                  Romper acuerdo{deal.upfront > 0 ? ` · devolver ${money(partnerCancelFee(deal))}` : ''}
                </Btn>
              </>
            ) : (
              <>
                {upfront > 0 && <Row label="Adelanto" value={`+${money(upfront)}`} tone="good" />}
                <Btn small primary={!blocked} onClick={() => d({ type: 'signPartner', id: def.id })} disabled={!!blocked} tip={def.exclusive ? TIPS.partnerExclusive : TIPS.partner}>
                  Firmar
                </Btn>
                {blocked && <Small>{blocked}</Small>}
              </>
            )}
          </div>
        );
      })}
      {s.partners.length > 0 && partnerDef(s.partners[0].id) && <Small>Si sus clientes se quedan sin servicio, se van y reclaman el adelanto.</Small>}
    </Panel>
  );
}
