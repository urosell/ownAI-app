// Fase 2 · Scale-up en pixel art 2D: el mismo campus que en 3D (oficinas a la izquierda, centro de datos a
// la derecha, canales de venta en el césped), con muros bajos para ver dentro. Lee el estado; nunca lo cambia.
import { B } from '../engine/balance';
import { arr, totalTokens } from '../engine/formulas';
import { fmt } from '../engine/format';
import type { GameState } from '../engine/state';
import { C, cloud, person, tree } from './art';
import { textMask } from './font';
import { box, line, proj, type Tex } from './iso';
import { hash, shadow, signTex, sprite, type Draw, type SceneDef, type V3 } from './kit';
import { dither, rgb, tone, type Px } from './raster';

// ── Plano (igual que el 3D) ──────────────────────────────
const OFF = { x0: -15, x1: -1, z0: -6, z1: 6 };
const DC = { x0: 1.5, x1: 15, z0: -6, z1: 6 };
const COL_W = (OFF.x1 - OFF.x0) / 3;
const colX = (c: number) => OFF.x0 + COL_W * (c + 0.5);
const rowZ = (r: number) => (r === 0 ? -3 : 3);
const FY = 0.2; // suelo de los edificios
const WALL_H = 3.0;
const LOW_H = 0.55;
const TERRAIN = { x0: -20, x1: 20, z0: -8, z1: 14 };

const ROOMS = {
  research: { c: 0, r: 0, label: 'Investigación', floor: '#b8c9e8' },
  data: { c: 1, r: 0, label: 'Anotación y datos', floor: '#d9cbb0' },
  hype: { c: 2, r: 0, label: 'Marketing', floor: '#f3b6cf' },
  talent: { c: 0, r: 1, label: 'RRHH', floor: '#c9e3b8' },
  board: { c: 1, r: 1, label: 'Junta', floor: '#c7b8de' },
  api: { c: 2, r: 1, label: 'Negocio', floor: '#f6d9a0' },
} as const;
type RoomId = keyof typeof ROOMS;
const center = (id: RoomId): [number, number] => [colX(ROOMS[id].c), rowZ(ROOMS[id].r)];

const SAND = '#d9cfbf';
const GRASS = '#86b56f';
const OUTER = '#c98f6a';
const INNER = '#e9dccb';
const DCWALL = '#8d8aa0';

// ── Texturas ─────────────────────────────────────────────

const inRect = (x: number, z: number, x0: number, x1: number, z0: number, z1: number) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
const PATHS: [number, number, number, number][] = [
  [-0.85, 1.35, -4, 13],
  [-18, 18, 7, 9],
  [colX(1) - 1.3, colX(1) + 1.3, 6.1, 7.7],
];

/** Césped con matas y tréboles; caminos de arena con piedrecitas y borde. */
export const ground: Tex = (x, _y, z, px, py) => {
  const tu = Math.floor(x * 16);
  const tv = Math.floor(z * 16);
  for (const [x0, x1, z0, z1] of PATHS) {
    if (inRect(x, z, x0, x1, z0, z1)) {
      const edge = x - x0 < 0.07 || x1 - x < 0.07 || z - z0 < 0.07 || z1 - z < 0.07;
      if (edge) return tone(SAND, -0.18);
      const h = hash(tu, tv);
      if (h > 0.96) return tone(SAND, -0.12);
      if (h < 0.03) return tone(SAND, 0.15);
      return SAND;
    }
  }
  const h = hash(tu * 0.7, tv * 1.3);
  const big = hash(Math.floor(tu / 6), Math.floor(tv / 6));
  if (h > 0.97) return tone(GRASS, 0.2);
  if (h < 0.04) return tone(GRASS, -0.18);
  // Manchas grandes de dos verdes con trama en la frontera.
  return big > 0.55 + dither(px, py) * 0.15 ? tone(GRASS, 0.05) : GRASS;
};

/** Moqueta de cada sala: base con un dibujo suave de rombos. */
const carpet =
  (base: string): Tex =>
  (x, _y, z) => {
    const u = Math.floor(x * 16);
    const v = Math.floor(z * 16);
    if ((u + v) % 8 === 0 || (u - v) % 8 === 0) return tone(base, -0.06);
    return base;
  };

/** Suelo del centro de datos: baldosas técnicas grises y el pasillo frío azul. */
const dcFloor: Tex = (x, _y, z) => {
  if (inRect(x, z, DC.x0 + 0.5, DC.x1 - 0.5, 1.35, 1.85)) return '#3f6a8a';
  if (inRect(x, z, DC.x0 + 0.1, 6.2, 2.4, 5.9)) return (Math.floor(x * 4) + Math.floor(z * 4)) % 2 ? '#9aa8c8' : '#a6b3d0';
  const u = Math.floor(x * 16) % 12;
  const v = Math.floor(z * 16) % 12;
  if (u === 0 || v === 0) return '#4a4658';
  return '#5a5668';
};

/** Fachada de ladrillo visto con ventanas. */
const brick =
  (base: string, windows: (u: number, y: number) => boolean): Tex =>
  (x, y, z) => {
    const along = Math.abs(z) > 5.9 ? x : z;
    if (windows(along, y)) {
      const v = Math.floor(y * 16);
      const u = Math.floor(along * 16);
      if (u % 13 === 0 || v % 9 === 0) return '#e9dccb';
      return (u + v) % 7 === 0 ? '#d7ecfa' : '#a9d3f0';
    }
    const v = Math.floor(y * 16);
    const row = Math.floor(v / 3);
    const u = Math.floor(along * 16) + (row % 2) * 3;
    if (v % 3 === 0 || u % 6 === 0) return tone(base, -0.16);
    return hash(Math.floor(u / 6), row) > 0.8 ? tone(base, 0.06) : base;
  };

/** Chapa metálica con rejillas de ventilación. */
const metalWall: Tex = (x, y) => {
  const v = Math.floor(y * 16);
  const u = Math.floor(x * 16);
  for (let k = 0; k < 6; k++) {
    const vx = DC.x0 + 1.6 + k * 2.2;
    if (Math.abs(x - vx) < 0.65 && y > 1.95 && y < 2.65) return v % 3 === 0 ? '#5a5668' : '#76738a';
  }
  if (u % 24 === 0) return tone(DCWALL, -0.15);
  return v % 2 ? DCWALL : tone(DCWALL, 0.04);
};

// ── Fondo estático ───────────────────────────────────────

function background() {
  return sprite('c|bg', (p) => paintCampus(p, true), { size: 2048 });
}

