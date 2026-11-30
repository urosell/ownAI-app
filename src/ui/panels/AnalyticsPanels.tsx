// Departamento de analytics (métricas de todo) y plantilla de RRHH (Fase 2+).
import { useState, type ReactNode } from 'react';
import { B } from '../../engine/balance';
import { boardTargets, myBoardCapability } from '../../engine/board';
import { fmt, money, pct, sci } from '../../engine/format';
import {
  activeCapability,
  activeModel,
  arr,
  energyCost,
  gpuSlots,
  ideasPerSecond,
  inferenceGpus,
  leaderboard,
  myRank,
  ownedGpus,
  powerDemandMW,
  powerSupplyMW,
  rentLimit,
  serviceCapacity,
  staffRoles,
  totalFlops,
  totalTokens,
  type StaffRole,
} from '../../engine/formulas';
import { chatPaidUsers, CHANNEL_LABEL } from '../../engine/phases/channels';
import type { GameState, HistoryPoint } from '../../engine/state';
import { STAFF_FIRST, STAFF_LAST, STAFF_TAGLINE, TIPS } from '../../content/text';
import { Btn, Panel, Row, Small, SplitBar } from '../kit';
import { CHANNEL_COLOR } from './ChannelPanels';
import type { Dispatch } from '../types';

// ── Piezas ───────────────────────────────────────────────

const ROLE_COLOR: Record<StaffRole['id'], string> = {
  annotator: '#ff6fa8',
  researcher: '#9fd36a',
  senior: '#5fd3bc',
  pricing: '#f5c542',
  analytics: '#7fa8f0',
  safety: '#b98cf0',
};

interface Part {
  label: string;
  value: number;
  color: string;
}

/** Barra apilada + leyenda con valor y porcentaje de cada parte. */
function Breakdown({ parts, unit = '€/s', total, format = fmt }: { parts: Part[]; unit?: string; total?: number; format?: (n: number) => string }) {
  const shown = parts.filter((p) => p.value > 1e-9);
  const sum = total ?? shown.reduce((a, p) => a + p.value, 0);
  if (shown.length === 0) return <Small>Nada que mostrar todavía.</Small>;
  return (
    <div className="flex flex-col gap-1.5">
      <SplitBar parts={shown.map((p) => ({ value: p.value, color: p.color }))} />
      {shown
        .sort((a, b) => b.value - a.value)
        .map((p) => (
          <div key={p.label} className="flex items-center gap-2 text-[13px]">
            <span className="w-2.5 h-2.5 shrink-0" style={{ background: p.color }} />
            <span className="flex-1 min-w-0 truncate">{p.label}</span>
            <span className="tabular-nums">
              {format(p.value)} {unit}
            </span>
            <span className="w-12 text-right text-muted tabular-nums">{sum > 0 ? pct(p.value / sum) : '—'}</span>
          </div>
        ))}
    </div>
  );
}

