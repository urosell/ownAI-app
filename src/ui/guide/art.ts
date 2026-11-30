// Ilustraciones de la guía inicial (fase 0), en pixel art con el mismo motor que el mundo 2D.
// Cada una dibuja una escenita pequeña alrededor del origen; la guía la recorta y la amplía a escala entera.
import { C, person, tree } from '../../world2d/art';
import { textMask } from '../../world2d/font';
import { box, proj } from '../../world2d/iso';
import { rgb, type Px } from '../../world2d/raster';
import { PHASE_ART } from './phaseArt';

const OUTER = '#c98f6a';

function deskWithLaptop(p: Px, x: number, z: number, screen: string) {
  box(p, [x - 0.6, 0, z - 0.35], [x - 0.5, 0.7, z - 0.25], { color: C.woodDark, rim: false });
  box(p, [x + 0.5, 0, z - 0.35], [x + 0.6, 0.7, z - 0.25], { color: C.woodDark, rim: false });
  box(p, [x - 0.7, 0.7, z - 0.4], [x + 0.7, 0.8, z + 0.4], { color: C.wood });
  box(p, [x - 0.25, 0.8, z - 0.05], [x + 0.25, 0.83, z + 0.25], { color: '#4a4058', rim: false });
  box(p, [x - 0.25, 0.83, z + 0.22], [x + 0.25, 1.15, z + 0.25], { color: '#4a4058', left: () => screen });
}

const bubble = (p: Px, x: number, y: number, w: number, col: string, tail: 'l' | 'r') => {
  const c = rgb(col);
  p.rect(x + 1, y, w - 2, 7, c);
  p.rect(x, y + 1, w, 5, c);
  const ink = rgb('#2e2a3a');
  for (let i = 3; i < w - 3; i += 2) p.set(x + i, y + 3, ink);
  if (tail === 'l') p.rect(x + 2, y + 7, 2, 2, c);
  else p.rect(x + w - 4, y + 7, 2, 2, c);
};

const BASE_ART: Record<string, (p: Px) => void> = {
  // La fundadora en su garaje, con una idea.
  welcome: (p) => {
    box(p, [-2.2, -0.2, -1.4], [2.2, 0, 1.4], { color: C.floor, rim: false });
    box(p, [-2.2, 0, -1.6], [2.2, 2.0, -1.4], { color: C.wallBack, rim: false });
    tree(p, ...proj(1.6, 0, -0.9), 0.7);
    person(p, ...proj(-0.1, 0.42, -0.2), 1, 'front', 0);
    deskWithLaptop(p, -0.1, 0.4, C.blue);
    // Bombilla de la idea.
    const [ax, ay] = proj(-0.1, 2.0, -0.2);
    p.art(['.YYY.', 'YYYYY', 'YYwYY', '.YYY.', '.ggg.', '..g..'], { Y: rgb('#ffd34d'), w: rgb('#fff7d6'), g: rgb('#8d8aa0') }, ax - 2, ay - 6);
  },
  // Prompts que llegan y la fundadora tecleando.
  inbox: (p) => {
    person(p, ...proj(0, 0.42, -0.2), 4, 'front', 1);
    deskWithLaptop(p, 0, 0.4, C.amber);
    const [ax, ay] = proj(0, 1.4, 0);
    bubble(p, ax - 40, ay - 30, 22, C.white, 'r');
    bubble(p, ax + 14, ay - 38, 18, C.white, 'l');
    bubble(p, ax - 30, ay - 46, 16, C.white, 'r');
    bubble(p, ax + 20, ay - 20, 20, C.teal, 'l');
    p.art(['.ggg.', 'g.g.g', 'ggggg', 'g...g'], { g: rgb('#f5c542') }, ax + 30, ay - 6);
  },
  // Anotadores en la mesa plegable: la "IA" son personas.
  team: (p) => {
    for (let k = 0; k < 3; k++) person(p, ...proj(-1 + k * 1.0, 0.42, -0.3), 5 + k, 'front', k % 2);
    box(p, [-1.7, 0.7, -0.05], [1.7, 0.8, 0.6], { color: C.white });
    for (let k = 0; k < 3; k++) box(p, [-1.2 + k * 1.0, 0.8, 0.05], [-0.8 + k * 1.0, 1.05, 0.08], { color: '#5a5068' });
    // Cartel: "¿IA?" en la fuente de píxeles del mundo.
    const [ax, ay] = proj(0, 2.1, -0.3);
    const m = textMask('¿IA?');
    p.rect(ax - 9, ay - 8, 19, 9, rgb(C.pink));
    for (let v = 0; v < 5; v++) for (let u = 0; u < m.w; u++) if (m.on(u, v)) p.set(ax - 9 + Math.floor((19 - m.w) / 2) + u, ay - 6 + v, rgb('#ffffff'));
  },
  // La primera GPU y los inversores.
  gpu: (p) => {
    box(p, [-1.2, 0.7, -0.6], [1.2, 0.8, 0.6], { color: C.metal });
    box(p, [-0.5, 0.8, -0.25], [0.5, 1.05, 0.25], {
      color: '#3d3550',
      top: (x, _y, z) => (Math.min(Math.hypot(x + 0.24, z), Math.hypot(x - 0.24, z)) < 0.17 ? C.metal : '#4f4664'),
    });
    const [lx, ly] = proj(0.45, 0.92, 0.25);
    p.set(lx, ly, rgb(C.teal));
    for (const [x, z] of [
      [-1.1, -0.5],
      [1.0, -0.5],
      [-1.1, 0.4],
      [1.0, 0.4],
    ])
      box(p, [x, 0, z], [x + 0.1, 0.7, z + 0.1], { color: C.dark, rim: false });
    // Estrellitas de "esto es una IA de verdad".
    const [ax, ay] = proj(0, 1.6, 0);
    for (const [dx, dy] of [
      [-22, -6],
      [18, -12],
      [0, -20],
    ])
      p.art(['.y.', 'yyy', '.y.'], { y: rgb('#ffd34d') }, ax + dx, ay + dy);
  },
  // Las fases: garaje → oficina → centro de datos → ¿?
  phases: (p) => {
    const steps: [number, string, number][] = [
      [-3, C.wood, 0.6],
      [-1, OUTER, 1.0],
      [1, '#8d8aa0', 1.5],
      [3, '#ffd34d', 2.1],
    ];
    steps.forEach(([x, col, h]) => box(p, [x - 0.7, 0, -0.7], [x + 0.7, h, 0.7], { color: col }));
    const [ax, ay] = proj(3, 2.1, 0);
    p.art(['.ww.', 'w..w', '...w', '..w.', '....', '..w.'], { w: rgb('#2e2a3a') }, ax - 2, ay - 8);
  },
};

export const ART: Record<string, (p: Px) => void> = { ...BASE_ART, ...PHASE_ART };
