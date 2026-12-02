// Botones de mejoras de investigación, con niveles y su efecto explicado al pasar el ratón.
import { B } from '../engine/balance';
import { UPGRADE_LABEL } from '../engine/actions';
import { fmt } from '../engine/format';
import { canBuyUpgrade, nextUpgrade, upgradeAvailable, upgradeLevel, upgradeMaxLevel } from '../engine/formulas';
import type { GameState } from '../engine/state';
import { Chip } from './kit';
import type { Dispatch } from './types';

const pct = (x: number) => `${Math.round(x * 100)} %`;
const mult = (x: number) => `×${fmt(x, { decimals: 2 })}`;

/** Efecto total de una mejora en el nivel indicado. */
export function upgradeEffect(id: string, lvl: number): string {
  switch (id) {
    case 'checkpoints': {
      const [a, b] = B.RESUME_COST_BY_LEVEL[lvl - 1];
      return `Si un entrenamiento falla puedes reanudarlo pagando el ${pct(a)}–${pct(b)} de lo gastado.`;
    }
    case 'monitoring':
      return `+${pct(lvl * B.MONITORING_P)} de probabilidad de éxito${lvl === 1 ? '. Además, nadie vuelve a hacer rm -rf sobre los checkpoints.' : '.'}`;
    case 'fastNetwork':
      return `Los entrenamientos van ${mult(B.FAST_NETWORK_SPEED ** lvl)} más rápido: las GPUs esperan menos a la red.`;
    case 'ownCluster':
      return `Entrenar (también SFT y evaluaciones) cuesta un ${pct(1 - B.OWN_CLUSTER_COST ** lvl)} menos.`;
    case 'contextCache':
      return `Cada GPU sirve ${mult(B.OPT.contextCache.eff ** lvl)} tokens sin perder capacidad.`;
    case 'quantization':
      return `Cada GPU sirve ${mult(B.OPT.quantization.eff)} tokens, pero el modelo pierde ${-B.OPT.quantization.cap} de capacidad.`;
    case 'distillation':
      return `Cada GPU sirve ${mult(B.OPT.distillation.eff)} tokens, pero el modelo pierde ${-B.OPT.distillation.cap} de capacidad.`;
    case 'synthetic':
      return `Puedes generar ${fmt(B.SYNTHETIC_RATE_BY_LEVEL[lvl - 1])} tokens/s de datos sintéticos. Si pasan del 40 % del dataset, el modelo colapsa.`;
    case 'reasoning':
      return `+${B.REASONING_CAP_BY_LEVEL[lvl - 1]} de capacidad en los preentrenamientos nuevos.`;
    default:
      return '';
  }
}

export function upgradeTip(s: GameState, id: string): string {
  const lvl = upgradeLevel(s, id);
  const max = upgradeMaxLevel(id);
  const n = nextUpgrade(s, id);
  if (!n) return max > 1 ? `Nivel máximo. ${upgradeEffect(id, lvl)}` : upgradeEffect(id, lvl);
  const next = `${max > 1 ? `Nivel ${n.level}: ` : ''}${upgradeEffect(id, n.level)}`;
  const now = lvl > 0 ? `Ahora: ${upgradeEffect(id, lvl)}\n` : '';
  const lock = upgradeAvailable(s, id) ? '' : ` (se desbloquea en la Fase ${n.phase})`;
  return `${now}${next}${lock}`;
}

export function UpgradeChip({ s, d, id, label = UPGRADE_LABEL[id] }: { s: GameState; d: Dispatch; id: string; label?: string }) {
  const lvl = upgradeLevel(s, id);
  const max = upgradeMaxLevel(id);
  const n = nextUpgrade(s, id);
  const tip = upgradeTip(s, id);
  const lvlTxt = (l: number) => (max > 1 ? ` ${l}/${max}` : '');
  if (!n || !upgradeAvailable(s, id)) {
    if (lvl === 0) return null;
    return (
      <Chip done tip={tip}>
        {label}
        {lvlTxt(lvl)} ✓
      </Chip>
    );
  }
  return (
    <Chip tip={tip} disabled={!canBuyUpgrade(s, id)} onClick={() => d({ type: 'buyUpgrade', id })}>
      {label}
      {lvlTxt(n.level)} · {fmt(n.cost)} ideas
    </Chip>
  );
}

export function UpgradeChips({ s, d, ids }: { s: GameState; d: Dispatch; ids: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5 text-xs">
      {ids.map((id) => (
        <UpgradeChip key={id} s={s} d={d} id={id} />
      ))}
    </div>
  );
}