/** Pinta el campus fijo (losas, fachadas, letreros). `terrain`: también su parcela de césped con bordes de tierra. */
export function paintCampus(p: Px, terrain: boolean) {
      if (terrain) box(p, [TERRAIN.x0, -0.5, TERRAIN.z0], [TERRAIN.x1, 0, TERRAIN.z1], { color: '#6a4a32', top: ground, rim: false });
      // Oficinas: losa, moquetas y fachadas altas (fondo e izquierda).
      box(p, [OFF.x0 - 0.2, 0, OFF.z0 - 0.2], [OFF.x1 + 0.2, FY, OFF.z1 + 0.2], { color: '#d8d0c4', rim: false });
      box(p, [OFF.x0 - 0.25, 0, OFF.z0 - 0.25], [OFF.x1 + 0.25, FY + WALL_H, OFF.z0 + 0.05], {
        color: OUTER,
        left: brick(OUTER, (u, y) => y > 1.6 + FY && y < 2.7 + FY && [0, 1, 2].some((c) => Math.abs(u - colX(c)) < 1.2)),
        rim: false,
      });
      box(p, [OFF.x0 - 0.25, 0, OFF.z0 + 0.05], [OFF.x0 + 0.05, FY + WALL_H, OFF.z1 + 0.25], {
        color: OUTER,
        right: brick(tone(OUTER, -0.12), () => false),
        rim: false,
      });
      // Logo OwnAI sobre la fachada.
      box(p, [colX(1) - 2.3, FY + WALL_H, OFF.z0 - 0.2], [colX(1) + 2.3, FY + WALL_H + 1.1, OFF.z0 + 0.05], {
        color: C.dark,
        left: signTex('OwnAI', { u0: colX(1) - 2.3, u1: colX(1) + 2.3, top: FY + WALL_H + 1.1, bottom: FY + WALL_H, along: 'x', bg: '#2e2a3a', ink: C.amber, border: '#4a4058' }),
      });
      // Centro de datos: losa, suelo técnico, fachada trasera de chapa y letrero.
      box(p, [DC.x0 - 0.2, 0, DC.z0 - 0.2], [DC.x1 + 0.2, FY, DC.z1 + 0.2], { color: '#5a5668', top: dcFloor, rim: false });
      box(p, [DC.x0 - 0.25, 0, DC.z0 - 0.25], [DC.x1 + 0.25, FY + WALL_H + 0.6, DC.z0 + 0.05], { color: DCWALL, left: metalWall, rim: false });
      const dcx = (DC.x0 + DC.x1) / 2;
      box(p, [dcx - 2.8, FY + WALL_H + 0.9, DC.z0 - 0.2], [dcx + 2.8, FY + WALL_H + 2.0, DC.z0 + 0.05], {
        color: C.dark,
        left: signTex('CENTRO DE DATOS', { u0: dcx - 2.8, u1: dcx + 2.8, top: FY + WALL_H + 2.0, bottom: FY + WALL_H + 0.9, along: 'x', bg: '#2e2a3a', ink: C.teal, border: '#4a4058' }),
      });
}

// ── Muros bajos (en tramos, para que se ordenen bien con lo que hay delante y detrás) ──

function wall(id: string, axis: 'x' | 'z', at: number, a: number, b: number, h: number, color: string, thick: number): Draw[] {
  const out: Draw[] = [];
  const n = Math.max(1, Math.round(b - a));
  const step = (b - a) / n;
  for (let i = 0; i < n; i++) {
    const s0 = a + i * step;
    const s1 = s0 + step;
    const mid = (s0 + s1) / 2;
    const lo: V3 = axis === 'x' ? [s0, FY, at - thick / 2] : [at - thick / 2, FY, s0];
    const hi: V3 = axis === 'x' ? [s1, FY + h, at + thick / 2] : [at + thick / 2, FY + h, s1];
    const key = axis === 'x' ? mid + at + thick / 2 : at + thick / 2 + mid;
    out.push({
      key,
      s: sprite(`c|w|${id}|${i}`, (p) => box(p, lo, hi, { color, rim: i === n - 1 }), { outline: null, at: [(lo[0] + hi[0]) / 2, FY, (lo[2] + hi[2]) / 2] }),
    });
  }
  return out;
}

const WALLS: Draw[] = [
  ...wall('of1', 'x', OFF.z1 + 0.1, OFF.x0 - 0.2, colX(1) - 0.8, LOW_H + 0.2, OUTER, 0.3),
  ...wall('of2', 'x', OFF.z1 + 0.1, colX(1) + 0.8, OFF.x1 + 0.2, LOW_H + 0.2, OUTER, 0.3),
  ...wall('ofr', 'z', OFF.x1 + 0.1, OFF.z0 - 0.2, OFF.z1 + 0.2, LOW_H + 0.2, OUTER, 0.3),
  ...wall('p1', 'z', OFF.x0 + COL_W, OFF.z0, OFF.z1, LOW_H, INNER, 0.22),
  ...wall('p2', 'z', OFF.x0 + 2 * COL_W, OFF.z0, OFF.z1, LOW_H, INNER, 0.22),
  ...wall('pm', 'x', 0, OFF.x0, OFF.x1, LOW_H, INNER, 0.22),
  ...wall('dcl', 'z', DC.x0 - 0.1, DC.z0 - 0.2, DC.z1 + 0.2, LOW_H + 0.2, DCWALL, 0.3),
  ...wall('dcr', 'z', DC.x1 + 0.1, DC.z0 - 0.2, DC.z1 + 0.2, LOW_H + 0.2, DCWALL, 0.3),
  ...wall('dcf', 'x', DC.z1 + 0.1, DC.x0 - 0.2, DC.x1 + 0.2, LOW_H + 0.2, DCWALL, 0.3),
  ...wall('crx', 'x', 2.2, DC.x0, 6.3, LOW_H, '#b7b1c4', 0.15),
  ...wall('crz', 'z', 6.3, 2.2, DC.z1, LOW_H, '#b7b1c4', 0.15),
];

/** Cristalera de la sala de control: un vidrio translúcido con marco. */
function glass(): Draw[] {
  const pane = (id: string, lo: V3, hi: V3, key: number): Draw => ({
    key,
    s: sprite(
      `c|glass|${id}`,
      (p) => {
        const c = rgb('#bfe3f5', 70);
        const frame = rgb('#d8d2e2');
        if (lo[2] === hi[2]) {
          p.poly([proj(lo[0], lo[1], lo[2]), proj(hi[0], lo[1], lo[2]), proj(hi[0], hi[1], lo[2]), proj(lo[0], hi[1], lo[2])], c);
          line(p, ...proj(lo[0], hi[1], lo[2]), ...proj(hi[0], hi[1], lo[2]), frame);
        } else {
          p.poly([proj(lo[0], lo[1], lo[2]), proj(lo[0], lo[1], hi[2]), proj(lo[0], hi[1], hi[2]), proj(lo[0], hi[1], lo[2])], c);
          line(p, ...proj(lo[0], hi[1], lo[2]), ...proj(lo[0], hi[1], hi[2]), frame);
        }
      },
      { outline: null, at: [(lo[0] + hi[0]) / 2, 1.4, (lo[2] + hi[2]) / 2] },
    ),
  });
  return [pane('x', [DC.x0, FY + LOW_H, 2.2], [6.3, 2.3, 2.2], 8.6), pane('z', [6.3, FY + LOW_H, 2.2], [6.3, 2.3, 6.0], 10.5)];
}

// ── Piezas ───────────────────────────────────────────────

/** Mesa genérica a cierta altura de suelo. */
export function tableAt(p: Px, cx: number, cz: number, w: number, d: number, h: number, top: string, legs: string, y0 = FY) {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const z0 = cz - d / 2;
  const z1 = cz + d / 2;
  for (const [lx, lz] of [
    [x0 + 0.08, z0 + 0.08],
    [x1 - 0.16, z0 + 0.08],
    [x0 + 0.08, z1 - 0.16],
    [x1 - 0.16, z1 - 0.16],
  ])
    box(p, [lx, y0, lz], [lx + 0.08, y0 + h - 0.08, lz + 0.08], { color: legs, rim: false });
  box(p, [x0, y0 + h - 0.08, z0], [x1, y0 + h, z1], { color: top });
}

