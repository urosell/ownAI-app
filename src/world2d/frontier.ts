// Fase 3 · Laboratorio frontera en pixel art 2D: el campus de la Fase 2 en el centro de un terreno enorme.
// Detrás, el parque de centros de datos; a la derecha, la energía (red, solar y la central nuclear); a la
// izquierda, seguridad, el regulador y los agentes; delante, la bolsa. Lee el estado; nunca lo cambia.
import { B } from '../engine/balance';
import type { GameState } from '../engine/state';
import { C, tree } from './art';
import { CAMPUS_2D, campusDraws, desk, ground, paintCampus, personAt, screenFace } from './campus';
import { textMask } from './font';
import { box, line, proj, type Tex } from './iso';
import { hash, shadow, signTex, sprite, type Draw, type SceneDef, type V3 } from './kit';
import { dither, rgb, tone, type Px } from './raster';

// ── Plano ────────────────────────────────────────────────
const T = { x0: -40, x1: 48, z0: -44, z1: 34 };
const FY = 0.2;

type Rect = [number, number, number, number]; // x0, x1, z0, z1
const inR = (x: number, z: number, r: Rect) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];

/** Carreteras de asfalto: [x0, x1, z0, z1] y si van a lo largo de x. */
const ROADS: { r: Rect; alongX: boolean }[] = [
  { r: [T.x0, T.x1, 15.5, 17.5], alongX: true },
  { r: [T.x0, T.x1, -11, -9], alongX: true },
  { r: [T.x0, T.x1, -27.5, -25.5], alongX: true },
  { r: [20.8, 22.8, T.z0, T.z1], alongX: false },
  { r: [-22.8, -20.8, T.z0, T.z1], alongX: false },
];
const SANDPATH: Rect[] = [
  [-0.85, 1.35, 14, 15.5],
  [-0.85, 1.35, 17.5, 19.5],
];
const LAKE = { x: -31, z: 28, rx: 6.5, rz: 4.5 };
const CAMPUS: Rect = [-20, 20, -8, 14];

// Parcelas de centros de datos: 4 por fila, dos filas.
const DC_W = 6;
const DC_D = 4;
const DC_SLOTS: [number, number][] = [];
for (const z of [-18, -35]) for (const x of [-31, -11, 9, 33]) DC_SLOTS.push([x, z]);

const LOC: Record<string, { short: string; pad: string; accent: string }> = {
  aragon: { short: 'ARAGON', pad: '#d9b98a', accent: '#e2574c' },
  texas: { short: 'TEXAS', pad: '#c98f5a', accent: '#3c7ee0' },
  norway: { short: 'NORUEGA', pad: '#eef3f8', accent: '#5fd3bc' },
};

// Energía (este).
const SUB: Rect = [25, 31, -7, -2];
const PYLON_X = 24;
const SOLAR_SLOTS: [number, number][] = [
  [30, 3.5],
  [40, 3.5],
  [30, 10.5],
  [40, 10.5],
  [40, -4.5],
];
const NUKE = { x: 36, z: 25 };

// Oeste: seguridad, regulador y agentes.
const LAB: Rect = [-37, -25, -6, 3];
const REG = { x: -31, z: 10 };
const AGENTS = { x: -31, z: 20 };

// Delante: la bolsa.
const EXCH = { x: 0.2, z: 23 };

const ZONES: Rect[] = [
  CAMPUS,
  [SUB[0] - 1, SUB[1] + 1, SUB[2] - 1, SUB[3] + 1],
  [PYLON_X - 1, PYLON_X + 1, -2, 32],
  ...SOLAR_SLOTS.map(([x, z]): Rect => [x - 4.5, x + 4.5, z - 3.5, z + 3.5]),
  [NUKE.x - 9, NUKE.x + 9, NUKE.z - 7, NUKE.z + 8],
  [LAB[0] - 1, LAB[1] + 1, LAB[2] - 1, LAB[3] + 1],
  [REG.x - 6, REG.x + 6, REG.z - 4, REG.z + 5],
  [AGENTS.x - 6, AGENTS.x + 6, AGENTS.z - 2.5, AGENTS.z + 2.5],
  [EXCH.x - 9, EXCH.x + 9, EXCH.z - 5, EXCH.z + 6],
  [LAKE.x - LAKE.rx - 1, LAKE.x + LAKE.rx + 1, LAKE.z - LAKE.rz - 1, LAKE.z + LAKE.rz + 1],
  ...DC_SLOTS.map(([x, z]): Rect => [x - DC_W - 2, x + DC_W + 2, z - DC_D - 3, z + DC_D + 2]),
  ...ROADS.map(({ r }): Rect => [r[0] - 0.8, r[1] + 0.8, r[2] - 0.8, r[3] + 0.8]),
];

// ── Suelo ────────────────────────────────────────────────

const ASPHALT = '#5a5562';
const terrain: Tex = (x, y, z, px, py) => {
  for (const { r, alongX } of ROADS) {
    if (!inR(x, z, r)) continue;
    const a = alongX ? x : z;
    const b = alongX ? z - r[2] : x - r[0];
    const w = alongX ? r[3] - r[2] : r[1] - r[0];
    if (b < 0.08 || w - b < 0.08) return '#8a8494';
    if (Math.abs(b - w / 2) < 0.05 && Math.floor(a * 1.5) % 2 === 0) return '#f5d27a';
    return hash(Math.floor(x * 16), Math.floor(z * 16)) > 0.93 ? tone(ASPHALT, 0.06) : ASPHALT;
  }
  for (const r of SANDPATH) if (inR(x, z, r)) return x - r[0] < 0.07 || r[1] - x < 0.07 ? '#b8ad9c' : '#d9cfbf';
  const lk = ((x - LAKE.x) / LAKE.rx) ** 2 + ((z - LAKE.z) / LAKE.rz) ** 2;
  if (lk < 1) {
    if (lk > 0.86) return '#d9cfbf';
    // Destellos sueltos: rayitas cortas a lo largo de x.
    const u = Math.floor(x * 16);
    const v = Math.floor(z * 16);
    const ripple = hash(Math.floor(u / 5), v) > 0.97 && u % 5 < 3;
    return ripple ? '#bfe3f5' : lk < 0.45 ? '#4f8fc8' : '#62a3d8';
  }
  if (lk < 1.12) return '#d9cfbf';
  // Grava de la subestación y explanadas de hormigón.
  if (inR(x, z, SUB)) return hash(Math.floor(x * 16), Math.floor(z * 16)) > 0.6 ? '#a8a2a0' : '#bab4b0';
  if (inR(x, z, [EXCH.x - 8, EXCH.x + 8, EXCH.z - 4, EXCH.z + 5])) {
    const u = Math.floor(x * 16) % 16;
    const v = Math.floor(z * 16) % 16;
    return u === 0 || v === 0 ? '#c9c0b2' : '#e6ddd0';
  }
  return ground(x, y, z, px, py);
};

