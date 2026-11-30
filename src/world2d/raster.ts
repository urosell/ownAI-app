// Rasterizador de pixel art: dibuja píxel a píxel en un búfer, sin suavizado, y lo convierte en sprites
// con contorno. Nada de three.js: el motor 2D es independiente del 3D.

/** Color empaquetado para Uint32Array sobre ImageData (little-endian: 0xAABBGGRR). */
export type Col = number;

const colCache = new Map<string, Col>();
export function rgb(hex: string, a = 255): Col {
  const key = `${hex}|${a}`;
  let c = colCache.get(key);
  if (c === undefined) {
    const n = parseInt(hex.slice(1), 16);
    c = ((a << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | ((n >> 16) & 255)) >>> 0;
    colCache.set(key, c);
  }
  return c;
}

/** Aclara (k > 0) u oscurece (k < 0) un color hex, con un toque cálido en las sombras. */
const toneCache = new Map<string, string>();
export function tone(hex: string, k: number): string {
  const key = `${hex}|${k}`;
  const hit = toneCache.get(key);
  if (hit) return hit;
  const out = toneRaw(hex, k);
  if (toneCache.size < 20000) toneCache.set(key, out);
  return out;
}
function toneRaw(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (k >= 0) {
    r += (255 - r) * k;
    g += (255 - g) * k;
    b += (240 - b) * k;
  } else {
    // Las sombras tiran a morado-marrón, no a gris: más pixel art, menos foto.
    const t = -k;
    r = r * (1 - t) + 40 * t;
    g = g * (1 - t) + 22 * t;
    b = b * (1 - t) + 40 * t;
  }
  const h = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export const CLEAR: Col = 0;
const alpha = (c: Col) => c >>> 24;

/** Búfer de píxeles con origen desplazado: se dibuja en coordenadas relativas al ancla del sprite. */
export class Px {
  data: Uint32Array;
  constructor(
    public w: number,
    public h: number,
    public ox = 0,
    public oy = 0,
  ) {
    this.data = new Uint32Array(w * h);
  }
  set(x: number, y: number, c: Col) {
    const ix = Math.floor(x) + this.ox;
    const iy = Math.floor(y) + this.oy;
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    this.data[iy * this.w + ix] = c;
  }
  get(x: number, y: number): Col {
    const ix = Math.floor(x) + this.ox;
    const iy = Math.floor(y) + this.oy;
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return 0;
    return this.data[iy * this.w + ix];
  }
  rect(x: number, y: number, w: number, h: number, c: Col) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  /** Polígono convexo; se pinta cada píxel cuyo centro cae dentro (bordes incluidos). `fn` da el color por píxel. */
  poly(pts: [number, number][], c: Col | ((x: number, y: number) => Col)) {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const [x, y] of pts) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
    // Sentido del polígono para que el test valga en ambos órdenes.
    let area = 0;
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      area += ax * by - bx * ay;
    }
    const s = area >= 0 ? 1 : -1;
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
        const cx = x + 0.5;
        const cy = y + 0.5;
        let inside = true;
        for (let i = 0; i < pts.length && inside; i++) {
          const [ax, ay] = pts[i];
          const [bx, by] = pts[(i + 1) % pts.length];
          if (s * ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) < -1e-6) inside = false;
        }
        if (inside) this.set(x, y, typeof c === 'number' ? c : c(x, y));
      }
    }
  }
  /** Dibujo a mano: cada carácter de `rows` es un píxel según la paleta (el punto es transparente). */
  art(rows: string[], pal: Record<string, Col>, x: number, y: number, flip = false) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[flip ? row.length - 1 - i : i];
        if (ch === '.' || ch === ' ') continue;
        const c = pal[ch];
        if (c !== undefined) this.set(x + i, y + j, c);
      }
    });
  }
}

/** Sprite listo para pintar: lienzo, desplazamiento respecto al ancla y máscara para los clics. */
export interface Sprite {
  canvas: HTMLCanvasElement;
  /** Dónde va la esquina superior izquierda respecto al ancla. */
  dx: number;
  dy: number;
  w: number;
  h: number;
  mask: Uint8Array;
}

function toCanvas(w: number, h: number, data: Uint32Array): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h);
  new Uint32Array(img.data.buffer).set(data);
  g.putImageData(img, 0, 0);
  return c;
}

const OUTLINE = '#2a1a1e';

/**
 * Crea un sprite: dibuja en un búfer grande con el ancla en (`ax`, `ay`), recorta lo usado y le pone un
 * contorno de 1 px (el borde oscuro típico del pixel art). `outline: null` lo deja sin contorno.
 */
export function makeSprite(draw: (p: Px) => void, opts: { outline?: string | null; size?: number; at?: [number, number] } = {}): Sprite {
  // Se dibuja en coordenadas de pantalla absolutas (origen = punto 0,0,0 del mundo). El búfer se centra en `at`
  // (un punto de pantalla cerca del objeto) para no tener que cubrir la escena entera.
  const size = opts.size ?? 512;
  const at = opts.at ?? [0, 0];
  const p = new Px(size, size, (size >> 1) - Math.round(at[0]), Math.round(size * 0.6) - Math.round(at[1]));
  draw(p);
  let x0 = size;
  let y0 = size;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (alpha(p.data[y * size + x])) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  if (x1 < 0) {
    return { canvas: toCanvas(1, 1, new Uint32Array(1)), dx: 0, dy: 0, w: 1, h: 1, mask: new Uint8Array(1) };
  }
  const m = opts.outline === null ? 0 : 1;
  const w = x1 - x0 + 1 + m * 2;
  const h = y1 - y0 + 1 + m * 2;
  const out = new Uint32Array(w * h);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) out[(y - y0 + m) * w + (x - x0 + m)] = p.data[y * size + x];
  if (m) {
    const oc = rgb(opts.outline ?? OUTLINE);
    const src = out.slice();
    const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && alpha(src[y * w + x]) === 255;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (!alpha(src[y * w + x]) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) out[y * w + x] = oc;
  }
  const mask = new Uint8Array(w * h);
  // La máscara guarda la opacidad: lo translúcido (cristal) no tapa los clics de detrás.
  for (let i = 0; i < w * h; i++) mask[i] = alpha(out[i]);
  return { canvas: toCanvas(w, h, out), dx: x0 - m - p.ox, dy: y0 - m - p.oy, w, h, mask };
}

/** Versión del sprite con el contorno de otro color (resaltado al pasar el ratón). */
export function recolorOutline(s: Sprite, from: string, to: string): Sprite {
  const g = s.canvas.getContext('2d')!;
  const img = g.getImageData(0, 0, s.w, s.h);
  const d = new Uint32Array(img.data.buffer.slice(0));
  const a = rgb(from);
  const b = rgb(to);
  for (let i = 0; i < d.length; i++) if (d[i] === a) d[i] = b;
  return { ...s, canvas: toCanvas(s.w, s.h, d) };
}
export { OUTLINE };

/** Matriz de Bayer 4×4: tramas de puntos para degradados de luz al estilo pixel art. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function dither(x: number, y: number): number {
  return (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
}