/** Pantalla que mira al espectador: `fn(u, v)` en texels (16/m) con origen arriba a la izquierda. */
export function screenFace(x0: number, x1: number, y0: number, y1: number, fn: (u: number, v: number) => string): Tex {
  return (x, y) => {
    const u = Math.floor((x - x0) * 16);
    const v = Math.floor((y1 - y) * 16);
    if (u < 1 || v < 1 || u >= Math.round((x1 - x0) * 16) - 1 || v >= Math.round((y1 - y0) * 16) - 1) return C.dark;
    return fn(u - 1, v - 1);
  };
}

/** Puesto: mesa blanca, monitor mirando a quien se sienta (de espaldas a nosotros) y la persona. */
export function desk(id: string, x: number, z: number, who: number | null, screen: string, frame: number, station: string, shirt?: string, y0 = FY, typing = true): Draw[] {
  const out: Draw[] = [
    {
      key: x + z,
      station,
      s: sprite(
        `c|desk|${id}|${screen}`,
        (p) => {
          tableAt(p, x, z, 1.15, 0.7, 0.78, C.white, C.metal, y0);
          box(p, [x - 0.05, y0 + 0.78, z - 0.2], [x + 0.05, y0 + 0.92, z - 0.12], { color: C.dark, rim: false });
          box(p, [x - 0.28, y0 + 0.92, z - 0.22], [x + 0.28, y0 + 1.28, z - 0.16], {
            color: C.dark,
            left: screenFace(x - 0.28, x + 0.28, y0 + 0.92, y0 + 1.28, (u, v) => (v % 2 === 1 && u < 2 + ((v * 3) % 5) ? tone(screen, -0.35) : screen)),
          });
          box(p, [x - 0.21, y0 + 0.78, z + 0.04], [x + 0.21, y0 + 0.81, z + 0.2], { color: '#4a4058', rim: false });
        },
        { at: [x, y0 + 0.8, z] },
      ),
    },
  ];
  if (who !== null) {
    const f = typing ? frame : 0;
    out.push({ key: x + z + 0.55, station, s: sprite(`c|p|${id}|${who}|${f}|${shirt ?? ''}`, (p) => person(p, ...proj(x, y0 + 0.42, z + 0.55), who, 'back', f, shirt), { at: [x, y0 + 0.8, z + 0.55] }) });
  }
  return out;
}

export function personAt(id: string, x: number, y: number, z: number, i: number, facing: 'front' | 'back', frame: number, station: string, shirt?: string, key = x + z): Draw {
  return { key, station, s: sprite(`c|p|${id}|${i}|${facing}|${frame}|${shirt ?? ''}`, (p) => person(p, ...proj(x, y, z), i, facing, frame, shirt), { at: [x, y + 0.5, z] }) };
}

export function plant(id: string, x: number, z: number, station: string, y0 = FY): Draw {
  return {
    key: x + z,
    station,
    s: sprite(
      `c|plant|${id}`,
      (p) => {
        box(p, [x - 0.18, y0, z - 0.18], [x + 0.18, y0 + 0.35, z + 0.18], { color: '#c46a4a' });
        const [ax, ay] = proj(x, y0 + 0.35, z);
        p.art(['..L.L..', '.LLlLL.', 'LLlLLlL', '.LLLLL.', '..lLl..'], { L: rgb('#6cae62'), l: rgb('#4f8a49') }, ax - 3, ay - 5);
      },
      { at: [x, y0 + 0.4, z] },
    ),
  };
}

/** Pizarra/panel en la pared del fondo de una sala (cara que mira al espectador). */
function wallBoard(id: string, x0: number, x1: number, y0: number, y1: number, z: number, color: string, tex: Tex, station: string): Draw {
  return { key: x0 + z - 0.5, station, s: sprite(`c|board|${id}`, (p) => box(p, [x0, y0, z - 0.08], [x1, y1, z], { color, left: tex }), { at: [(x0 + x1) / 2, (y0 + y1) / 2, z] }) };
}

// ── Salas ────────────────────────────────────────────────

function research(s: GameState, frame: number): Draw[] {
  const [cx, cz] = center('research');
  const juniors = Math.min(6, s.researchers);
  const seniors = Math.min(6 - juniors, s.seniorResearchers);
  const n = juniors + seniors;
  const notes = Math.min(14, Math.ceil(Math.log2(s.ideas + 1)));
  const zb = cz - 2.6;
  const out: Draw[] = [];
  const noteCols = [C.amber, C.pink, C.teal];
  const boardTex = (bx: number, k: number): Tex => (x, y) => {
    const u = Math.floor((x - (bx - 0.85)) * 16);
    const v = Math.floor((FY + 2.28 - y) * 16);
    if (u <= 0 || v <= 0 || u >= 26 || v >= 16) return C.metal;
    // Fórmulas a rotulador.
    for (let l = 0; l < 3; l++) if (v === 3 + l * 4 && u > 2 + l && u < 10 + ((l + k) % 2) * 8 && u % 4 !== 0) return [C.dark, '#3f6a8a', C.red][l];
    // Pósits (las ideas).
    for (let q = 0; q < notes; q++) {
      const nx = cx - 1.65 + (q % 7) * 0.55;
      const ny = FY + 2.2 - Math.floor(q / 7) * 0.3;
      if (Math.abs(x - nx) < 0.09 && Math.abs(y - ny) < 0.09) return noteCols[q % 3];
    }
    return C.white;
  };
  for (const [k, wx] of [-0.95, 0.95].entries()) {
    const bx = cx + wx;
    out.push(wallBoard(`res${k}|${notes}`, bx - 0.85, bx + 0.85, FY + 1.22, FY + 2.28, zb, C.white, boardTex(bx, k), 'research'));
  }
  const spots: [number, number][] = [
    [-1.4, -0.9],
    [0, -0.9],
    [1.4, -0.9],
    [-1.4, 1.0],
    [0, 1.0],
    [1.4, 1.0],
  ];
  spots.forEach(([dx, dz], k) => out.push(...desk(`res${k}`, cx + dx, cz + dz, k < n ? 20 + k : null, C.green, frame + k, 'research', k >= juniors && k < n ? C.white : undefined)));
  out.push(plant('res', cx + 1.9, cz - 2.4, 'research'));
  return out;
}

function dataRoom(s: GameState, frame: number): Draw[] {
  const [cx, cz] = center('data');
  const n = Math.min(8, s.annotators);
  const boxes = Math.min(10, Math.max(1, Math.ceil(Math.log10(totalTokens(s) + 1) - 6)));
  const out: Draw[] = [];
  const zs = cz - 2.55;
  out.push({
    key: cx + zs,
    station: 'data',
    s: sprite(
      `c|shelf|${boxes}`,
      (p) => {
        for (const px of [-1.75, 1.75]) box(p, [cx + px - 0.04, FY, zs - 0.3], [cx + px + 0.04, FY + 1.5, zs + 0.3], { color: C.woodDark, rim: false });
        for (let k = 0; k < boxes; k++) {
          const bx = cx - 1.35 + (k % 5) * 0.68;
          const by = FY + (k < 5 ? 0.64 : 1.34);
          box(p, [bx - 0.3, by, zs - 0.22], [bx + 0.3, by + 0.45, zs + 0.22], { color: C.cardboard, top: (x) => (Math.abs(x - bx) < 0.05 ? '#e6d3a4' : tone(C.cardboard, 0.14)) });
        }
        for (const y of [0.56, 1.26]) box(p, [cx - 1.8, FY + y, zs - 0.3], [cx + 1.8, FY + y + 0.08, zs + 0.3], { color: C.woodDark });
      },
      { at: [cx, FY + 0.8, zs] },
    ),
  });
  for (let k = 0; k < 8; k++) {
    const px = cx - 1.6 + (k % 4) * 1.07;
    const pz = cz + (k < 4 ? -0.7 : 1.2);
    out.push({
      key: px + pz,
      station: 'data',
      s: sprite(
        `c|ann|${k}`,
        (p) => {
          box(p, [px - 0.04, FY, pz - 0.04], [px + 0.04, FY + 0.7, pz + 0.04], { color: C.metal, rim: false });
          box(p, [px - 0.45, FY + 0.7, pz - 0.27], [px + 0.45, FY + 0.76, pz + 0.27], { color: C.white });
          box(p, [px - 0.21, FY + 0.76, pz - 0.18], [px + 0.21, FY + 1.04, pz - 0.14], { color: '#4a4560', left: () => '#7fa8f0' });
        },
        { at: [px, FY + 0.8, pz] },
      ),
    });
    if (k < n) out.push(personAt(`ann${k}`, px, FY + 0.42, pz + 0.5, 30 + k, 'back', frame + k, 'data'));
  }
  return out;
}