function background() {
  return sprite(
    'f|bg',
    (p) => {
      box(p, [T.x0, -0.6, T.z0], [T.x1, 0, T.z1], { color: '#6a4a32', top: terrain, rim: false });
      paintCampus(p, false);
    },
    { size: 2700, at: [4, 0, -5] },
  );
}

// ── Utilidades ───────────────────────────────────────────

/** Cinta discontinua en el suelo alrededor de una parcela libre. */
function tape(p: Px, x0: number, z0: number, x1: number, z1: number, col: string) {
  const c = rgb(col);
  const seg = (ax: number, az: number, bx: number, bz: number) => {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
    for (let k = 0; k < n; k += 2) {
      const a = proj(ax + ((bx - ax) * k) / n, FY * 0.2, az + ((bz - az) * k) / n);
      const b = proj(ax + ((bx - ax) * (k + 1)) / n, FY * 0.2, az + ((bz - az) * (k + 1)) / n);
      line(p, ...a, ...b, c);
      line(p, a[0], a[1] + 1, b[0], b[1] + 1, c);
    }
  };
  seg(x0, z0, x1, z0);
  seg(x1, z0, x1, z1);
  seg(x1, z1, x0, z1);
  seg(x0, z1, x0, z0);
  // Estacas en las esquinas.
  for (const [sx, sz] of [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ])
    box(p, [sx - 0.06, 0, sz - 0.06], [sx + 0.06, 0.5, sz + 0.06], { color: col, rim: false });
}

/** Cartel sobre dos postes, de cara al espectador. */
function signPost(p: Px, x: number, z: number, w: number, y0: number, h: number, text: string, bg: string, ink: string) {
  for (const d of [-w / 2 + 0.1, w / 2 - 0.1]) box(p, [x + d - 0.05, 0, z - 0.05], [x + d + 0.05, y0, z + 0.05], { color: C.woodDark, rim: false });
  box(p, [x - w / 2, y0, z - 0.05], [x + w / 2, y0 + h, z + 0.05], {
    color: bg,
    left: signTex(text, { u0: x - w / 2, u1: x + w / 2, top: y0 + h, bottom: y0, along: 'x', bg, ink, border: tone(bg, -0.3) }),
  });
}

const q = (v: number, steps: number) => Math.max(0, Math.min(steps, Math.round(v * steps)));

// ── Centros de datos ─────────────────────────────────────

/** Nave de chapa con rejillas, franja de luces y enfriadoras en el tejado. */
function dcHall(p: Px, cx: number, cz: number, loc: string) {
  const L = LOC[loc] ?? LOC.aragon;
  const x0 = cx - DC_W;
  const x1 = cx + DC_W;
  const z0 = cz - DC_D;
  const z1 = cz + DC_D;
  const H = 3.4;
  const wall = '#9a97ad';
  box(p, [x0 - 0.8, 0, z0 - 0.8], [x1 + 0.8, FY, z1 + 1.6], { color: L.pad, rim: false });
  box(p, [x0, FY, z0], [x1, FY + H, z1], {
    color: wall,
    left: (x, y) => {
      const v = Math.floor((FY + H - y) * 16);
      const u = Math.floor((x - x0) * 16);
      // Puerta de carga.
      if (Math.abs(x - (x0 + 2)) < 0.9 && y < FY + 2.1) return v % 3 === 0 ? '#5a5668' : '#76738a';
      if (v >= 8 && v <= 10) return u % 6 < 4 ? C.teal : '#2e2a3a';
      if (u % 32 === 0) return tone(wall, -0.15);
      return v % 2 ? wall : tone(wall, 0.04);
    },
    right: (_x, y, z) => {
      const u = Math.floor((z - z0) * 16);
      const v = Math.floor((FY + H - y) * 16);
      if (y > FY + 0.8 && y < FY + 2.4 && u % 20 < 14) return v % 3 === 0 ? '#4a4658' : '#615d72';
      return tone(wall, -0.22);
    },
    top: (x, _y, z) => {
      const u = Math.floor((x - x0) * 16);
      const v = Math.floor((z - z0) * 16);
      if (u % 40 === 0 || v % 40 === 0) return '#8d8aa0';
      return '#b7b1c4';
    },
  });
  // Enfriadoras en el tejado.
  for (let k = 0; k < 4; k++) {
    const ex = x0 + 1.8 + k * 2.8;
    const ez = cz - 1;
    box(p, [ex - 0.8, FY + H, ez - 0.8], [ex + 0.8, FY + H + 0.6, ez + 0.8], {
      color: '#d6d2de',
      top: (xx, _y, zz) => {
        const r = Math.hypot(xx - ex, zz - ez);
        if (r < 0.1) return C.dark;
        if (r < 0.6) return Math.floor(Math.atan2(zz - ez, xx - ex) * 3) % 2 ? '#4a4560' : C.metal;
        return '#e4e0ea';
      },
    });
  }
  // Rótulo con la ubicación.
  const sx0 = x1 - 5.2;
  const sx1 = x1 - 0.6;
  box(p, [sx0, FY + H - 1.3, z1], [sx1, FY + H - 0.3, z1 + 0.06], {
    color: C.dark,
    left: signTex(L.short, { u0: sx0, u1: sx1, top: FY + H - 0.3, bottom: FY + H - 1.3, along: 'x', bg: '#2e2a3a', ink: L.accent, border: '#4a4058' }),
  });
}

