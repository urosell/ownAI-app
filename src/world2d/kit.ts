// Piezas comunes de las escenas 2D: caché de sprites, resaltado, mesas, sombras, letreros y el contrato de escena.
import type { GameState } from '../engine/state';
import { textMask } from './font';
import { box, footprint, proj, type Tex } from './iso';
import { makeSprite, OUTLINE, recolorOutline, tone, type Px, type Sprite } from './raster';

export type V3 = [number, number, number];

/** Algo que pintar: un sprite, su orden (mayor = más delante) y la estación a la que pertenece. */
export interface Draw {
  key: number;
  s: Sprite;
  station?: string;
  shadow?: boolean;
}

/** Lo que el escenario necesita de cada escena. */
export interface SceneDef {
  id: string;
  bg: string;
  /** Lo que no cambia nunca (suelo, paredes del fondo…), en un solo sprite. */
  background: () => Sprite;
  draws: (s: GameState, t: number) => Draw[];
  labels: Record<string, (s: GameState) => string>;
  enabled?: Record<string, (s: GameState) => boolean>;
  /** Punto al que mira la vista al abrir cada estación. */
  focus: Record<string, V3>;
  home: V3;
}

// ── Caché ────────────────────────────────────────────────

const cache = new Map<string, Sprite>();
/** Sprite cacheado por clave. `at`: un punto del mundo cerca del objeto (para dimensionar el búfer). */
export function sprite(key: string, draw: (p: Px) => void, o: { at?: V3; outline?: string | null; size?: number } = {}): Sprite {
  let s = cache.get(key);
  if (!s) {
    s = makeSprite(draw, { outline: o.outline, size: o.size ?? (o.at ? 256 : 512), at: o.at ? proj(...o.at) : undefined });
    cache.set(key, s);
  }
  return s;
}

const hiCache = new Map<Sprite, Sprite>();
export const HILITE = '#ffd34d';
export function hilite(s: Sprite): Sprite {
  let h = hiCache.get(s);
  if (!h) {
    h = recolorOutline(s, OUTLINE, HILITE);
    hiCache.set(s, h);
  }
  return h;
}

// ── Utilidades ───────────────────────────────────────────

export const hash = (a: number, b: number) => {
  const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return h - Math.floor(h);
};

/** Mesa: cuatro patas y tablero. `extra` pinta lo que hay encima (en el mismo sprite). */
export function table(key: string, cx: number, cz: number, w: number, d: number, h: number, top: string, legs: string, extra?: (p: Px) => void): Sprite {
  return sprite(
    key,
    (p) => {
      const x0 = cx - w / 2;
      const x1 = cx + w / 2;
      const z0 = cz - d / 2;
      const z1 = cz + d / 2;
      const L = 0.1;
      for (const [lx, lz] of [
        [x0 + 0.1, z0 + 0.1],
        [x1 - 0.2, z0 + 0.1],
        [x0 + 0.1, z1 - 0.2],
        [x1 - 0.2, z1 - 0.2],
      ])
        box(p, [lx, 0, lz], [lx + L, h - 0.1, lz + L], { color: legs, rim: false });
      box(p, [x0, h - 0.12, z0], [x1, h, z1], { color: top });
      extra?.(p);
    },
    { at: [cx, h, cz] },
  );
}

/** Sombra en el suelo bajo un objeto (se pinta antes que todo lo demás). */
export function shadow(key: string, x0: number, z0: number, x1: number, z1: number, y = 0): Draw {
  return {
    key: -1000,
    shadow: true,
    s: sprite(`sh|${key}`, (p) => footprint(p, x0, z0, x1, z1, 0.08, y), { outline: null, at: [(x0 + x1) / 2, y, (z0 + z1) / 2] }),
  };
}

/**
 * Textura de letrero: texto de la fuente 3×5 centrado en una cara. `u0`/`v0`: esquina de la cara en el mundo
 * (u a lo largo de la cara, v hacia abajo desde arriba). 16 píxeles de textura por metro.
 */
export function signTex(
  text: string,
  o: { u0: number; u1: number; top: number; bottom: number; along: 'x' | 'z'; bg: string; ink: string; border?: string; under?: Tex },
): Tex {
  // Varias líneas separadas por \n, centradas. En caras a lo largo de z se lee al revés de z (izquierda → derecha en pantalla).
  const lines = text.split('\n').map(textMask);
  const W = Math.round((o.u1 - o.u0) * 16);
  const H = Math.round((o.top - o.bottom) * 16);
  const th = lines.length * 6 - 1;
  const oy = Math.floor((H - th) / 2);
  return (x, y, z, px, py) => {
    const u = o.along === 'x' ? Math.floor((x - o.u0) * 16) : Math.floor((o.u1 - z) * 16);
    const v = Math.floor((o.top - y) * 16);
    if (o.border && (u <= 0 || v <= 0 || u >= W - 1 || v >= H - 1)) return o.border;
    const li = Math.floor((v - oy) / 6);
    const m = lines[li];
    if (m && v >= oy && m.on(u - Math.floor((W - m.w) / 2), v - oy - li * 6)) return o.ink;
    return o.under ? o.under(x, y, z, px, py) : o.bg;
  };
}

export { tone };