function marketing(s: GameState, frame: number, t: number): Draw[] {
  const [cx, cz] = center('hype');
  const hot = s.hype > 60;
  const n = Math.min(4, 1 + Math.floor(s.hype / 25));
  const fill = Math.max(0.05, s.hype / 100);
  const zb = cz - 2.6;
  const out: Draw[] = [];
  const flick = hot && Math.floor(t * 3) % 4 === 0;
  const ink = flick ? '#ffd0e4' : hot ? '#ff8fbe' : C.pink;
  out.push(
    wallBoard(
      `neon|${ink}`,
      cx - 1.7,
      cx + 1.7,
      FY + 1.77,
      FY + 2.52,
      zb,
      C.dark,
      signTex('MOVE FAST,\nRAISE ROUNDS', { u0: cx - 1.7, u1: cx + 1.7, top: FY + 2.52, bottom: FY + 1.77, along: 'x', bg: '#2e2a3a', ink, border: '#4a4058' }),
      'hype',
    ),
  );
  [C.teal, C.amber, C.violet].forEach((col, k) => {
    const px = cx - 1.8 + k * 0.7;
    out.push(wallBoard(`mkp${k}`, px - 0.27, px + 0.27, FY + 0.72, FY + 1.48, zb + 0.02, col, (_x, y) => (Math.floor((y - FY) * 16) % 5 === 0 ? tone(col, 0.25) : col), 'hype'));
  });
  // Termómetro de hype.
  const tx = cx + 1.95;
  out.push({
    key: tx + zb + 0.1,
    station: 'hype',
    s: sprite(
      `c|thermo|${Math.round(fill * 20)}`,
      (p) => {
        box(p, [tx - 0.1, FY + 0.5, zb], [tx + 0.1, FY + 1.85, zb + 0.12], { color: C.white });
        box(p, [tx - 0.05, FY + 0.5, zb + 0.12], [tx + 0.05, FY + 0.55 + 1.25 * (Math.round(fill * 20) / 20), zb + 0.14], { color: C.red, rim: false });
        box(p, [tx - 0.15, FY + 0.3, zb + 0.02], [tx + 0.15, FY + 0.58, zb + 0.16], { color: C.red });
      },
      { at: [tx, FY + 1, zb] },
    ),
  });
  const poufs: [number, number][] = [
    [-1.3, 0.2],
    [0.1, 1.0],
    [1.4, 0.1],
    [-0.4, 1.9],
  ];
  const pc = [C.pink, C.amber, C.teal, C.violet];
  poufs.forEach(([dx, dz], k) => {
    const x = cx + dx;
    const z = cz + dz;
    out.push({ key: x + z - 0.05, station: 'hype', s: sprite(`c|pouf|${k}`, (p) => box(p, [x - 0.35, FY, z - 0.35], [x + 0.35, FY + 0.4, z + 0.35], { color: pc[k] }), { at: [x, FY, z] }) });
    if (k < n) out.push(personAt(`mk${k}`, x, FY + 0.36, z, 40 + k, k % 2 ? 'back' : 'front', hot ? frame + k : 0, 'hype'));
  });
  // Mesita con megáfono.
  const mx = cx + 1.5;
  const mz = cz + 1.8;
  out.push({
    key: mx + mz,
    station: 'hype',
    s: sprite(
      'c|mega',
      (p) => {
        box(p, [mx - 0.04, FY, mz - 0.04], [mx + 0.04, FY + 0.52, mz + 0.04], { color: C.metal, rim: false });
        box(p, [mx - 0.3, FY + 0.52, mz - 0.3], [mx + 0.3, FY + 0.58, mz + 0.3], { color: C.white });
        const [ax, ay] = proj(mx, FY + 0.58, mz);
        p.art(['......AA', '...AAAAA', 'aAAAAAAA', '...AAAAA', '......AA'], { A: rgb(C.amber), a: rgb(C.dark) }, ax - 4, ay - 6);
      },
      { at: [mx, FY + 0.6, mz] },
    ),
  });
  return out;
}

function talent(s: GameState): Draw[] {
  const [cx, cz] = center('talent');
  const waiting = Math.min(3, 1 + Math.floor((s.researchers + s.seniorResearchers) / 4));
  const equity = Math.max(0.02, s.equityPool);
  const out: Draw[] = [];
  const zb = cz - 2.66;
  // Panel de corcho con la tarta de equity y el cartel.
  const eq = Math.round(equity * 24) / 24;
  const pieX = cx - 0.9;
  const pieY = FY + 1.75;
  const notice = signTex('SE BUSCA\nGENIO', { u0: cx + 0.0, u1: cx + 1.5, top: FY + 2.03, bottom: FY + 1.48, along: 'x', bg: C.white, ink: '#7a2f2a' });
  const cork: Tex = (x, y, z, px, py) => {
    const dx = x - pieX;
    const dy = y - pieY;
    const r = Math.hypot(dx, dy * 1.0);
    if (r < 0.5) {
      const a = (Math.atan2(dx, dy) / (Math.PI * 2) + 1) % 1;
      return a < eq ? C.amber : C.white;
    }
    if (x > cx && x < cx + 1.5 && y > FY + 1.48 && y < FY + 2.03) return notice(x, y, z, px, py);
    return hash(Math.floor(x * 16), Math.floor(y * 16)) > 0.85 ? '#b0875c' : '#c49a6c';
  };
  out.push({
    key: cx + zb,
    station: 'talent',
    s: sprite(
      `c|cork|${eq}`,
      (p) => {
        for (const px of [-1.6, 1.6]) box(p, [cx + px - 0.05, FY, zb - 0.05], [cx + px + 0.05, FY + 1.15, zb + 0.05], { color: C.woodDark, rim: false });
        box(p, [cx - 1.8, FY + 1.15, zb - 0.05], [cx + 1.8, FY + 2.35, zb + 0.05], { color: '#c49a6c', left: cork });
      },
      { at: [cx, FY + 1.5, zb] },
    ),
  });
  // Mesa de entrevistas: reclutadora (de frente) y candidato (de espaldas).
  const ix = cx + 0.2;
  const iz = cz - 0.6;
  out.push(personAt('rec', ix, FY + 0.42, iz - 0.75, 11, 'front', 0, 'talent'));
  out.push({
    key: ix + iz,
    station: 'talent',
    s: sprite(
      'c|interview',
      (p) => {
        tableAt(p, ix, iz, 1.6, 0.9, 0.78, C.wood, C.woodDark);
        for (let k = 0; k < 3; k++) box(p, [ix - 0.25 + k * 0.05, FY + 0.78 + k * 0.02, iz - 0.2], [ix + 0.05 + k * 0.05, FY + 0.8 + k * 0.02, iz + 0.2], { color: C.white, rim: false });
      },
      { at: [ix, FY + 0.8, iz] },
    ),
  });
  out.push(personAt('cand', ix, FY + 0.42, iz + 0.8, 12, 'back', 0, 'talent'));
  // Candidatos esperando.
  for (let k = 0; k < 3; k++) {
    const x = cx - 1.85;
    const z = cz + 0.6 + k * 0.75;
    out.push({ key: x + z - 0.05, station: 'talent', s: sprite(`c|wchair|${k}`, (p) => box(p, [x - 0.25, FY, z - 0.25], [x + 0.25, FY + 0.42, z + 0.25], { color: C.metal }), { at: [x, FY, z] }) });
    if (k < waiting) out.push(personAt(`wait${k}`, x, FY + 0.4, z, 13 + k, 'front', 0, 'talent'));
  }
  out.push(plant('tal', cx + 1.9, cz - 2.3, 'talent'));
  const fx = cx + 1.9;
  const fz = cz + 1.6;
  out.push({
    key: fx + fz,
    station: 'talent',
    s: sprite('c|filing', (p) => box(p, [fx - 0.3, FY, fz - 0.25], [fx + 0.3, FY + 1.1, fz + 0.25], { color: C.metal, left: (_x, y) => (Math.floor((y - FY) * 16) % 6 === 0 ? tone(C.metal, -0.3) : C.metal) }), { at: [fx, FY + 0.5, fz] }),
  });
  return out;
}