/** Obra: losa, pilares de acero que van subiendo, vigas y una grúa. `k`: avance 0–1. */
function dcSite(p: Px, cx: number, cz: number, loc: string, k: number) {
  const L = LOC[loc] ?? LOC.aragon;
  const x0 = cx - DC_W;
  const x1 = cx + DC_W;
  const z0 = cz - DC_D;
  const z1 = cz + DC_D;
  box(p, [x0 - 0.8, 0, z0 - 0.8], [x1 + 0.8, FY, z1 + 1.6], { color: L.pad, rim: false });
  box(p, [x0, FY, z0], [x1, FY + 0.25, z1], { color: '#bab4b0', rim: false });
  const h = 0.4 + 3.0 * k;
  const steel = '#c96a3a';
  // Pilares de atrás a delante.
  for (let zz = z0; zz <= z1 + 0.01; zz += 2)
    for (let xx = x0; xx <= x1 + 0.01; xx += 2) box(p, [xx - 0.09, FY + 0.25, zz - 0.09], [xx + 0.09, FY + 0.25 + h, zz + 0.09], { color: steel, rim: false });
  if (k > 0.3) {
    for (let zz = z0; zz <= z1 + 0.01; zz += 2) box(p, [x0, FY + h, zz - 0.07], [x1, FY + h + 0.14, zz + 0.07], { color: tone(steel, -0.1), rim: false });
    box(p, [x1 - 0.07, FY + h, z0], [x1 + 0.07, FY + h + 0.14, z1], { color: tone(steel, -0.1), rim: false });
  }
  // Grúa torre.
  const gx = x0 + 1;
  const gz = z0 + 1;
  const gh = 8;
  const yel = '#f5c542';
  box(p, [gx - 0.25, FY, gz - 0.25], [gx + 0.25, FY + gh, gz + 0.25], {
    color: yel,
    left: (_x, y) => (Math.floor(y * 4) % 2 ? yel : '#c99a2e'),
    right: (_x, y) => (Math.floor(y * 4) % 2 ? '#c99a2e' : '#a07a22'),
  });
  box(p, [gx - 2, FY + gh, gz - 0.18], [gx + 9, FY + gh + 0.4, gz + 0.18], { color: yel });
  box(p, [gx - 2, FY + gh - 0.8, gz - 0.35], [gx - 1, FY + gh, gz + 0.35], { color: '#5a5668' });
  const hookX = gx + 3 + 5 * k;
  const [hx, hy] = proj(hookX, FY + gh, gz);
  const [, by] = proj(hookX, FY + h + 1.4, gz);
  for (let y = hy + 1; y < by; y++) p.set(hx, y, rgb('#3a3046'));
  box(p, [hookX - 0.4, FY + h + 1.0, gz - 0.4], [hookX + 0.4, FY + h + 1.4, gz + 0.4], { color: steel });
  signPost(p, cx + 2, z1 + 1, 3.2, 0.6, 0.8, 'EN OBRAS', '#f5c542', '#2e2a3a');
}

function datacenterPark(s: GameState): Draw[] {
  const out: Draw[] = [];
  const free: number[] = [];
  DC_SLOTS.forEach(([cx, cz], i) => {
    const dc = s.datacenters[i];
    if (!dc) {
      free.push(i);
      return;
    }
    const k = dc.buildRemaining > 0 ? q(1 - dc.buildRemaining / B.DC_BUILD_SECONDS, 6) : -1;
    out.push(shadow(`f|dc${i}|${k < 0}`, cx - DC_W, cz - DC_D, cx + DC_W, cz + DC_D));
    out.push({
      key: cx + cz,
      station: 'compute',
      s: sprite(`f|dc|${i}|${dc.location}|${k}`, (p) => (k < 0 ? dcHall(p, cx, cz, dc.location) : dcSite(p, cx, cz, dc.location, k / 6)), {
        at: [cx, 3, cz],
        size: 1024,
      }),
    });
  });
  // Parcelas libres: cinta en el suelo; en la siguiente, un cartel.
  out.push({
    key: -999,
    station: 'compute',
    s: sprite(
      `f|plots|${free.join(',')}`,
      (p) => {
        free.forEach((i, n) => {
          const [cx, cz] = DC_SLOTS[i];
          tape(p, cx - DC_W, cz - DC_D, cx + DC_W, cz + DC_D, n === 0 ? '#f5c542' : '#c9b98a');
        });
      },
      { outline: null, size: 2400, at: [0, 0, -26] },
    ),
  });
  if (free.length) {
    const [cx, cz] = DC_SLOTS[free[0]];
    out.push({ key: cx + cz + DC_D, station: 'compute', s: sprite(`f|plotsign|${free[0]}`, (p) => signPost(p, cx, cz + DC_D - 0.5, 4.2, 0.7, 0.9, 'SE CONSTRUYE\nCENTRO DE DATOS', C.white, '#3a3046'), { at: [cx, 1, cz + DC_D] }) });
  }
  return out;
}

// ── Energía ──────────────────────────────────────────────

/** Torre de alta tensión de celosía, con el cable hasta la siguiente. */
function pylon(p: Px, x: number, z: number, next: V3 | null, on: boolean) {
  const [ax, ay] = proj(x, 0, z);
  const H = 104;
  const c = rgb('#8d8aa0');
  const d = rgb('#5a5668');
  const half = (y: number) => Math.round(9 - (7 * y) / H);
  for (let y = 0; y <= H; y++) {
    const w = half(y);
    p.set(ax - w, ay - y, c);
    p.set(ax + w, ay - y, d);
  }
  for (let y = 0; y < H - 8; y += 10) {
    line(p, ax - half(y), ay - y, ax + half(y + 10), ay - y - 10, d);
    line(p, ax + half(y), ay - y, ax - half(y + 10), ay - y - 10, c);
    line(p, ax - half(y), ay - y, ax + half(y), ay - y, d);
  }
  for (const [yy, w] of [
    [H - 6, 16],
    [H - 22, 13],
  ]) {
    line(p, ax - w, ay - yy, ax + w, ay - yy, c);
    for (const sx of [-w, w]) for (let k = 1; k <= 3; k++) p.set(ax + sx, ay - yy + k, rgb(k === 3 ? '#e9dccb' : '#b8d8ec'));
  }
  if (next) {
    const [bx, by] = proj(...next);
    const wire = rgb(on ? '#3a3046' : '#6a6478');
    for (const [yy, w] of [
      [H - 6 - 3, 16],
      [H - 22 - 3, 13],
    ])
      for (const sx of [-w, w]) {
        // Catenaria: el cable cuelga un poco entre torres.
        const x0 = ax + sx;
        const y0 = ay - yy;
        const x1 = bx + sx;
        const y1 = by - yy;
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        for (let k = 0; k <= n; k++) {
          const t = k / n;
          p.set(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t + 6 * 4 * t * (1 - t)), wire);
        }
      }
  }
}

