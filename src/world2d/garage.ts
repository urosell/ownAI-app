// El garaje (Fases 0–1) en pixel art 2D: casillas isométricas y sprites dibujados píxel a píxel.
// Lee el estado del juego; nunca lo cambia. Mismas estaciones que la versión 3D.
import { totalTokens } from '../engine/formulas';
import type { GameState } from '../engine/state';
import { C, cloud, lamp, person } from './art';
import { box, proj, type Tex } from './iso';
import { hash, shadow, sprite, table, type Draw, type SceneDef } from './kit';
import { dither, rgb, tone, type Sprite } from './raster';

// ── Texturas (por píxel, en coordenadas del mundo) ───────

const LAMP = { x: 0.8, z: -0.4 };

/** Tablas de madera: filas de 0,25 m, juntas a tresbolillo, vetas y la luz de la lámpara en trama de puntos. */
const planks: Tex = (x, _y, z, px, py) => {
  const tv = Math.floor((z + 4) * 16);
  const row = Math.floor(tv / 4);
  const tu = Math.floor((x + 6) * 16) + ((row * 7) % 20);
  const plank = Math.floor(tu / 20);
  let k = (hash(row, plank) - 0.5) * 0.12;
  if (tv % 4 === 0) k = -0.32;
  else if (tu % 20 === 0) k = -0.26;
  else if ((tu * 3 + row * 5) % 11 === 0 && tv % 4 === 2) k -= 0.1;
  // Luz cálida de la lámpara: dos escalones con trama de Bayer, nada de degradado suave.
  const d = Math.hypot(x - LAMP.x, (z - LAMP.z) * 1.15);
  const light = Math.max(0, 1 - d / 3.6) * 2;
  if (light > dither(px, py) + 1) k += 0.16;
  else if (light > dither(px, py)) k += 0.08;
  return tone(C.floor, k);
};

/** Papel pintado de rayas, zócalo de madera abajo y moldura arriba. `u`: coordenada a lo largo de la pared. */
const wallpaper =
  (base: string, along: 'x' | 'z'): Tex =>
  (x, y, z) => {
    if (y < 0.5) return y > 0.42 ? tone(C.woodDark, 0.2) : tone(C.woodDark, (Math.floor((along === 'x' ? x : z) * 16) % 24 === 0 ? -0.2 : 0));
    if (y > 3.82) return y > 3.94 ? tone(C.woodDark, 0.25) : C.woodDark;
    const u = Math.floor(((along === 'x' ? x : z) + 8) * 16) % 8;
    const v = Math.floor(y * 16);
    if (u === 0 || u === 1) return tone(base, 0.08);
    if (u === 5) return tone(base, -0.1);
    // Florecitas de la tela cada pocas rayas.
    if (u === 3 && v % 12 === 6) return tone(base, 0.22);
    return base;
  };

// ── Escena ───────────────────────────────────────────────

function background(): Sprite {
  return sprite('g|bg', (p) => {
    // Paredes: fondo (z = -4) y lateral izquierda (x = -6), con grosor y remate de madera.
    box(p, [-6.3, 0, -4.3], [6, 4, -4], { color: tone(C.woodDark, 0.1), left: wallpaper(C.wallBack, 'x'), rim: false });
    box(p, [-6.3, 0, -4], [-6, 4, 4], { color: tone(C.woodDark, 0.1), right: wallpaper(tone(C.wallLeft, -0.05), 'z'), rim: false });
    // Suelo de tablas.
    box(p, [-6, -0.45, -4], [6, 0, 4], { color: tone(C.woodDark, -0.05), top: planks, rim: false });
  }, { size: 512 });
}