function boardRoom(s: GameState, frame: number): Draw[] {
  const [cx, cz] = center('board');
  const up = s.valuationMult >= 1 && arr(s) >= s.board.lastArr;
  const out: Draw[] = [];
  const sx0 = cx - 1.1;
  const sx1 = cx + 1.1;
  const sy0 = FY + 1.02;
  const sy1 = FY + 2.27;
  const zs = cz - 2.45;
  const pts = up ? [0.85, 0.7, 0.75, 0.5, 0.4, 0.2] : [0.25, 0.3, 0.5, 0.45, 0.7, 0.85];
  const col = up ? C.green : C.red;
  const label = textMask(up ? '▲ ARR' : '▼ ARR');
  out.push({
    key: cx + zs,
    station: 'board',
    s: sprite(
      `c|chart|${up}`,
      (p) => {
        box(p, [cx - 0.06, FY, zs - 0.12], [cx + 0.06, sy0, zs - 0.04], { color: C.dark, rim: false });
        box(p, [sx0, sy0, zs - 0.08], [sx1, sy1, zs], {
          color: C.dark,
          left: screenFace(sx0, sx1, sy0, sy1, (u, v) => {
            const W = 33;
            const H = 18;
            if (label.on(u - (W - label.w - 1), v - 1)) return col;
            const fx = (u / W) * (pts.length - 1);
            const i = Math.min(pts.length - 2, Math.floor(fx));
            const yv = (pts[i] + (pts[i + 1] - pts[i]) * (fx - i)) * H;
            if (Math.abs(v - yv) < 1) return col;
            return v % 5 === 0 ? '#2e2a3a' : '#1f1c29';
          }),
        });
      },
      { at: [cx, FY + 1.6, zs] },
    ),
  });
  const tx = cx - 0.3;
  const sides: [number, number, 'front' | 'back'][] = [
    [-0.9, -0.95, 'front'],
    [0.3, -0.95, 'front'],
    [-0.9, 0.95, 'back'],
    [0.3, 0.95, 'back'],
  ];
  sides.forEach(([dx, dz, f], k) => {
    if (f === 'front') out.push(personAt(`jb${k}`, cx + dx, FY + 0.42, cz + dz, 50 + k, f, 0, 'board', '#3a3550'));
  });
  out.push({
    key: tx + cz,
    station: 'board',
    s: sprite(
      'c|btable',
      (p) => {
        tableAt(p, tx, cz, 3.0, 1.2, 0.8, '#7a4a2a', C.dark);
        for (let k = 0; k < 4; k++) {
          const x = cx - 1.2 + k * 0.6;
          const z = cz + (k % 2 ? 0.3 : -0.3);
          box(p, [x - 0.05, FY + 0.8, z - 0.05], [x + 0.05, FY + 0.92, z + 0.05], { color: C.white, rim: false });
        }
      },
      { at: [tx, FY + 0.8, cz] },
    ),
  });
  sides.forEach(([dx, dz, f], k) => {
    if (f === 'back') out.push(personAt(`jb${k}`, cx + dx, FY + 0.42, cz + dz, 50 + k, f, 0, 'board', '#3a3550'));
  });
  out.push(personAt('ceo', cx + 1.55, FY + 0.42, cz, 1, 'front', s.currentRun ? frame : 0, 'board'));
  return out;
}