function substation(s: GameState): Draw[] {
  const out: Draw[] = [];
  const [x0, x1, z0, z1] = SUB;
  const on = s.gridMW > 0;
  out.push({
    key: (x0 + x1) / 2 + (z0 + z1) / 2,
    station: 'compute',
    s: sprite(
      `f|sub|${on}`,
      (p) => {
        for (let k = 0; k < 3; k++) {
          const tx = x0 + 1.2 + k * 1.9;
          const tz = (z0 + z1) / 2;
          box(p, [tx - 0.6, 0, tz - 0.8], [tx + 0.6, 1.3, tz + 0.8], {
            color: '#7a8a7a',
            left: (_x, y) => (Math.floor(y * 16) % 3 === 0 ? '#5f6e5f' : '#7a8a7a'),
          });
          for (const dz of [-0.4, 0, 0.4]) box(p, [tx - 0.06, 1.3, tz + dz - 0.06], [tx + 0.06, 1.9, tz + dz + 0.06], { color: '#b8d8ec', rim: false });
          if (on) {
            const [lx, ly] = proj(tx + 0.6, 1.1, tz + 0.8);
            p.set(lx - 3, ly - 2, rgb(C.green));
          }
        }
        // Valla.
        const fc = rgb('#a8a2b4');
        for (const [ax, az, bx, bz] of [
          [x0, z1, x1, z1],
          [x1, z0, x1, z1],
        ]) {
          for (let k = 0; k <= 1; k += 1) line(p, ...proj(ax, 0.3 + k * 0.6, az), ...proj(bx, 0.3 + k * 0.6, bz), fc);
          const n = Math.round(Math.hypot(bx - ax, bz - az) * 2);
          for (let k = 0; k <= n; k++) {
            const [px, py] = proj(ax + ((bx - ax) * k) / n, 0, az + ((bz - az) * k) / n);
            for (let y = 0; y < 19; y++) p.set(px, py - y, fc);
          }
        }
        signPost(p, x0 + 1.5, z1 + 0.6, 3, 0.5, 0.6, on ? `RED ${s.gridMW} MW` : 'SIN RED', on ? C.amber : C.metal, '#2e2a3a');
      },
      { at: [(x0 + x1) / 2, 1, (z0 + z1) / 2], size: 512 },
    ),
  });
  // Torres: una cada 10 MW contratados de la red (como mucho 15).
  const n = Math.min(15, Math.round(s.gridMW / B.GRID_STEP_MW));
  for (let k = 0; k < n; k++) {
    const z = 0 + k * 2.1;
    const next: V3 | null = k + 1 < n ? [PYLON_X, 0, z + 2.1] : null;
    out.push({ key: PYLON_X + z, station: 'compute', s: sprite(`f|pylon|${k}|${!!next}`, (p) => pylon(p, PYLON_X, z, next, true), { at: [PYLON_X, 2.5, z] }) });
  }
  return out;
}

function solarField(p: Px, cx: number, cz: number, rows: number) {
  const panel: Tex = (x, _y, z) => {
    const u = Math.floor((x - cx) * 16 + 64);
    const v = Math.floor((z - cz) * 16 + 64);
    if (u % 8 === 0 || v % 6 === 0) return '#9fb8e0';
    return (u + v) % 13 === 0 ? '#6f92d0' : '#3c5a9a';
  };
  for (let r = 0; r < 4; r++) {
    const z = cz - 2.1 + r * 1.4;
    for (const dx of [-3, 3]) box(p, [cx + dx - 0.05, 0, z - 0.05], [cx + dx + 0.05, 0.5, z + 0.05], { color: C.metal, rim: false });
    if (r < rows) box(p, [cx - 3.4, 0.5, z - 0.5], [cx + 3.4, 0.6, z + 0.5], { color: '#3c5a9a', top: panel, right: () => '#2c4070' });
  }
}

function power(s: GameState, t: number): Draw[] {
  const out: Draw[] = [...substation(s)];
  const solars = s.powerPlants.filter((p) => p.kind === 'solar');
  SOLAR_SLOTS.forEach(([cx, cz], i) => {
    const pl = solars[i];
    if (!pl) {
      if (i === solars.length)
        out.push({
          key: -999,
          station: 'compute',
          s: sprite(`f|solarplot|${i}`, (p) => tape(p, cx - 3.8, cz - 2.8, cx + 3.8, cz + 2.8, '#f5c542'), { outline: null, at: [cx, 0, cz] }),
        });
      return;
    }
    const rows = pl.buildRemaining > 0 ? q(1 - pl.buildRemaining / B.SOLAR_SECONDS, 4) : 4;
    out.push({ key: cx + cz, station: 'compute', s: sprite(`f|solar|${i}|${rows}`, (p) => solarField(p, cx, cz, rows), { at: [cx, 0.5, cz], size: 512 }) });
  });
  out.push(...nuclear(s, t));
  return out;
}

