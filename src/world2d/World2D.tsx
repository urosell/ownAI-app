// Mundo en pixel art 2D: elige la escena según la fase (garaje en 0–1, campus en la 2, laboratorio frontera en la 3).
import type { GameState } from '../engine/state';
import { CAMPUS_2D } from './campus';
import { FRONTIER_2D } from './frontier';
import { GARAGE_2D } from './garage';
import { Stage } from './Stage';

export default function World2D({ s, selected, onSelect }: { s: GameState; selected: string | null; onSelect: (id: string) => void }) {
  const def = s.phase >= 3 ? FRONTIER_2D : s.phase >= 2 ? CAMPUS_2D : GARAGE_2D;
  return <Stage key={def.id} def={def} s={s} selected={selected} onSelect={onSelect} />;
}