function scene(s: GameState, t: number): Draw[] {
  const p1 = s.phase >= 1;
  const busy = s.queue.length > 0;
  const training = !!s.currentRun;
  const frame = Math.floor(t * 6) % 2;
  const blink = Math.floor(t * 2) % 2;
  const out: Draw[] = [];

  // Puerta del garaje → producto.
  out.push({
    key: -9,
    station: 'door',
    s: sprite('g|door', (p) =>
      box(p, [-5, 0, -4], [-2.2, 3, -3.9], {
        color: '#b9b2c4',
        left: (_x, y) => {
          const v = Math.floor(y * 16);
          if (v % 8 === 0) return '#7d7590';
          if (v % 8 === 1) return '#d8d2e2';
          return v % 16 < 8 ? '#c4bdd0' : '#b2aac0';
        },
      }),
    ),
  });
  if (p1 || s.niche) {
    // Cartel de producto delante de la puerta.
    out.push(shadow('g|sign', -4.3, -3.0, -2.9, -2.8));
    out.push({
      key: -6.5,
      station: 'door',
      s: sprite(`g|sign|${s.niche ?? ''}`, (p) => {
        box(p, [-4.2, 0, -2.95], [-4.1, 0.7, -2.85], { color: C.woodDark, rim: false });
        box(p, [-3.1, 0, -2.95], [-3.0, 0.7, -2.85], { color: C.woodDark, rim: false });
        box(p, [-4.35, 0.6, -2.95], [-2.85, 1.45, -2.85], {
          color: C.amber,
          left: (x, y) => {
            const u = Math.floor((x + 4.35) * 16);
            const v = Math.floor((y - 0.6) * 16);
            if (u < 1 || u > 22 || v < 1 || v > 12) return tone(C.amber, -0.3);
            if ((v === 4 || v === 8) && u > 4 && u < 18) return '#3a2030';
            if (v === 6 && u > 4 && u < 13) return '#3a2030';
            return C.amber;
          },
        });
      }),
    });
  }

  // Pósters de marketing en la pared izquierda.
  const posterCols = [C.pink, C.teal, C.amber, C.violet, C.red];
  for (let k = 0; k < Math.min(5, s.marketing); k++) {
    const zc = -2.4 + k * 0.9;
    const yb = 2.15 + (k % 2) * 1.0;
    const col = posterCols[k];
    out.push({
      key: -8 + zc * 0.01,
      s: sprite(`g|poster|${k}`, (p) =>
        box(p, [-6, yb, zc - 0.32], [-5.94, yb + 0.9, zc + 0.32], {
          color: col,
          right: (_x, y, z) => {
            const u = Math.floor((z - zc + 0.32) * 16);
            const v = Math.floor((y - yb) * 16);
            if (u === 0 || u >= 9 || v === 0 || v >= 13) return tone(col, 0.35);
            if (v > 3 && v < 8 && u > 2 && u < 7) return tone(col, -0.35);
            if (v === 10 && u > 1 && u < 8) return tone(col, -0.2);
            return tone(col, -0.08);
          },
        }),
      ),
    });
  }

  // Pizarra → investigación, con las ideas y el pósit del dinero.
  const ideas = Math.min(12, Math.floor(s.ideas / 5));
  const note = s.money < 100 ? C.red : s.money < 1000 ? C.amber : C.green;
  const dots = [C.red, C.teal, C.violet];
  out.push({
    key: -8.5,
    station: 'whiteboard',
    s: sprite(`g|board|${ideas}|${note}`, (p) => {
      box(p, [-1.2, 1.95, -4], [1.2, 3.45, -3.92], {
        color: C.white,
        left: (x, y) => {
          const u = Math.floor((x + 1.2) * 16);
          const v = Math.floor((y - 1.95) * 16);
          if (u === 0 || u >= 37 || v === 0 || v >= 23) return C.metal;
          for (let k = 0; k < ideas; k++) {
            const dx = -0.95 + (k % 6) * 0.38;
            const dy = 3.05 - Math.floor(k / 6) * 0.4;
            if (Math.abs(x - dx) < 0.09 && Math.abs(y - dy) < 0.07) return dots[k % 3];
          }
          // Garabatos de rotulador.
          if (v === 6 && u > 4 && u < 20 && u % 5 !== 0) return '#7fa8f0';
          return C.white;
        },
      });
      box(p, [-1.25, 1.86, -4], [1.25, 1.95, -3.82], { color: C.metal });
      box(p, [1.35, 2.9, -4], [1.75, 3.3, -3.96], { color: note });
    }),
  });

  // Mesa de la fundadora → ordenador.
  const screen = busy ? (blink ? C.amber : tone(C.amber, 0.15)) : C.blue;
  const pizzas = Math.min(4, 1 + Math.floor(s.promptsAnswered / 200));
  out.push(shadow('g|desk', 0.1, 0.45, 2.3, 1.55));
  out.push({
    key: 2.2,
    station: 'pc',
    s: table(`g|desk|${screen}`, 1.2, 1.0, 2.2, 1.1, 0.9, C.wood, C.woodDark, (p) => {
      // Teclado, taza y monitor (la pantalla mira hacia la fundadora, hacia el espectador).
      box(p, [0.8, 0.9, 1.05], [1.6, 0.95, 1.3], { color: '#4a4058' });
      box(p, [1.9, 0.9, 1.05], [2.05, 1.08, 1.2], { color: C.white });
      box(p, [1.15, 0.9, 0.6], [1.25, 1.15, 0.68], { color: C.dark, rim: false });
      box(p, [0.7, 1.15, 0.6], [1.7, 1.8, 0.7], {
        color: C.dark,
        left: (x, y) => {
          const u = Math.floor((x - 0.7) * 16);
          const v = Math.floor((y - 1.15) * 16);
          if (u < 1 || u > 14 || v < 1 || v > 9) return C.dark;
          if (v % 3 === 0 && u > 2 && u < 4 + ((v * 5) % 9)) return tone(screen, -0.35);
          return screen;
        },
      });
    }),
  });
  out.push({ key: 2.95, station: 'pc', s: sprite(`g|founder|${busy ? frame : 0}`, (p) => person(p, ...proj(1.2, 0.42, 1.8), 1, 'back', busy ? frame : 0)) });
  out.push({
    key: 3.35,
    station: 'pc',
    s: sprite('g|chair', (p) => {
      box(p, [1.15, 0, 2.05], [1.25, 0.42, 2.15], { color: C.dark, rim: false });
      box(p, [0.92, 0.38, 2.12], [1.48, 0.78, 2.22], { color: '#4a3d5c' });
    }),
  });
  out.push(shadow('g|pizza', 2.55, 2.05, 3.25, 2.75));
  out.push({
    key: 5.3,
    station: 'pc',
    s: sprite(`g|pizza|${pizzas}`, (p) => {
      for (let k = 0; k < pizzas; k++) {
        const o = (k % 2) * 0.06;
        box(p, [2.55 + o, k * 0.08, 2.05 - o], [3.25 + o, k * 0.08 + 0.07, 2.75 - o], { color: C.cardboard });
      }
    }),
  });

  // Mesa plegable de anotadores: los de atrás miran al espectador; los de delante, de espaldas.
  const ann = Math.min(6, s.annotators);
  out.push(shadow('g|ann', -4.4, 0.55, -1.6, 1.45));
  for (let k = 3; k < ann; k++) {
    const x = -4.0 + (k % 3) * 1.0;
    out.push({ key: -3 + k * 0.01, station: 'annotators', s: sprite(`g|annB|${k}|${frame}`, (p) => person(p, ...proj(x, 0.4, 0.15), k + 5, 'front', frame + k)) });
  }
  out.push({
    key: -2.0,
    station: 'annotators',
    s: table(`g|annT|${ann}`, -3.0, 1.0, 2.8, 0.9, 0.8, C.white, C.metal, (p) => {
      for (let k = 0; k < ann; k++) {
        const x = -4.0 + (k % 3) * 1.0;
        const back = k >= 3;
        const zc = back ? 0.75 : 1.2;
        box(p, [x - 0.2, 0.8, zc - 0.12], [x + 0.2, 0.83, zc + 0.12], { color: '#4a4058', rim: false });
        // Pantalla del portátil: hacia quien lo usa.
        if (back) box(p, [x - 0.2, 0.83, zc - 0.14], [x + 0.2, 1.08, zc - 0.11], { color: '#5a5068' });
        else box(p, [x - 0.2, 0.83, zc + 0.11], [x + 0.2, 1.08, zc + 0.14], { color: '#5a5068' });
      }
      if (ann === 0) box(p, [-3.45, 0.8, 0.95], [-2.55, 1.3, 1.0], { color: C.white });
    }),
  });
  for (let k = 0; k < Math.min(3, ann); k++) {
    const x = -4.0 + (k % 3) * 1.0;
    out.push({ key: -1.5 + k * 0.01, station: 'annotators', s: sprite(`g|annF|${k}|${frame}`, (p) => person(p, ...proj(x, 0.4, 1.85), k + 5, 'back', frame + k)) });
  }

  // Mesa de GPUs: las tarjetas se apilan; el LED parpadea mientras entrena.
  const gpus = Math.min(12, s.gpus.consumer);
  const led = training ? (frame ? C.teal : tone(C.teal, -0.5)) : C.amber;
  out.push(shadow('g|rack', 2.3, -2.5, 4.9, -1.1));
  out.push({
    key: 1.8,
    station: 'rack',
    s: table(`g|rack|${gpus}|${led}`, 3.6, -1.8, 2.6, 1.4, 0.9, C.metal, C.dark, (p) => {
      box(p, [3.3, 0, -1.07], [3.9, 0.08, -0.93], { color: C.white });
      const slots: [number, number, number][] = [];
      for (let k = 0; k < gpus; k++) slots.push([2.75 + (k % 3) * 0.85, 0.9 + Math.floor(k / 6) * 0.17, -2.3 + (Math.floor(k / 3) % 2) * 0.55]);
      // De atrás hacia delante y de abajo arriba, para que se tapen bien.
      slots.sort((a, b) => a[1] - b[1] || a[0] + a[2] - (b[0] + b[2]));
      for (const [gx, gy, gz] of slots) {
        box(p, [gx - 0.35, gy, gz - 0.19], [gx + 0.35, gy + 0.16, gz + 0.19], {
          color: '#3d3550',
          top: (x, _y, z) => {
            // Dos ventiladores.
            const f = Math.min(Math.hypot(x - (gx - 0.17), z - gz), Math.hypot(x - (gx + 0.17), z - gz));
            if (f < 0.04) return '#2a2238';
            if (f < 0.13) return C.metal;
            return tone('#3d3550', 0.14);
          },
        });
        const [lx, ly] = proj(gx + 0.3, gy + 0.08, gz + 0.19);
        p.set(lx, ly, rgb(led));
      }
    }),
  });
  if (s.gpus.rented > 0) {
    const [cx, cy] = proj(3.6, 3.4, -2.0);
    const bob = Math.round(Math.sin(t * 1.6));
    out.push({ key: 99, station: 'rack', s: sprite(`g|cloud|${s.gpus.rented}|${bob}`, (p) => cloud(p, cx, cy + bob, s.gpus.rented)) });
  }

  // Cajas de discos duros → datos.
  const tokens = totalTokens(s);
  const boxes = p1 ? Math.max(tokens > 0 ? 1 : 0, Math.min(6, Math.ceil(Math.log10(tokens + 1) - 5))) : 0;
  const nBoxes = Math.max(boxes, p1 ? 1 : 0);
  if (nBoxes > 0) {
    out.push(shadow(`g|data|${Math.min(2, nBoxes)}`, 4.3, 2.36, 4.3 + (nBoxes > 1 ? 1.25 : 0.6), 2.84));
    out.push({
      key: 7.3,
      station: 'data',
      s: sprite(`g|data|${nBoxes}|${boxes > 0}`, (p) => {
        for (let k = 0; k < nBoxes; k++) {
          const x = 4.3 + (k % 2) * 0.65;
          const y = Math.floor(k / 2) * 0.43;
          const col = boxes > 0 ? C.cardboard : '#a88d68';
          box(p, [x, y, 2.36], [x + 0.6, y + 0.42, 2.84], {
            color: col,
            top: (xx) => (Math.abs(xx - (x + 0.3)) < 0.05 ? '#d9c08a' : tone(col, 0.14)),
            left: (xx) => (Math.abs(xx - (x + 0.3)) < 0.05 ? '#d9c08a' : col),
          });
        }
      }),
    });
  }

  // Lámpara: lo último, cuelga por delante de todo.
  out.push({ key: 100, s: sprite('g|lamp', (p) => lamp(p, ...proj(0.8, 4.3, -0.4), proj(0.8, 5.1, -0.4)[1])) });
  return out;
}


const LABELS: Record<string, (s: GameState) => string> = {
  door: () => 'Producto',
  whiteboard: () => 'Investigación',
  pc: () => 'Ordenador',
  annotators: () => 'Anotadores',
  rack: (s) => (s.phase === 0 ? 'Primera GPU' : 'GPUs y entrenamiento'),
  data: () => 'Datos',
};
const ENABLED: Record<string, (s: GameState) => boolean> = {
  door: (s) => s.phase >= 1,
  whiteboard: (s) => s.phase === 1,
  data: (s) => s.phase >= 1,
};

export const GARAGE_2D: SceneDef = {
  id: 'garage',
  bg: C.bg,
  background,
  draws: scene,
  labels: LABELS,
  enabled: ENABLED,
  focus: {
    pc: [1.2, 1.2, 1.0],
    rack: [3.6, 1.2, -1.8],
    annotators: [-3.0, 1.0, 1.2],
    data: [4.9, 0.8, 2.6],
    whiteboard: [0, 2.6, -3.6],
    door: [-3.2, 1.9, -2.9],
  },
  home: [0, 1.4, 0],
};