/** Torre de refrigeración (hiperboloide) dibujada fila a fila, con luz por la izquierda. */
function coolingTower(p: Px, x: number, z: number, state: 'dead' | 'build' | 'on') {
  const [ax, ay] = proj(x, 0, z);
  const H = 150;
  const base = state === 'dead' ? '#8f8a86' : state === 'build' ? '#cfc6b8' : '#e9e4dc';
  const r = (y: number) => {
    const f = y / H;
    return Math.round(f < 0.72 ? 27 + 15 * ((0.72 - f) / 0.72) ** 1.6 : 27 + 5 * ((f - 0.72) / 0.28) ** 2);
  };
  for (let y = 0; y <= H; y++) {
    const w = r(y);
    for (let dx = -w; dx <= w; dx++) {
      const l = -dx / w; // 1 a la izquierda (luz), −1 a la derecha
      let c = l > 0.35 + dither(ax + dx, ay - y) * 0.2 ? tone(base, 0.06) : l < -0.45 + dither(ax + dx, ay - y) * 0.2 ? tone(base, -0.22) : base;
      if (state === 'on' && y > H - 26 && y < H - 18) c = l < -0.4 ? '#b04a3a' : '#e2574c';
      if (state === 'dead' && hash(ax + dx, y) > 0.985) c = tone(base, -0.35);
      p.set(ax + dx, ay - y, rgb(c));
    }
  }
  // Base: media elipse por debajo.
  const w0 = r(0);
  for (let dx = -w0; dx <= w0; dx++) {
    const e = Math.round((w0 / 2) * Math.sqrt(Math.max(0, 1 - (dx / w0) ** 2)));
    for (let y = 1; y <= e; y++) p.set(ax + dx, ay + y, rgb(tone(base, dx > w0 * 0.4 ? -0.22 : -0.05)));
  }
  // Boca: elipse oscura arriba.
  const wt = r(H);
  for (let dx = -wt; dx <= wt; dx++) {
    const e = Math.round((wt / 2) * Math.sqrt(Math.max(0, 1 - (dx / wt) ** 2)));
    for (let y = -e; y <= e; y++) p.set(ax + dx, ay - H + y, rgb(Math.abs(y) >= e - 1 ? tone(base, 0.1) : '#3a3046'));
  }
  if (state === 'build') {
    // Andamio.
    const sc = rgb('#c96a3a');
    for (let y = 0; y < H; y += 12) line(p, ax - r(y) - 3, ay - y, ax + r(y) + 3, ay - y, sc);
    for (const sx of [-1, 1]) for (let y = 0; y < H; y++) p.set(ax + sx * (r(y) + 3), ay - y, sc);
  }
}

function steam(p: Px, x: number, z: number, phase: number) {
  const [ax, ay] = proj(x, 0, z);
  const top = ay - 150;
  for (let k = 0; k < 4; k++) {
    const f = ((phase + k * 6) % 24) / 24;
    const cy = top - 14 - f * 70;
    const cx = ax + Math.round(f * 26 + Math.sin(k * 2.3) * 6);
    const rr = 12 + f * 16;
    for (let y = -rr; y <= rr; y++)
      for (let x2 = -rr * 1.3; x2 <= rr * 1.3; x2++) {
        const d = Math.hypot(x2 / 1.3, y) / rr;
        if (d > 1) continue;
        if (f > 0.6 && dither(cx + x2, cy + y) < (f - 0.6) * 2.2) continue;
        p.set(Math.round(cx + x2), Math.round(cy + y), rgb(d < 0.55 && x2 < 0 ? '#ffffff' : d > 0.85 ? '#d6d2de' : '#eeeaf2'));
      }
  }
}

function nuclear(s: GameState, t: number): Draw[] {
  const plants = s.powerPlants.filter((p) => p.kind === 'nuclear');
  const on = plants.some((p) => p.buildRemaining <= 0);
  const state = on ? 'on' : plants.length ? 'build' : 'dead';
  const out: Draw[] = [];
  const towers: [number, number][] = [
    [NUKE.x - 4, NUKE.z - 2],
    [NUKE.x + 3.5, NUKE.z - 3.5],
  ];
  towers.forEach(([x, z], i) => {
    out.push(shadow(`f|nt${i}`, x - 2.4, z - 2.4, x + 2.4, z + 2.4));
    out.push({ key: x + z, station: 'compute', s: sprite(`f|tower|${i}|${state}`, (p) => coolingTower(p, x, z, state), { at: [x, 4, z], size: 512 }) });
    if (on) {
      const ph = Math.floor(t * 6) % 24;
      out.push({ key: 200 + i, station: 'compute', s: sprite(`f|steam|${i}|${ph}`, (p) => steam(p, x, z, ph), { outline: null, at: [x, 11, z], size: 512 }) });
    }
  });
  // Edificio del reactor con su cúpula.
  const rx = NUKE.x + 1;
  const rz = NUKE.z + 4;
  out.push({
    key: rx + rz,
    station: 'compute',
    s: sprite(
      `f|reactor|${state}`,
      (p) => {
        const wall = state === 'dead' ? '#8f8a86' : '#d8d0c4';
        box(p, [rx - 3.5, 0, rz - 2], [rx + 3.5, 2.2, rz + 2], { color: wall, left: (x, y) => (y > 1.2 && y < 1.6 && Math.floor(x * 2) % 2 === 0 ? (state === 'on' ? '#f5d27a' : '#4a4658') : wall) });
        const [cx, cy] = proj(rx, 2.2, rz);
        const R = 26;
        const dome = state === 'dead' ? '#7a7672' : '#b7b1c4';
        for (let y = -R; y <= 0; y++)
          for (let x = -R; x <= R; x++) {
            if (Math.hypot(x, y * 1.15) > R) continue;
            const l = (-x - y) / R;
            p.set(cx + x, cy + y, rgb(l > 0.6 ? tone(dome, 0.15) : l < -0.2 ? tone(dome, -0.2) : dome));
          }
        if (state === 'dead') signPost(p, rx, rz + 2.8, 4.2, 0.6, 0.9, 'CERRADA\nDESDE 1994', '#8f8a86', '#2e2a3a');
        else if (state === 'build') signPost(p, rx, rz + 2.8, 4.2, 0.6, 0.9, 'REABRIENDO', '#f5c542', '#2e2a3a');
        else signPost(p, rx, rz + 2.8, 4.2, 0.6, 0.9, '1000 MW', C.green, '#2e2a3a');
      },
      { at: [rx, 2, rz], size: 512 },
    ),
  });
  return out;
}

// ── Oeste: seguridad, regulador y agentes ────────────────