function business(s: GameState, frame: number): Draw[] {
  const [cx, cz] = center('api');
  const signed = s.contracts.filter((c) => c.accepted).length;
  const sellers = Math.min(3, 1 + signed);
  const coins = Math.min(12, Math.ceil(Math.log10(s.revenuePerSecond + 1) * 3));
  const out: Draw[] = [];
  const zb = cz - 2.6;
  const shown = Math.min(6, signed);
  const empty = signTex('AQUI IRAN\nLOS CONTRATOS', { u0: cx - 1.8, u1: cx + 1.8, top: FY + 2.35, bottom: FY + 0.95, along: 'x', bg: '#7a4a2a', ink: '#f6d9a0' });
  out.push({
    key: cx + zb,
    station: 'api',
    s: sprite(
      `c|contracts|${shown}`,
      (p) => {
        for (const px of [-1.6, 1.6]) box(p, [cx + px - 0.05, FY, zb - 0.05], [cx + px + 0.05, FY + 0.95, zb + 0.05], { color: C.woodDark, rim: false });
        box(p, [cx - 1.8, FY + 0.95, zb - 0.05], [cx + 1.8, FY + 2.35, zb + 0.05], {
          color: '#7a4a2a',
          left: (x, y, z, px, py) => {
            if (shown === 0) return empty(x, y, z, px, py);
            for (let k = 0; k < shown; k++) {
              const fx = cx - 1.35 + k * 0.54;
              if (Math.abs(x - fx) < 0.22 && Math.abs(y - (FY + 1.65)) < 0.3) return Math.abs(x - fx) < 0.16 && Math.abs(y - (FY + 1.65)) < 0.24 ? (Math.floor(y * 16) % 3 === 0 ? '#b8b0a0' : C.white) : C.amber;
            }
            return '#7a4a2a';
          },
        });
      },
      { at: [cx, FY + 1.5, zb] },
    ),
  });
  [-1.3, 0.1, 1.5].forEach((dx, k) => {
    out.push(...desk(`sell${k}`, cx + dx, cz - 0.5, k < sellers ? 60 + k : null, C.amber, frame, 'api', undefined, FY, false));
    const phx = cx + dx + 0.38;
    out.push({ key: phx + cz - 0.4, station: 'api', s: sprite(`c|phone|${k}`, (p) => box(p, [phx - 0.1, FY + 0.78, cz - 0.45], [phx + 0.1, FY + 0.86, cz - 0.35], { color: C.red }), { at: [phx, FY + 0.8, cz - 0.4] }) });
  });
  if (s.pricingTeam) {
    const px = cx + 0.1;
    const pz = cz + 1.2;
    out.push(...desk('pricing', px, pz, 65, s.autoPricing ? C.green : C.metal, frame, 'api', undefined, FY, s.autoPricing));
    out.push({
      key: px + pz + 0.01,
      station: 'api',
      s: sprite(
        `c|pricing|${s.autoPricing}`,
        (p) =>
          box(p, [px - 0.4, FY + 1.3, pz - 0.2], [px + 0.4, FY + 1.56, pz - 0.17], {
            color: '#2e2a3a',
            left: signTex('PRICING', { u0: px - 0.4, u1: px + 0.4, top: FY + 1.56, bottom: FY + 1.3, along: 'x', bg: '#2e2a3a', ink: s.autoPricing ? C.green : C.metal }),
          }),
        { at: [px, FY + 1.4, pz] },
      ),
    });
  }
  // Monedas y gong.
  const mx = cx + 1.4;
  const mz = cz + 1.8;
  out.push({
    key: mx + mz,
    station: 'api',
    s: sprite(
      `c|coins|${coins}`,
      (p) => {
        for (let k = 0; k < coins; k++) box(p, [mx - 0.2 + (k % 3) * 0.03, FY + k * 0.065, mz - 0.2], [mx + 0.2 + (k % 3) * 0.03, FY + k * 0.065 + 0.06, mz + 0.2], { color: '#f5c542' });
      },
      { at: [mx, FY + 0.4, mz] },
    ),
  });
  const gx = cx - 1.6;
  const gz = cz + 1.6;
  out.push({
    key: gx + gz,
    station: 'api',
    s: sprite(
      'c|gong',
      (p) => {
        for (const d of [-0.45, 0.45]) box(p, [gx + d - 0.04, FY, gz - 0.04], [gx + d + 0.04, FY + 1.25, gz + 0.04], { color: C.woodDark, rim: false });
        box(p, [gx - 0.5, FY + 1.2, gz - 0.04], [gx + 0.5, FY + 1.28, gz + 0.04], { color: C.woodDark });
        // Disco del gong, de cara al espectador: círculo de píxeles con brillo.
        const [ax, ay] = proj(gx, FY + 0.8, gz);
        for (let y = -6; y <= 6; y++)
          for (let x = -6; x <= 6; x++) {
            const r = Math.hypot(x, y);
            if (r > 6.2) continue;
            p.set(ax + x, ay + y, rgb(r > 5 ? '#b8862e' : r < 2 && x < 1 ? '#f5d27a' : '#e0b04a'));
          }
      },
      { at: [gx, FY + 0.7, gz] },
    ),
  });
  return out;
}

// ── Centro de datos ──────────────────────────────────────

const RACK_SLOTS: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (const z of [-4.9, -3.2, -1.5, 0.2]) for (let k = 0; k < 11; k++) out.push([2.6 + k * 1.15, z]);
  for (const z of [3.1, 4.8]) for (let k = 0; k < 7; k++) out.push([7.2 + k * 1.15, z]);
  return out;
})();
const GPUS_PER_RACK = 8;

function rackHall(s: GameState, t: number): Draw[] {
  const racks = Math.min(RACK_SLOTS.length, Math.ceil(s.gpus.datacenter / GPUS_PER_RACK));
  const busy = !!s.currentRun && s.currentRun.status === 'running';
  const out: Draw[] = [];
  // Marcas de cinta en el suelo para los huecos libres (amarilla la siguiente).
  out.push({
    key: -999,
    station: 'compute',
    s: sprite(
      `c|tape|${racks}`,
      (p) => {
        RACK_SLOTS.forEach(([x, z], k) => {
          if (k < racks) return;
          const c = rgb(k === racks ? '#f5c542' : '#7d7660');
          const a = proj(x - 0.43, FY, z - 0.45);
          const b = proj(x + 0.43, FY, z - 0.45);
          const cc = proj(x + 0.43, FY, z + 0.45);
          const d = proj(x - 0.43, FY, z + 0.45);
          line(p, ...a, ...b, c);
          line(p, ...b, ...cc, c);
          line(p, ...cc, ...d, c);
          line(p, ...d, ...a, c);
        });
      },
      { outline: null, size: 1024, at: [8, FY, 0] },
    ),
  });
  // Un suelo invisible para poder pinchar la nave aunque esté vacía.
  out.push({
    key: -998,
    station: 'compute',
    s: sprite('c|dcpick', (p) => p.poly([proj(DC.x0, FY, DC.z0), proj(DC.x1, FY, DC.z0), proj(DC.x1, FY, 1.9), proj(DC.x0, FY, 1.9)], rgb('#000000', 1)), { outline: null, size: 1024, at: [8, FY, -2] }),
  });
  for (let k = 0; k < racks; k++) {
    const [x, z] = RACK_SLOTS[k];
    const on = busy ? Math.floor(t * (5 + (k % 3)) + k) % 2 : 1;
    const led = busy ? C.teal : C.amber;
    out.push({
      key: x + z,
      station: 'compute',
      s: sprite(
        `c|rack|${k}|${on}|${busy}`,
        (p) =>
          box(p, [x - 0.42, FY, z - 0.45], [x + 0.42, FY + 2.0, z + 0.45], {
            color: '#34303f',
            left: (xx, y) => {
              const v = Math.floor((FY + 2.0 - y) * 16);
              const u = Math.floor((xx - (x - 0.42)) * 16);
              if (u < 1 || u > 12 || v < 2 || v > 29) return '#2a2636';
              const tray = Math.floor((v - 2) / 7);
              const tv = (v - 2) % 7;
              if (tv === 0) return '#2a2636';
              if (u === 10 && tv === 3) return (tray + k) % 2 && !on ? '#3b3748' : led;
              return tv % 2 ? '#4a4560' : '#544e6a';
            },
          }),
        { at: [x, FY + 1, z] },
      ),
    });
  }
  // Refrigeración exterior: las aspas giran (más rápido entrenando).
  const coolers = Math.max(1, Math.min(5, Math.ceil(racks / 10)));
  const rot = Math.floor(t * (busy ? 14 : 4)) % 6;
  for (let k = 0; k < coolers; k++) {
    const x = 16.4;
    const z = -4.4 + k * 2.1;
    out.push(shadow(`c|cool${k}`, x - 0.7, z - 0.7, x + 0.7, z + 0.7));
    out.push({
      key: x + z,
      station: 'compute',
      s: sprite(
        `c|cooler|${k}|${rot}`,
        (p) =>
          box(p, [x - 0.7, 0, z - 0.7], [x + 0.7, 0.9, z + 0.7], {
            color: '#b7b1c4',
            top: (xx, _y, zz) => {
              const dx = xx - x;
              const dz = zz - z;
              const r = Math.hypot(dx, dz);
              if (r > 0.58) return tone('#b7b1c4', 0.14);
              if (r > 0.52) return '#4a4560';
              if (r < 0.1) return C.dark;
              const a = (Math.atan2(dz, dx) + (rot * Math.PI) / 9 + Math.PI * 4) % ((Math.PI * 2) / 3);
              return a < 0.7 ? C.metal : '#3b3748';
            },
          }),
        { at: [x, 0.5, z] },
      ),
    });
  }
  if (s.gpus.rented > 0) {
    const bob = Math.round(Math.sin(t * 1.6));
    const [ax, ay] = proj(9, 6.2, -2.5);
    out.push({ key: 99, station: 'compute', s: sprite(`c|cloud|${s.gpus.rented}|${bob}`, (p) => cloud(p, ax, ay + bob, s.gpus.rented), { at: [9, 6.2, -2.5] }) });
  }
  return out;
}

