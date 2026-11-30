import { money, perSecond, fmt } from '../engine/format';
import { arr } from '../engine/formulas';
import type { GameState } from '../engine/state';
import { PHASE_NAMES } from '../content/text';
import { HELP } from '../content/help';
import { Tip } from './kit';

function Stat({ label, children, tone }: { label: string; children: React.ReactNode; tone?: string }) {
  return (
    <div className="flex flex-col min-w-0">
      <span className="text-xs truncate">
        <Tip text={HELP[`bar:${label}`] ?? HELP[label]} className="text-muted" below>
          {label}
        </Tip>
      </span>
      <span className={`text-lg sm:text-xl font-medium tabular-nums whitespace-nowrap ${tone ?? ''}`}>{children}</span>
    </div>
  );
}

export function TopBar({ s, onHelp }: { s: GameState; onHelp?: () => void }) {
  const net = s.revenuePerSecond - s.costPerSecond;
  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center gap-x-8 gap-y-2 bg-panel border-2 border-line px-4 py-3">
      <div className="flex flex-col gap-0.5 shrink-0">
        <div className="font-pixel text-[28px] leading-none text-amber">OwnAI</div>
        <div className="text-xs text-muted hidden xl:block">Build your own AI empire and get rich with hype</div>
      </div>
      {/* Cada KPI tiene su hueco fijo: si un número cambia de ancho, no empuja a los demás. */}
      <div className="grow basis-full sm:basis-0 min-w-0 grid grid-cols-[repeat(auto-fit,minmax(7.75rem,1fr))] gap-x-6 gap-y-2">
        <Stat label="Dinero" tone={s.money < 0 ? 'text-bad' : undefined}>
          {money(s.money)}
        </Stat>
        <Stat label="Ingresos" tone={net >= 0 ? 'text-teal' : 'text-bad'}>
          {perSecond(net)}
        </Stat>
        {s.phase >= 2 && <Stat label="ARR">{money(arr(s))}</Stat>}
        {s.phase >= 2 && <Stat label="Valoración">{money(s.valuation)}</Stat>}
        {(s.phase >= 1 || s.hype > 0) && <Stat label="Hype">{fmt(s.hype, { decimals: 0 })}</Stat>}
        <div className="flex flex-col min-w-0 col-span-2">
          <span className="text-xs"><Tip text={HELP.Fase} className="text-muted" below>Fase</Tip></span>
          <span className="font-pixel text-lg text-amber whitespace-nowrap truncate">
            {s.phase} · {PHASE_NAMES[s.phase]}
          </span>
        </div>
      </div>
      {onHelp && (
        <button
          type="button"
          onClick={onHelp}
          aria-label="Cómo se juega"
          title="Cómo se juega"
          className="pixel-box shrink-0 w-10 h-10 grid place-items-center font-pixel text-lg text-amber bg-void border-2 border-line-2 cursor-pointer hover:border-amber"
        >
          ?
        </button>
      )}
    </header>
  );
}