function safetyLab(s: GameState, frame: number, t: number): Draw[] {
  const [x0, x1, z0, z1] = LAB;
  const out: Draw[] = [];
  const level = q(s.safety, 20);
  const danger = s.safety < 0.3;
  const blink = danger && Math.floor(t * 2) % 2 === 0;
  const lm = textMask(`${Math.round(s.safety * 100)}%`);
  out.push({
    key: -998,
    station: 'frontier',
    s: sprite('f|labfloor', (p) => box(p, [x0, 0, z0], [x1, FY, z1], { color: '#d8d0c4', top: (x, _y, z) => ((Math.floor(x * 2) + Math.floor(z * 2)) % 2 ? '#dfe9e4' : '#cfdcd6'), rim: false }), { outline: null, at: [(x0 + x1) / 2, 0, (z0 + z1) / 2], size: 512 }),
  });
  // Fachada del fondo con el letrero y el medidor de seguridad.
  out.push({
    key: (x0 + x1) / 2 + z0 - 1,
    station: 'frontier',
    s: sprite(
      `f|labwall|${level}|${blink}`,
      (p) => {
        box(p, [x0, 0, z0 - 0.3], [x1, 3.4, z0], {
          color: '#5f8f86',
          left: (x, y) => {
            const gx0 = x0 + 1.5;
            const gx1 = x1 - 1.5;
            if (y > 1.4 && y < 2.2 && x > gx0 && x < gx1) {
              const f = (x - gx0) / (gx1 - gx0);
              const u = Math.floor((x - gx0) * 16);
              const v = Math.floor((2.2 - y) * 16);
              if (v === 0 || v === 12 || u === 0 || x > gx1 - 0.07) return '#2e2a3a';
              if (lm.on(u - 4, v - 4)) return C.white;
              if (f <= level / 20) return s.safety >= B.END_AGI_SAFETY ? C.green : s.safety >= 0.3 ? C.amber : C.red;
              return '#1f1c29';
            }
            return Math.floor(y * 16) % 4 === 0 ? '#54807a' : '#5f8f86';
          },
        });
        box(p, [x0 + 3, 3.4, z0 - 0.25], [x1 - 3, 4.4, z0], {
          color: C.dark,
          left: signTex('SEGURIDAD', { u0: x0 + 3, u1: x1 - 3, top: 4.4, bottom: 3.4, along: 'x', bg: '#2e2a3a', ink: C.teal, border: '#4a4058' }),
        });
        // Faro de alarma.
        const [bx, by] = proj(x1 - 1, 3.4, z0);
        p.art(['.RRR.', 'RRRRR', 'RRRRR', 'DDDDD'], { R: rgb(blink ? '#ff6a5a' : '#8a3a34'), D: rgb(C.dark) }, bx - 2, by - 4);
      },
      { at: [(x0 + x1) / 2, 2, z0], size: 512 },
    ),
  });
  // Muretes bajos laterales y delantero.
  out.push({ key: x0 + z1, station: 'frontier', s: sprite('f|labwl', (p) => box(p, [x0 - 0.3, 0, z0 - 0.3], [x0, 0.8, z1 + 0.3], { color: '#5f8f86' }), { outline: null, at: [x0, 0.4, (z0 + z1) / 2], size: 512 }) });
  // Puestos: dos filas de cuatro, ocupados según los equipos de seguridad.
  const people = Math.min(8, s.safetyTeams * 2);
  for (let k = 0; k < 8; k++) {
    const x = x0 + 2 + (k % 4) * 2.6;
    const z = k < 4 ? z0 + 2.2 : z0 + 5.4;
    out.push(...desk(`f-saf${k}`, x, z, k < people ? 90 + k : null, danger ? C.red : C.teal, frame + k, 'frontier', C.white, FY, true));
  }
  out.push({
    key: x1 + (z0 + z1) / 2,
    station: 'frontier',
    s: sprite('f|labwr', (p) => box(p, [x1, 0, z0 - 0.3], [x1 + 0.3, 0.8, z1 + 0.3], { color: '#5f8f86' }), { outline: null, at: [x1, 0.4, (z0 + z1) / 2], size: 512 }),
  });
  out.push({
    key: (x0 + x1) / 2 + z1 + 0.3,
    station: 'frontier',
    s: sprite('f|labwf', (p) => box(p, [x0 - 0.3, 0, z1], [x1 + 0.3, 0.8, z1 + 0.3], { color: '#5f8f86' }), { outline: null, at: [(x0 + x1) / 2, 0.4, z1], size: 512 }),
  });
  return out;
}

function regulator(s: GameState, t: number): Draw[] {
  const { x, z } = REG;
  const hearing = s.t < s.timed.hearingUntil;
  const bad = s.compliance < B.COMPLIANCE_FINE_THRESHOLD;
  const lvl = q(s.compliance / 100, 20);
  const out: Draw[] = [];
  const stone = '#e6ddd0';
  out.push(shadow('f|reg', x - 5, z - 2.5, x + 5, z + 2.5));
  out.push({
    key: x + z,
    station: 'frontier',
    s: sprite(
      `f|reg|${hearing}`,
      (p) => {
        // Escalinata, cuerpo, columnas, entablamento y frontón.
        for (let k = 0; k < 3; k++) box(p, [x - 5 + k * 0.2, k * 0.15, z - 2.5], [x + 5 - k * 0.2, (k + 1) * 0.15, z + 2.6 - k * 0.3], { color: '#cfc6b8', rim: false });
        box(p, [x - 4.4, 0.45, z - 2.4], [x + 4.4, 3.2, z + 0.6], { color: '#d6ccbc', left: (xx, y) => (y < 2.4 && Math.abs(xx - x) < 0.7 ? '#5a4030' : '#d6ccbc') });
        for (let k = 0; k < 6; k++) {
          const cx = x - 3.8 + k * 1.52;
          box(p, [cx - 0.22, 0.45, z + 1.3], [cx + 0.22, 3.0, z + 1.74], { color: stone, left: (xx) => (Math.floor((xx - cx) * 16) % 3 === 0 ? tone(stone, -0.12) : stone) });
        }
        box(p, [x - 4.6, 3.0, z - 2.5], [x + 4.6, 3.5, z + 1.9], { color: stone });
        const a = proj(x - 4.6, 3.5, z + 1.9);
        const b = proj(x + 4.6, 3.5, z + 1.9);
        const c = proj(x, 4.6, z + 1.9);
        p.poly([a, b, c], rgb(tone(stone, 0.05)));
        line(p, ...a, ...c, rgb(tone(stone, -0.2)));
        line(p, ...c, ...b, rgb(tone(stone, -0.2)));
        box(p, [x - 2.2, 3.0, z + 1.9], [x + 2.2, 3.5, z + 1.95], {
          color: stone,
          left: signTex('REGULADOR', { u0: x - 2.2, u1: x + 2.2, top: 3.5, bottom: 3.0, along: 'x', bg: stone, ink: '#3a3046' }),
        });
        if (hearing)
          box(p, [x - 3.3, 1.7, z + 1.95], [x + 3.3, 2.4, z + 2.0], {
            color: C.red,
            left: signTex('COMPARECENCIA', { u0: x - 3.3, u1: x + 3.3, top: 2.4, bottom: 1.7, along: 'x', bg: C.red, ink: '#ffffff' }),
          });
      },
      { at: [x, 2, z], size: 512 },
    ),
  });
  // Medidor de cumplimiento en un tótem delante.
  const mx = x + 4.6;
  const mz = z + 3.6;
  const flick = bad && Math.floor(t * 2) % 2 === 0;
  out.push({
    key: mx + mz,
    station: 'frontier',
    s: sprite(
      `f|comp|${lvl}|${flick}`,
      (p) => {
        box(p, [mx - 0.45, 0, mz - 0.15], [mx + 0.45, 2.4, mz + 0.15], {
          color: C.dark,
          left: screenFace(mx - 0.45, mx + 0.45, 0, 2.4, (u, v) => {
            // 12 × 36 texels: barra vertical de cumplimiento y la etiqueta.
            if (v < 7) return textMask('LEY').on(u - 1, v - 1) ? C.blue : '#1f1c29';
            const f = 1 - (v - 7) / 28;
            if (u >= 3 && u <= 8 && f <= lvl / 20) return bad ? (flick ? '#ff8a8a' : C.red) : '#8fb4ff';
            return u >= 3 && u <= 8 ? '#2e2a3a' : '#1f1c29';
          }),
        });
      },
      { at: [mx, 1.2, mz] },
    ),
  });
  // Manifestantes si hay comparecencia o multas.
  if (hearing || bad) {
    for (let k = 0; k < 5; k++) {
      const px = x - 3.2 + k * 1.4;
      const pz = z + 4.4 + (k % 2) * 0.6;
      out.push(personAt(`f-prot${k}`, px, 0.55, pz, 100 + k, 'back', 0, 'frontier'));
      const up = (Math.floor(t * 3) + k) % 2;
      out.push({
        key: px + pz + 0.1,
        station: 'frontier',
        s: sprite(
          `f|placard|${k}|${up}`,
          (p) => {
            box(p, [px - 0.03, 0.9, pz - 0.03], [px + 0.03, 1.9 + up * 0.1, pz + 0.03], { color: C.woodDark, rim: false });
            box(p, [px - 0.45, 1.6 + up * 0.1, pz - 0.03], [px + 0.45, 2.1 + up * 0.1, pz + 0.03], {
              color: C.white,
              left: signTex(['STOP IA', 'PAUSA', 'NO AGI', 'STOP IA', 'MULTA'][k], { u0: px - 0.45, u1: px + 0.45, top: 2.1 + up * 0.1, bottom: 1.6 + up * 0.1, along: 'x', bg: C.white, ink: C.red }),
            });
          },
          { at: [px, 1.6, pz] },
        ),
      });
    }
  }
  return out;
}