function controlRoom(s: GameState, frame: number): Draw[] {
  const run = s.currentRun;
  const failed = run?.status === 'failed';
  const prog = Math.round((run ? run.progress : 0) * 30);
  const name = failed ? 'LOSS NAN' : run ? run.modelName.slice(0, 8) : 'EN PAUSA';
  const lm = textMask(name);
  const out: Draw[] = [];
  const x0 = 2.7;
  const x1 = 5.1;
  const z = 2.55;
  const col = failed ? C.red : C.teal;
  out.push({
    key: 3.9 + z,
    station: 'models',
    s: sprite(
      `c|ctrl|${failed}|${name}|${prog}`,
      (p) => {
        box(p, [3.84, FY, z - 0.1], [3.96, FY + 0.84, z - 0.02], { color: C.dark, rim: false });
        // Barra de progreso.
        box(p, [x0 - 0.05, FY + 0.84, z - 0.08], [x1 + 0.05, FY + 1.0, z], {
          color: C.dark,
          left: (x) => ((x - x0) / (x1 - x0) <= prog / 30 && x >= x0 ? col : '#2a2636'),
        });
        box(p, [x0, FY + 1.08, z - 0.08], [x1, FY + 2.43, z], {
          color: C.dark,
          left: screenFace(x0, x1, FY + 1.08, FY + 2.43, (u, v) => {
            if (lm.on(u - 2, v - 15)) return C.white;
            // Curva de pérdida que baja.
            const cy = 2 + 10 * (1 - Math.exp(-u / 8)) + (u % 3 === 0 ? 0.6 : 0);
            if (failed && u > 30) return Math.abs(v - (12 - (u - 30) * 3)) < 1.2 ? col : '#1f1c29';
            if (Math.abs(v - cy) < 0.9) return col;
            return v % 4 === 0 ? '#2a2636' : '#1f1c29';
          }),
        });
      },
      { at: [3.9, FY + 1.5, z] },
    ),
  });
  out.push(...desk('ctl0', 3.2, 4.2, 70, failed ? C.red : C.teal, frame, 'models', undefined, FY, !!run && !failed));
  out.push(...desk('ctl1', 4.7, 4.2, 71, C.blue, frame + 1, 'models', undefined, FY, !!run && !failed));
  // Suelo pinchable de la sala de control.
  out.push({
    key: -998,
    station: 'models',
    s: sprite('c|ctrlpick', (p) => p.poly([proj(DC.x0, FY, 2.2), proj(6.3, FY, 2.2), proj(6.3, FY, DC.z1), proj(DC.x0, FY, DC.z1)], rgb('#000000', 1)), { outline: null, at: [4, FY, 4] }),
  });
  return out;
}

// ── Exterior: canales de venta ───────────────────────────

function chatTotem(s: GameState): Draw[] {
  const on = s.chat.launched;
  const users = on ? fmt(s.chat.users, { decimals: 0 }) : '';
  const throttled = on && s.chat.served < 0.8;
  const x = -11.5;
  const z = 9.6;
  const um = textMask(users.replace(/\s/g, ''));
  const head = textMask('CHAT');
  const off = textMask('PRONTO');
  return [
    shadow('c|chat', x - 0.75, z - 0.4, x + 0.75, z + 0.4),
    {
      key: x + z,
      station: 'chat',
      s: sprite(
        `c|chat|${on}|${users}|${throttled}`,
        (p) => {
          box(p, [x - 0.6, 0, z - 0.4], [x + 0.6, 0.2, z + 0.4], { color: C.dark });
          box(p, [x - 0.75, 0.3, z - 0.13], [x + 0.75, 3.2, z + 0.13], {
            color: C.dark,
            left: screenFace(x - 0.75, x + 0.75, 0.3, 3.2, (u, v) => {
              // 22 × 44 texels de pantalla.
              if (u < 1 || u > 20 || v < 3 || v > 41) return v === 1 && u > 8 && u < 13 ? '#4a4560' : C.dark;
              if (!on) return off.on(u - 0, v - 20) ? C.metal : '#1f1c29';
              if (v < 10) return head.on(u - 4, v - 4) ? '#ffb84d' : '#2e2a3a';
              const bubble = (bx0: number, bx1: number, by: number) => u >= bx0 && u <= bx1 && v >= by && v <= by + 3;
              if (bubble(9, 19, 12) || bubble(11, 19, 22)) return '#ffb84d';
              if (bubble(2, 13, 17) || bubble(2, 10, 27)) return C.teal;
              if (throttled && v >= 31 && v <= 33) return v === 32 && u % 2 ? '#ffffff' : C.red;
              if (um.on(u - Math.floor((20 - um.w) / 2) - 1, v - 35)) return '#2e2a3a';
              return '#fff3dc';
            }),
          });
        },
        { at: [x, 1.6, z] },
      ),
    },
  ];
}

function analyticsCorner(s: GameState, frame: number): Draw[] {
  const on = s.analyticsTeam;
  const ch = s.channels;
  const vals = [ch.api.revenue, ch.subs.revenue, ch.cloud.revenue, ch.contracts.revenue];
  const sum = vals.reduce((a, b) => a + b, 0) || 1;
  const key = on ? vals.map((v) => Math.round((v / sum) * 10)).join(',') : 'off';
  const cx = -5.6;
  const cz = 9.8;
  const colors = ['#5fd3bc', '#ffb84d', '#6aa9ff', '#c98bff'];
  const off = textMask('VACIO');
  const out: Draw[] = [
    { key: -997, station: 'analytics', s: sprite('c|anplat', (p) => box(p, [cx - 1.6, 0, cz - 1.1], [cx + 1.6, 0.12, cz + 1.1], { color: '#cfd6e6', rim: false }), { outline: null, at: [cx, 0, cz] }) },
    {
      key: cx + cz - 0.75,
      station: 'analytics',
      s: sprite(
        `c|anscr|${key}`,
        (p) => {
          box(p, [cx - 0.06, 0.12, cz - 0.85], [cx + 0.06, 1.4, cz - 0.77], { color: C.dark, rim: false });
          box(p, [cx - 1.0, 1.4, cz - 0.8], [cx + 1.0, 2.4, cz - 0.72], {
            color: C.dark,
            left: screenFace(cx - 1.0, cx + 1.0, 1.4, 2.4, (u, v) => {
              if (key === 'off') return off.on(u - Math.floor((30 - off.w) / 2), v - 5) ? C.metal : '#1f1c29';
              const shares = key.split(',').map(Number);
              for (let i = 0; i < 4; i++) {
                const bx = 3 + i * 7;
                const bh = Math.max(1, Math.round((shares[i] / 10) * 11));
                if (u >= bx && u < bx + 4 && v >= 13 - bh && v < 13) return colors[i];
              }
              return v === 13 ? '#4a4560' : '#1f1c29';
            }),
          });
        },
        { at: [cx, 1.8, cz] },
      ),
    },
  ];
  [-0.65, 0.65].forEach((dx, k) => out.push(...desk(`an${k}`, cx + dx, cz + 0.05, on ? 80 + k : null, on ? C.blue : '#3a3450', frame + k, 'analytics', undefined, 0.12, on)));
  return out;
}

const PARTNER_FLAG: Record<string, { color: string; ink: string; short: string }> = {
  nimbus: { color: '#3c7ee0', ink: '#ffffff', short: 'N' },
  amazonas: { color: '#ff9a2e', ink: '#2e2a3a', short: 'A' },
  gugle: { color: '#4caf50', ink: '#ffffff', short: 'G' },
};