/** Mini gráfica de línea hecha a mano. */
function Sparkline({ points, color, label, format }: { points: number[]; color: string; label: string; format: (n: number) => string }) {
  const W = 300;
  const H = 54;
  if (points.length < 2) {
    return (
      <div className="flex flex-col gap-0.5">
        <span className="text-xs text-muted">{label}</span>
        <Small>Recogiendo datos…</Small>
      </div>
    );
  }
  const max = Math.max(...points);
  const min = Math.min(0, ...points);
  const y = (v: number) => 3 + ((max - v) / (max - min || 1)) * (H - 6);
  const xy = points.map((v, i) => `${((i / (points.length - 1)) * W).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = points[points.length - 1];
  const first = points[0];
  const delta = first !== 0 ? last / first - 1 : 0;
  return (
    <div className="flex flex-col gap-0.5">
      <span className="flex justify-between text-xs">
        <span className="text-muted">{label}</span>
        <span className="tabular-nums">
          {format(last)}{' '}
          <span className={delta >= 0 ? 'text-teal' : 'text-bad'}>
            ({delta >= 0 ? '+' : ''}
            {pct(delta)})
          </span>
        </span>
      </span>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="block bg-void" role="img" aria-label={`${label}: ${format(first)} → ${format(last)}`}>
        {min < 0 && <rect x={0} y={y(0)} width={W} height={1} fill="#6b4529" />}
        <polyline points={xy} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 border-t border-line pt-2.5">
      <h3 className="m-0 text-xs uppercase tracking-wider text-amber">{title}</h3>
      {children}
    </div>
  );
}

// ── Cálculos ─────────────────────────────────────────────

export function incomeParts(s: GameState): Part[] {
  const ch = s.channels;
  const wrapper = s.phase >= 1 ? s.users * B.WRAPPER_REVENUE_PER_USER : 0;
  const known = ch.api.revenue + ch.subs.revenue + ch.cloud.revenue + ch.contracts.revenue + wrapper;
  return [
    { label: CHANNEL_LABEL.api, value: ch.api.revenue, color: CHANNEL_COLOR.api },
    { label: 'Suscripciones de la app', value: ch.subs.revenue, color: CHANNEL_COLOR.subs },
    { label: CHANNEL_LABEL.cloud, value: ch.cloud.revenue, color: CHANNEL_COLOR.cloud },
    { label: 'Contratos enterprise', value: ch.contracts.revenue, color: CHANNEL_COLOR.contracts },
    { label: 'Producto de nicho (wrapper)', value: wrapper, color: '#ff6fa8' },
    // Lo que no encaja (eventos, la media móvil que va con retraso…)
    { label: 'Otros', value: Math.max(0, s.revenuePerSecond - known), color: '#8d8aa0' },
  ];
}

export function costParts(s: GameState): Part[] {
  const c = s.costParts;
  const roles = staffRoles(s)
    .filter((r) => r.count > 0)
    .map((r) => ({ label: `Sueldos · ${r.count > 1 ? r.plural : r.label}`, value: r.count * r.salary * s.board.salaryMult, color: ROLE_COLOR[r.id] }));
  return [
    ...roles,
    { label: 'GPUs de consumo (mantenimiento)', value: s.gpus.consumer * B.GPU.consumer.upkeep, color: '#c9a06a' },
    { label: 'GPUs de datacenter (mantenimiento)', value: s.gpus.datacenter * B.GPU.datacenter.upkeep, color: '#5fd3bc' },
    { label: 'GPUs alquiladas', value: s.gpus.rented * B.GPU.rented.rentPerSecond, color: '#e8f0ff' },
    { label: 'Inferencia del wrapper', value: c.wrapper ?? 0, color: '#ff9a2e' },
    { label: 'Penalizaciones de SLA', value: c.sla ?? 0, color: '#e2574c' },
    { label: 'Energía', value: c.frontier ?? 0, color: '#f5c542' },
    { label: 'Otros', value: c.other ?? 0, color: '#8d8aa0' },
  ];
}

/** Quién es dueño de la empresa (%). */
export function ownership(s: GameState): { you: number; investors: number; employees: number } {
  const investors = s.dilution;
  const employees = Math.min(100 - investors, B.EQUITY_POOL_SIZE * s.equityPool);
  return { you: Math.max(0, 100 - investors - employees), investors, employees };
}

// ── Analytics ────────────────────────────────────────────

export function AnalyticsPanel({ s, d }: { s: GameState; d: Dispatch }) {
  if (!s.analyticsTeam) {
    return (
      <Panel title="Analytics" id="analytics">
        <Small>
          Ahora mismo diriges la empresa mirando el saldo del banco. Un equipo de analytics te dice de dónde sale cada euro, adónde va, cuánta
          computación tienes y usas, cuántos usuarios hay y cuánto de la empresa sigue siendo tuyo.
        </Small>
        <div className="grid grid-cols-2 gap-1.5 opacity-50 blur-[2px] select-none pointer-events-none" aria-hidden>
          {['Ingresos por canal', 'Gastos por partida', 'Computación', 'Usuarios', 'Propiedad', 'Histórico'].map((t) => (
            <div key={t} className="border border-line p-2 text-xs">
              {t}
              <div className="h-2 mt-1.5 bg-line-2" />
            </div>
          ))}
        </div>
        <Btn primary onClick={() => d({ type: 'hireAnalytics' })} disabled={s.money < B.ANALYTICS_COST} tip={TIPS.analytics}>
          Contratar equipo de analytics · {money(B.ANALYTICS_COST)} (+{fmt(B.ANALYTICS_SALARY)} €/s)
        </Btn>
      </Panel>
    );
  }

  const net = s.revenuePerSecond - s.costPerSecond;
  const capacity = serviceCapacity(s);
  const flops = totalFlops(s);
  const owners = ownership(s);
  const myStake = (s.valuation * owners.you) / 100;
  const { arrTarget, capTarget } = boardTargets(s);
  const quarterLeft = Math.max(0, B.QUARTER_SECONDS - s.board.timer);
  const rank = myRank(s);
  const lb = leaderboard(s);
  const best = lb.find((x) => !x.you);
  const h: HistoryPoint[] = s.history;
  const slots = gpuSlots(s);
  const staff = staffRoles(s);
  const people = staff.reduce((a, r) => a + r.count * r.people, 0);
  const paid = chatPaidUsers(s);

  return (
    <Panel title="Analytics" id="analytics" aside={`equipo · −${fmt(B.ANALYTICS_SALARY)} €/s`}>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1">
        <Row label="Ingresos" value={`+${fmt(s.revenuePerSecond)} €/s`} tone="good" />
        <Row label="Gastos" value={`−${fmt(s.costPerSecond)} €/s`} tone="bad" />
        <Row label="Margen neto" value={`${net >= 0 ? '+' : ''}${fmt(net)} €/s`} tone={net >= 0 ? 'good' : 'bad'} />
        <Row label="Margen %" value={s.revenuePerSecond > 0 ? pct(net / s.revenuePerSecond) : '—'} tone={net >= 0 ? 'good' : 'bad'} />
        <Row label="Caja" value={money(s.money)} tone={s.money < 0 ? 'bad' : undefined} />
        <Row label="Runway" value={net >= 0 ? '∞ (rentable)' : s.money > 0 ? `${fmt(s.money / -net, { decimals: 0 })} s` : 'sin caja'} tone={net < 0 ? 'warn' : 'good'} />
      </div>

      <Section title="Histórico (últimos minutos)">
        <Sparkline points={h.map((p) => p.revenue - p.cost)} color="#5fd3bc" label="Margen neto" format={(n) => `${fmt(n)} €/s`} />
        <Sparkline points={h.map((p) => p.revenue)} color="#f5c542" label="Ingresos" format={(n) => `${fmt(n)} €/s`} />
        <Sparkline points={h.map((p) => p.valuation)} color="#b98cf0" label="Valoración" format={money} />
        <Sparkline points={h.map((p) => p.users)} color="#ffb84d" label="Usuarios" format={(n) => fmt(n, { decimals: 0 })} />
      </Section>

      <Section title="De dónde sale el dinero">
        <Breakdown parts={incomeParts(s)} />
        <Row label="ARR" value={money(arr(s))} />
        <Row label="ARR de suscripción (vale doble)" value={money(s.channels.subs.revenue * B.ARR_SECONDS_PER_YEAR)} />
      </Section>

      <Section title="Adónde se va">
        <Breakdown parts={costParts(s)} />
        {s.board.salaryMult < 1 && <Small>Sueldos recortados al {pct(s.board.salaryMult)} por la junta.</Small>}
      </Section>

      <Section title="Computación">
        <Row label="Potencia total" value={`${sci(flops)} FLOP/s`} />
        <Row label="GPUs" value={`${fmt(s.gpus.consumer, { decimals: 0 })} consumo · ${fmt(s.gpus.datacenter, { decimals: 0 })} datacenter · ${fmt(s.gpus.rented, { decimals: 0 })} alquiladas`} />
        <Row label="Huecos libres" value={Number.isFinite(slots) ? `${fmt(Math.max(0, slots - ownedGpus(s)), { decimals: 0 })} de ${fmt(slots, { decimals: 0 })}` : 'sin límite'} />
        <Row label="Alquiler máximo" value={`${fmt(rentLimit(s), { decimals: 0 })} GPUs`} />
        <Breakdown
          unit="FLOP/s"
          format={sci}
          parts={[
            { label: 'Entrenamiento', value: flops * s.gpuAlloc, color: '#ff6fa8' },
            { label: 'Inferencia', value: flops * (1 - s.gpuAlloc), color: '#5fd3bc' },
          ]}
        />
        <Row label="Entrenando ahora" value={s.currentRun ? `${s.currentRun.status === 'failed' ? 'fallido' : pct(s.currentRun.progress)}` : 'nada'} />
        <Row label="Inferencia" value={`${fmt(inferenceGpus(s))} GPU equiv. → ${fmt(capacity)} tok/s`} />
        <Row label="Uso de la capacidad" value={capacity > 0 ? pct(s.servedTps / capacity) : '—'} tone={capacity > 0 && s.servedTps / capacity > 0.98 ? 'warn' : undefined} />
        <Breakdown
          unit="tok/s"
          total={capacity}
          parts={[
            { label: 'Contratos', value: s.channels.contracts.served, color: CHANNEL_COLOR.contracts },
            { label: CHANNEL_LABEL.cloud, value: s.channels.cloud.served, color: CHANNEL_COLOR.cloud },
            { label: CHANNEL_LABEL.subs, value: s.channels.subs.served, color: CHANNEL_COLOR.subs },
            { label: CHANNEL_LABEL.api, value: s.channels.api.served, color: CHANNEL_COLOR.api },
            { label: 'Libre', value: Math.max(0, capacity - s.servedTps), color: '#26232f' },
          ]}
        />
        <Row label="Demanda sin servir" value={`${fmt(Math.max(0, s.demandTps - s.servedTps))} tok/s`} tone={s.demandTps > s.servedTps * 1.05 ? 'warn' : undefined} />
        {s.phase >= 3 && (
          <>
            <Row label="Energía" value={`${fmt(powerDemandMW(s))} MW pedidos · ${fmt(powerSupplyMW(s))} MW disponibles`} />
            <Row label="Coste de energía" value={`−${fmt(energyCost(s))} €/s`} tone="bad" />
          </>
        )}
      </Section>

      <Section title="Usuarios y clientes">
        <Row label="App de chat" value={s.chat.launched ? `${fmt(s.chat.users, { decimals: 0 })} (${fmt(paid, { decimals: 0 })} de pago)` : 'sin lanzar'} />
        {s.chat.launched && <Row label="Ingreso medio por usuario" value={s.chat.users > 0 ? `${fmt((s.channels.subs.revenue * B.SECONDS_PER_MONTH) / s.chat.users)} € / mes` : '—'} />}
        {s.niche && <Row label="Producto de nicho" value={`${fmt(s.users, { decimals: 0 })} usuarios`} />}
        <Row label="API" value={`${fmt(s.channels.api.demand)} tok/s pedidos a ${fmt(s.apiPrice)} € / M`} />
        <Row label="Partners de nube" value={s.partners.length ? `${s.partners.length} · ${fmt(s.channels.cloud.demand)} tok/s` : 'ninguno'} />
        <Row label="Contratos enterprise" value={`${s.contracts.filter((c) => c.accepted).length} firmados`} />
      </Section>

      <Section title="Empresa y propiedad">
        <SplitBar
          parts={[
            { value: owners.you, color: '#f5a623' },
            { value: owners.employees, color: '#5fd3bc' },
            { value: owners.investors, color: '#7fa8f0' },
          ]}
        />
        <div className="flex flex-wrap gap-x-4 text-xs">
          <span style={{ color: '#f5a623' }}>■ Tú {fmt(owners.you, { decimals: 1 })} %</span>
          <span style={{ color: '#5fd3bc' }}>■ Empleados {fmt(owners.employees, { decimals: 1 })} %</span>
          <span style={{ color: '#7fa8f0' }}>■ Inversores {fmt(owners.investors, { decimals: 1 })} %</span>
        </div>
        <Row label="Valoración" value={money(s.valuation)} />
        <Row label="Tu parte vale" value={money(myStake)} tone="good" />
        <Row label="Rondas levantadas" value={String(s.roundsRaised)} />
        <Row label="Pico de valoración" value={money(s.stats.peakValuation)} />
        <Row label="Hype · reputación · expectativa" value={`${fmt(s.hype, { decimals: 0 })} · ${fmt(s.reputation, { decimals: 0 })} · ${fmt(s.expectation, { decimals: 0 })}`} />
      </Section>

      <Section title="Junta (este trimestre)">
        <Row label="ARR / objetivo" value={`${money(arr(s))} / ${money(arrTarget)}`} tone={arr(s) >= arrTarget ? 'good' : 'bad'} />
        <Row label="Capacidad / objetivo" value={`${fmt(myBoardCapability(s), { decimals: 0 })} / ${fmt(capTarget, { decimals: 0 })}`} tone={myBoardCapability(s) >= capTarget ? 'good' : 'bad'} />
        <Row label="Quedan" value={`${fmt(quarterLeft, { decimals: 0 })} s del trimestre ${s.board.quarter}`} />
      </Section>

      <Section title="Modelo y competencia">
        <Row label="Modelo servido" value={activeModel(s) ? `${activeModel(s)!.name} · cap. ${fmt(activeCapability(s), { decimals: 0 })}` : '—'} />
        <Row label="Puesto en el ranking" value={`${rank}º de ${lb.length}`} tone={rank <= 3 ? 'good' : undefined} />
        {best && <Row label="Mejor rival" value={`${best.name} · cap. ${fmt(best.cap, { decimals: 0 })}`} />}
        <Row label="Precio de mercado" value={`${fmt(s.marketPrice)} € / M tokens`} />
        <Row label="Datos para entrenar" value={`${sci(totalTokens(s))} tokens`} />
      </Section>

      <Section title="Equipo">
        <Row label="Plantilla" value={`${fmt(people, { decimals: 0 })} personas`} />
        <Row label="Sueldos" value={`−${fmt(s.costParts.salaries ?? 0)} €/s`} tone="bad" />
        <Row label="Ideas" value={`${fmt(s.ideas, { decimals: 0 })} (+${fmt(ideasPerSecond(s))}/s)`} />
      </Section>

      <Btn small onClick={() => d({ type: 'fireAnalytics' })} tip={TIPS.fireAnalytics}>
        Despedir al equipo de analytics
      </Btn>
    </Panel>
  );
}

// ── Plantilla ────────────────────────────────────────────

const ROLE_SEED: Record<StaffRole['id'], number> = { annotator: 3, researcher: 7, senior: 11, pricing: 13, analytics: 17, safety: 19 };

function personName(role: StaffRole['id'], i: number): string {
  const k = ROLE_SEED[role] * 31 + i * 7;
  return `${STAFF_FIRST[(k * 13) % STAFF_FIRST.length]} ${STAFF_LAST[(k * 5 + i) % STAFF_LAST.length]}`;
}

const MAX_LISTED = 40;

export function StaffPanel({ s }: { s: GameState }) {
  const [open, setOpen] = useState<string | null>(null);
  const roles = staffRoles(s).filter((r) => r.count > 0);
  const mult = s.board.salaryMult;
  const total = roles.reduce((a, r) => a + r.count * r.salary, 0) * mult;
  const people = roles.reduce((a, r) => a + r.count * r.people, 0);
  return (
    <Panel title="Plantilla" id="staff" aside={`${fmt(people, { decimals: 0 })} personas · −${fmt(total)} €/s`}>
      <Small>
        Fichar tiene un precio de entrada (lo que pagas al contratar) y luego cada rango cobra un sueldo por segundo. 1 s de juego es 1 hora:
        el sueldo anual es ×{fmt(B.ARR_SECONDS_PER_YEAR, { decimals: 0 })}.
      </Small>
      {roles.length === 0 && <Small>No hay nadie en nómina. Solo tú.</Small>}
      {roles.map((r) => {
        const each = r.salary * mult;
        const isOpen = open === r.id;
        return (
          <div key={r.id} className="border border-line text-[13px]">
            <button
              className="w-full flex items-center gap-2 px-2 py-1.5 bg-transparent border-0 text-left text-ink font-mono text-[13px] cursor-pointer hover:bg-void"
              onClick={() => setOpen(isOpen ? null : r.id)}
              aria-expanded={isOpen}
            >
              <span className="w-2.5 h-2.5 shrink-0" style={{ background: ROLE_COLOR[r.id] }} />
              <span className="flex-1 min-w-0">
                <span className="block truncate">
                  {isOpen ? '▾' : '▸'} {r.count > 1 ? r.plural : r.label} × {fmt(r.count, { decimals: 0 })}
                </span>
                <span className="block text-xs text-muted">
                  Rango: {r.rank} · {fmt(each)} €/s {r.team ? 'por equipo' : 'cada uno'} · {money(each * B.ARR_SECONDS_PER_YEAR)}/año
                </span>
              </span>
              <span className="tabular-nums text-bad">−{fmt(each * r.count)} €/s</span>
            </button>
            {isOpen && (
              <ul className="m-0 px-2 pb-2 list-none flex flex-col gap-0.5 max-h-56 overflow-y-auto">
                {Array.from({ length: Math.min(r.count, MAX_LISTED) }, (_, i) => (
                  <li key={i} className="flex justify-between gap-2 text-xs border-t border-line pt-0.5">
                    <span className="min-w-0 truncate">
                      {r.team
                        ? `${r.label} ${r.count > 1 ? i + 1 : ''}: ${Array.from({ length: r.people }, (_, k) => personName(r.id, i * r.people + k).split(' ')[0]).join(', ')}`
                        : personName(r.id, i)}
                      <span className="text-muted"> · {STAFF_TAGLINE[r.id]}</span>
                    </span>
                    <span className="tabular-nums shrink-0">{fmt(each)} €/s</span>
                  </li>
                ))}
                {r.count > MAX_LISTED && <li className="text-xs text-muted pt-0.5">…y {fmt(r.count - MAX_LISTED, { decimals: 0 })} más con el mismo sueldo.</li>}
              </ul>
            )}
          </div>
        );
      })}
    </Panel>
  );
}