/** Robot ayudante: cabeza con antena y ojos, cuerpo y brazos. */
function robot(p: Px, ax: number, ay: number, col: string, blink: boolean) {
  const pal = { M: rgb(C.metal), m: rgb(tone(C.metal, -0.25)), E: rgb(blink ? C.dark : col), A: rgb(col), B: rgb('#d6d2de') };
  p.art(
    [
      '....A....',
      '....M....',
      '.MMMMMMM.',
      '.MBBBBBM.',
      '.MBEBEBM.',
      '.MBBBBBM.',
      '.MMMMMMM.',
      '...mmm...',
      'M.MMMMM.M',
      'M.MAMMM.M',
      'm.MMMMM.m',
      '..MM.MM..',
      '..mm.mm..',
    ],
    pal,
    ax - 4,
    ay - 13,
  );
}

function agentsHub(s: GameState, t: number): Draw[] {
  const { x, z } = AGENTS;
  const out: Draw[] = [];
  const list: ['autoTrain' | 'autoBuy' | 'autoResearch', string, string][] = [
    ['autoTrain', 'ENTRENO', C.teal],
    ['autoBuy', 'COMPRAS', C.amber],
    ['autoResearch', 'I+D', C.violet],
  ];
  out.push({
    key: -997,
    station: 'frontier',
    s: sprite('f|agplat', (p) => box(p, [x - 5.5, 0, z - 1.8], [x + 5.5, 0.15, z + 1.8], { color: '#cfd6e6', rim: false }), { outline: null, at: [x, 0, z], size: 512 }),
  });
  list.forEach(([id, label, col], k) => {
    const on = s.automation[id];
    const cx = x - 3.6 + k * 3.6;
    const cz = z - 0.6;
    const pulse = on && Math.floor(t * 3 + k) % 3 === 0;
    out.push({
      key: cx + cz,
      station: 'frontier',
      s: sprite(
        `f|pod|${id}|${on}|${pulse}`,
        (p) => {
          const lm = textMask(label);
          box(p, [cx - 0.95, 0.15, cz - 0.5], [cx + 0.95, 2.1, cz + 0.5], {
            color: '#3a3550',
            left: screenFace(cx - 0.95, cx + 0.95, 0.15, 2.1, (u, v) => {
              if (v < 8) return lm.on(u - Math.floor((28 - lm.w) / 2), v - 1) ? (on ? col : C.metal) : '#1f1c29';
              if (!on) return v % 4 === 0 ? '#2a2636' : '#1f1c29';
              return (u * 3 + v * 7 + (pulse ? 1 : 0)) % 9 === 0 ? col : v % 3 === 0 ? tone(col, -0.55) : '#1f1c29';
            }),
          });
        },
        { at: [cx, 1, cz] },
      ),
    });
    if (on) {
      const [ax, ay] = proj(cx + 0.2, 0.15, cz + 1.2);
      const bob = Math.floor(t * 2 + k) % 2;
      out.push({ key: cx + cz + 1.2, station: 'frontier', s: sprite(`f|robot|${k}|${bob}`, (p) => robot(p, ax, ay - bob, col, (Math.floor(t * 1.5) + k) % 5 === 0), { at: [cx, 0.5, cz + 1.2] }) });
    }
  });
  out.push({ key: x + z + 2, station: 'frontier', s: sprite('f|agsign', (p) => signPost(p, x, z + 1.9, 3.4, 0.4, 0.6, 'AGENTES', '#3a3550', C.violet), { at: [x, 0.7, z + 1.9] }) });
  return out;
}

// ── Delante: la bolsa ────────────────────────────────────

