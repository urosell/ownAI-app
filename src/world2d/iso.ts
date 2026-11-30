// Proyección isométrica 2:1 (la de casi todo el pixel art isométrico) y cajas con tres caras sombreadas.
// Mundo en metros, como el 3D: x a la derecha-abajo, z hacia el espectador-abajo, y hacia arriba.
import { Px, rgb, tone, type Col } from './raster';

/** Medio ancho de 1 m en x o z, su medio alto y la altura en píxeles de 1 m vertical. */
export const HX = 16;
export const HY = 8;
export const VY = 20;

export function proj(x: number, y: number, z: number): [number, number] {
  return [Math.round((x - z) * HX), Math.round((x + z) * HY - y * VY)];
}

/** Coordenadas del mundo de un píxel que cae sobre un plano conocido. */
export const unproj = {
  /** Plano horizontal y = y0. */
  top(sx: number, sy: number, y0: number): [number, number, number] {
    const a = sx / HX;
    const b = (sy + y0 * VY) / HY;
    return [(a + b) / 2, y0, (b - a) / 2];
  },
  /** Plano z = z0 (cara que mira al espectador por la izquierda). */
  front(sx: number, sy: number, z0: number): [number, number, number] {
    const x = sx / HX + z0;
    return [x, ((x + z0) * HY - sy) / VY, z0];
  },
  /** Plano x = x0 (cara que mira al espectador por la derecha). */
  side(sx: number, sy: number, x0: number): [number, number, number] {
    const z = x0 - sx / HX;
    return [x0, ((x0 + z) * HY - sy) / VY, z];
  },
};

export type Tex = (x: number, y: number, z: number, px: number, py: number) => string;

export interface BoxOpts {
  /** Color base; las caras salen de él (arriba más clara, derecha más oscura). */
  color: string;
  top?: Tex;
  left?: Tex;
  right?: Tex;
  /** Brillo en la arista vertical delantera. */
  rim?: boolean;
}

/** Caja alineada con los ejes: [x0, y0, z0] – [x1, y1, z1]. Pinta solo las tres caras visibles. */
export function box(p: Px, a: [number, number, number], b: [number, number, number], o: BoxOpts) {
  const [x0, y0, z0] = a;
  const [x1, y1, z1] = b;
  const cTop = tone(o.color, 0.14);
  const cLeft = o.color;
  const cRight = tone(o.color, -0.22);
  const solid = (hex: string) => rgb(hex);
  const texFn = (t: Tex | undefined, base: string, plane: (sx: number, sy: number) => [number, number, number]): Col | ((x: number, y: number) => Col) =>
    t
      ? (sx, sy) => {
          const [wx, wy, wz] = plane(sx + 0.5, sy + 0.5);
          return rgb(t(wx, wy, wz, sx, sy));
        }
      : solid(base);
  // Cara delantera-izquierda (z = z1).
  p.poly([proj(x0, y0, z1), proj(x1, y0, z1), proj(x1, y1, z1), proj(x0, y1, z1)], texFn(o.left, cLeft, (sx, sy) => unproj.front(sx, sy, z1)));
  // Cara delantera-derecha (x = x1).
  p.poly([proj(x1, y0, z1), proj(x1, y0, z0), proj(x1, y1, z0), proj(x1, y1, z1)], texFn(o.right, cRight, (sx, sy) => unproj.side(sx, sy, x1)));
  // Tapa.
  p.poly([proj(x0, y1, z0), proj(x1, y1, z0), proj(x1, y1, z1), proj(x0, y1, z1)], texFn(o.top, cTop, (sx, sy) => unproj.top(sx, sy, y1)));
  if (o.rim !== false) {
    // Arista vertical delantera un pelín más clara: da volumen sin degradados.
    const [cx, cyTop] = proj(x1, y1, z1);
    const [, cyBot] = proj(x1, y0, z1);
    const c = rgb(tone(o.color, 0.08));
    for (let y = cyTop + 1; y < cyBot; y++) p.set(cx, y, c);
    // Borde delantero de la tapa, con brillo.
    const hi = rgb(tone(o.color, 0.3));
    const [lx, ly] = proj(x0, y1, z1);
    const [rx, ry] = proj(x1, y1, z0);
    line(p, lx, ly, cx, cyTop, hi);
    line(p, cx, cyTop, rx, ry, hi);
  }
}

/** Línea de píxeles (Bresenham). */
export function line(p: Px, x0: number, y0: number, x1: number, y1: number, c: Col) {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    p.set(x0, y0, c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

/** Sombra en el suelo: la huella del objeto, algo ampliada. Se pinta semitransparente bajo todo. */
export function footprint(p: Px, x0: number, z0: number, x1: number, z1: number, grow = 0.08, y = 0) {
  p.poly(
    [proj(x0 - grow, y, z0 - grow), proj(x1 + grow, y, z0 - grow), proj(x1 + grow, y, z1 + grow), proj(x0 - grow, y, z1 + grow)],
    rgb('#1a0c08', 90),
  );
}