function partners(s: GameState): Draw[] {
  const signed = s.partners.length > 0;
  const unhappy = s.partners.some((p) => p.satisfaction < 40);
  const cx = 11;
  const cz = 9.6;
  const out: Draw[] = [
    { key: -997, station: 'cloud', s: sprite('c|ptplat', (p) => box(p, [cx - 1.9, 0, cz - 1.2], [cx + 1.9, 0.12, cz + 1.2], { color: SAND, rim: false }), { outline: null, at: [cx, 0, cz] }) },
  ];
  B.CLOUD_PARTNERS.forEach((def, k) => {
    const deal = s.partners.find((p) => p.id === def.id);
    const f = PARTNER_FLAG[def.id] ?? { color: C.metal, ink: '#fff', short: '?' };
    const x = cx - 1.35 + k * 1.35;
    const z = cz - 1.0;
    const top = deal ? 2.4 : 1.4;
    const bg = deal ? f.color : '#8d8aa0';
    out.push({
      key: x + z,
      station: 'cloud',
      s: sprite(
        `c|flag|${def.id}|${!!deal}`,
        (p) => {
          box(p, [x - 0.04, 0.12, z - 0.04], [x + 0.04, 2.6, z + 0.04], { color: C.metal, rim: false });
          box(p, [x + 0.04, top - 0.4, z - 0.02], [x + 0.8, top, z + 0.02], {
            color: bg,
            left: signTex(f.short, { u0: x + 0.04, u1: x + 0.8, top, bottom: top - 0.4, along: 'x', bg, ink: deal ? f.ink : '#d6d2de' }),
          });
        },
        { at: [x, 1.4, z] },
      ),
    });
  });
  out.push({
    key: cx + cz - 0.55,
    station: 'cloud',
    s: sprite(
      `c|pttable|${signed}`,
      (p) => {
        tableAt(p, cx, cz - 0.55, 1.3, 0.6, 0.78, C.white, C.metal, 0.12);
        if (!signed)
          box(p, [cx - 0.65, 0.95, cz - 0.27], [cx + 0.65, 1.25, cz - 0.24], {
            color: '#2e2a3a',
            left: signTex('PARTNERS?', { u0: cx - 0.65, u1: cx + 0.65, top: 1.25, bottom: 0.95, along: 'x', bg: '#2e2a3a', ink: '#6aa9ff' }),
          });
      },
      { at: [cx, 0.8, cz - 0.55] },
    ),
  });
  if (signed) {
    out.push(personAt('pt0', cx - 0.42, 0.55, cz + 0.3, 70, 'front', 0, 'cloud'));
    out.push(personAt('pt1', cx + 0.42, 0.55, cz + 0.3, 73, 'front', 0, 'cloud'));
  }
  if (unhappy)
    out.push({
      key: 99,
      station: 'cloud',
      s: sprite(
        'c|noserv',
        (p) =>
          box(p, [cx - 0.9, 2.75, cz + 0.4], [cx + 0.9, 3.05, cz + 0.44], {
            color: C.red,
            left: signTex('SIN SERVICIO', { u0: cx - 0.9, u1: cx + 0.9, top: 3.05, bottom: 2.75, along: 'x', bg: C.red, ink: '#ffffff' }),
          }),
        { at: [cx, 2.9, cz] },
      ),
    });
  return out;
}

function productSign(s: GameState): Draw[] {
  if (!s.niche) return [];
  const x = 0.2;
  const z = 9.4;
  return [
    shadow('c|prod', x - 0.8, z - 0.1, x + 0.8, z + 0.1),
    {
      key: x + z,
      station: 'door',
      s: sprite(
        `c|prod|${s.niche}`,
        (p) => {
          for (const d of [-0.55, 0.55]) box(p, [x + d - 0.05, 0, z - 0.05], [x + d + 0.05, 0.8, z + 0.05], { color: C.woodDark, rim: false });
          box(p, [x - 0.8, 0.7, z - 0.05], [x + 0.8, 1.6, z + 0.05], {
            color: C.amber,
            left: signTex('PRODUCTO', { u0: x - 0.8, u1: x + 0.8, top: 1.6, bottom: 0.7, along: 'x', bg: C.amber, ink: '#3a2030', border: tone(C.amber, -0.3) }),
          });
        },
        { at: [x, 1, z] },
      ),
    },
  ];
}

const TREES: [number, number, number][] = [
  [-17.5, 9.5, 1.2],
  [-8.4, 12.4, 1],
  [6.5, 10.6, 0.9],
  [18, 9, 1.3],
  [-18, -3, 1.1],
  [18.5, 3, 1],
];
function trees(): Draw[] {
  return TREES.flatMap(([x, z, k], i) => [
    shadow(`c|tree${i}`, x - 0.9 * k, z - 0.6 * k, x + 0.9 * k, z + 0.6 * k),
    { key: x + z, s: sprite(`c|tree|${i}`, (p) => tree(p, ...proj(x, 0, z), k * 1.3), { at: [x, 2, z] }) },
  ]);
}

/** Moquetas de cada sala: pinchables (abren la sala) y con su dibujo. */
const CARPETS: Draw[] = (Object.keys(ROOMS) as RoomId[]).map((id) => {
  const [x, z] = center(id);
  const hw = (COL_W - 0.5) / 2;
  return {
    key: -998,
    station: id,
    s: sprite(`c|carpet|${id}`, (p) => box(p, [x - hw, FY, z - 2.75], [x + hw, FY + 0.03, z + 2.75], { color: ROOMS[id].floor, top: carpet(ROOMS[id].floor), rim: false }), { outline: null, at: [x, FY, z] }),
  };
});

export function campusDraws(s: GameState, t: number): Draw[] {
  const frame = Math.floor(t * 6) % 2;
  return [
    ...CARPETS,
    ...WALLS,
    ...glass(),
    ...trees(),
    ...research(s, frame),
    ...dataRoom(s, frame),
    ...marketing(s, frame, t),
    ...talent(s),
    ...boardRoom(s, frame),
    ...business(s, frame),
    ...rackHall(s, t),
    ...controlRoom(s, frame),
    ...chatTotem(s),
    ...analyticsCorner(s, frame),
    ...partners(s),
    ...productSign(s),
  ];
}

export const CAMPUS_2D: SceneDef = {
  id: 'campus',
  bg: '#7fb0d8',
  background,
  draws: campusDraws,
  labels: {
    research: () => 'Investigación',
    data: () => 'Anotación y datos',
    hype: () => 'Marketing',
    talent: () => 'RRHH',
    board: () => 'Junta',
    api: () => 'Negocio',
    models: () => 'Modelos',
    compute: () => 'Computación',
    chat: () => 'App de chat',
    analytics: () => 'Analytics',
    cloud: () => 'Partners',
    door: () => 'Producto',
  },
  focus: {
    research: [colX(0), 1, -3],
    data: [colX(1), 1, -3],
    hype: [colX(2), 1, -3],
    talent: [colX(0), 1, 3],
    board: [colX(1), 1, 3],
    api: [colX(2), 1, 3],
    models: [3.9, 1, 3.9],
    compute: [9.5, 1, -1.5],
    door: [0, 1, 9.2],
    chat: [-11.5, 1.6, 9.6],
    cloud: [11, 1, 9.6],
    analytics: [-5.6, 1.2, 9.8],
  },
  home: [-1, 0.5, 2.5],
};