function exchange(s: GameState, t: number): Draw[] {
  const { x, z } = EXCH;
  const ready = s.ipoAvailable;
  const prog = Math.max(0, Math.min(1, s.valuation / B.END_IPO_VALUATION));
  const pctTxt = `${Math.floor(prog * 100)}%`;
  const out: Draw[] = [];
  const stone = '#efe6d8';
  out.push(shadow('f|ex', x - 6, z - 3, x + 6, z + 2));
  out.push({
    key: x + z,
    station: 'api',
    s: sprite(
      `f|ex|${pctTxt}|${ready}`,
      (p) => {
        for (let k = 0; k < 3; k++) box(p, [x - 6.2 + k * 0.2, k * 0.15, z - 3], [x + 6.2 - k * 0.2, (k + 1) * 0.15, z + 2.4 - k * 0.3], { color: '#d9cfbf', rim: false });
        box(p, [x - 5.6, 0.45, z - 2.9], [x + 5.6, 4.2, z + 0.2], { color: '#ddd2c0' });
        for (let k = 0; k < 8; k++) {
          const cx = x - 5.1 + k * 1.457;
          box(p, [cx - 0.22, 0.45, z + 0.9], [cx + 0.22, 3.7, z + 1.34], { color: stone, left: (xx) => (Math.floor((xx - cx) * 16) % 3 === 0 ? tone(stone, -0.12) : stone) });
        }
        box(p, [x - 5.8, 3.7, z - 3], [x + 5.8, 4.3, z + 1.5], { color: stone });
        const a = proj(x - 5.8, 4.3, z + 1.5);
        const b = proj(x + 5.8, 4.3, z + 1.5);
        const c = proj(x, 5.6, z + 1.5);
        p.poly([a, b, c], rgb(tone(stone, 0.04)));
        line(p, ...a, ...c, rgb(tone(stone, -0.2)));
        line(p, ...c, ...b, rgb(tone(stone, -0.2)));
        // Rótulo y el teletipo con el avance hacia la salida a bolsa.
        box(p, [x - 2.4, 3.75, z + 1.5], [x + 2.4, 4.25, z + 1.55], {
          color: stone,
          left: signTex('BOLSA', { u0: x - 2.4, u1: x + 2.4, top: 4.25, bottom: 3.75, along: 'x', bg: stone, ink: '#3a3046' }),
        });
        box(p, [x - 4.6, 2.6, z + 1.34], [x + 4.6, 3.2, z + 1.4], {
          color: C.dark,
          left: (xx, y) => {
            const u = Math.floor((xx - (x - 4.6)) * 16);
            const v = Math.floor((3.2 - y) * 16);
            if (v === 0 || v >= 9) return '#2e2a3a';
            const m = textMask(`IPO ${pctTxt}`);
            if (m.on(u - 4, v - 2)) return ready ? C.green : C.amber;
            const bw = 140 - 4;
            if (u > 40 && u < bw && v >= 3 && v <= 6) return (u - 40) / (bw - 40) <= prog ? (ready ? C.green : C.amber) : '#3a3550';
            return '#1f1c29';
          },
        });
      },
      { at: [x, 2.4, z], size: 512 },
    ),
  });
  // Campana en la puerta: dorada y balanceándose cuando ya puedes salir a bolsa.
  const sw = ready ? Math.round(Math.sin(t * 4) * 2) : 0;
  const bx = x;
  const bz = z + 3.1;
  out.push({
    key: bx + bz,
    station: 'api',
    s: sprite(
      `f|bell|${ready}|${sw}`,
      (p) => {
        for (const d of [-0.6, 0.6]) box(p, [bx + d - 0.06, 0, bz - 0.06], [bx + d + 0.06, 1.8, bz + 0.06], { color: C.woodDark, rim: false });
        box(p, [bx - 0.7, 1.8, bz - 0.06], [bx + 0.7, 1.92, bz + 0.06], { color: C.woodDark });
        const [ax, ay] = proj(bx, 1.8, bz);
        const g = ready ? '#f5c542' : '#a09a90';
        const pal = { G: rgb(g), g: rgb(tone(g, -0.25)), H: rgb(tone(g, 0.3)), k: rgb(C.dark) };
        p.art(['...gg...', '..GGGg..', '.HGGGGg.', '.HGGGGg.', '.GGGGGg.', 'GGGGGGgg', 'gggggggg', '...kk...'], pal, ax - 4 + sw, ay + 1);
      },
      { at: [bx, 1.2, bz] },
    ),
  });
  return out;
}

// ── Árboles por todo el terreno ──────────────────────────

const FOREST: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  for (let i = 0; i < 700 && out.length < 90; i++) {
    const x = T.x0 + 1.5 + hash(i, 1.7) * (T.x1 - T.x0 - 3);
    const z = T.z0 + 1.5 + hash(i, 9.3) * (T.z1 - T.z0 - 3);
    if (ZONES.some((r) => inR(x, z, [r[0] - 1, r[1] + 1, r[2] - 1, r[3] + 1]))) continue;
    if (out.some(([ox, oz]) => Math.hypot(ox - x, oz - z) < 2.6)) continue;
    out.push([x, z, 0.8 + hash(i, 4.1) * 0.6]);
  }
  return out;
})();

function forest(): Draw[] {
  return FOREST.flatMap(([x, z, k], i) => [
    shadow(`f|tree${i}`, x - 0.9 * k, z - 0.6 * k, x + 0.9 * k, z + 0.6 * k),
    { key: x + z, s: sprite(`f|tree|${i}`, (p) => tree(p, ...proj(x, 0, z), k * 1.3), { at: [x, 2, z] }) },
  ]);
}

// ── Escena ───────────────────────────────────────────────

function scene(s: GameState, t: number): Draw[] {
  const frame = Math.floor(t * 6) % 2;
  return [
    ...campusDraws(s, t),
    ...forest(),
    ...datacenterPark(s),
    ...power(s, t),
    ...safetyLab(s, frame, t),
    ...regulator(s, t),
    ...agentsHub(s, t),
    ...exchange(s, t),
  ];
}

export const FRONTIER_2D: SceneDef = {
  id: 'frontier',
  bg: '#7fb0d8',
  background,
  draws: scene,
  labels: {
    ...CAMPUS_2D.labels,
    compute: () => 'Computación y energía',
    frontier: () => 'Seguridad, regulación y agentes',
    api: () => 'Negocio y bolsa',
  },
  focus: {
    ...CAMPUS_2D.focus,
    frontier: [-31, 1, 3],
  },
  home: [-1, 0.5, 2.5],
};

