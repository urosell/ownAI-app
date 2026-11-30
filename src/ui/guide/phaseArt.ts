// Ilustraciones de las guías de las fases 1–3, en pixel art con el motor del mundo 2D.
import { C, cloud, person, tree } from '../../world2d/art';
import { textMask } from '../../world2d/font';
import { box, line, proj } from '../../world2d/iso';
import { signTex } from '../../world2d/kit';
import { rgb, tone, type Px } from '../../world2d/raster';

const OUTER = '#c98f6a';

/** Texto de la fuente 3×5 pintado en plano, centrado en (cx, y). */
function label(p: Px, text: string, cx: number, y: number, col: string) {
  const m = textMask(text);
  const c = rgb(col);
  for (let v = 0; v < 5; v++) for (let u = 0; u < m.w; u++) if (m.on(u, v)) p.set(cx - Math.floor(m.w / 2) + u, y + v, c);
}

function rack(p: Px, x: number, z: number, led: string) {
  box(p, [x - 0.42, 0, z - 0.45], [x + 0.42, 2.0, z + 0.45], {
    color: '#34303f',
    left: (xx, y) => {
      const v = Math.floor((2.0 - y) * 16);
      const u = Math.floor((xx - (x - 0.42)) * 16);
      if (u < 1 || u > 12 || v < 2 || v > 29) return '#2a2636';
      const tv = (v - 2) % 7;
      if (tv === 0) return '#2a2636';
      if (u === 10 && tv === 3) return led;
      return tv % 2 ? '#4a4560' : '#544e6a';
    },
  });
}

function standScreen(p: Px, x: number, z: number, w: number, h: number, y0: number, fn: (u: number, v: number) => string) {
  box(p, [x - 0.06, 0, z - 0.1], [x + 0.06, y0, z - 0.02], { color: C.dark, rim: false });
  box(p, [x - w / 2, y0, z - 0.08], [x + w / 2, y0 + h, z], {
    color: C.dark,
    left: (xx, y) => {
      const u = Math.floor((xx - (x - w / 2)) * 16);
      const v = Math.floor((y0 + h - y) * 16);
      if (u < 1 || v < 1 || u >= Math.round(w * 16) - 1 || v >= Math.round(h * 16) - 1) return C.dark;
      return fn(u - 1, v - 1);
    },
  });
}

export const PHASE_ART: Record<string, (p: Px) => void> = {
  // Fase 1: la puerta del garaje con el cartel del producto.
  product: (p) => {
    box(p, [-2, -0.2, -1], [2, 0, 1.2], { color: C.floor, rim: false });
    box(p, [-2, 0, -1.2], [2, 2.4, -1], {
      color: C.wallBack,
      left: (x, y) => (Math.abs(x + 0.2) < 1.2 && y < 1.9 ? (Math.floor(y * 16) % 8 === 0 ? '#7d7590' : '#c4bdd0') : C.wallBack),
    });
    for (const d of [-0.75, 0.55]) box(p, [d - 0.05, 0, 0.1], [d + 0.05, 0.7, 0.2], { color: C.woodDark, rim: false });
    box(p, [-1.0, 0.6, 0.1], [0.8, 1.4, 0.2], {
      color: C.amber,
      left: signTex('TU NICHO\nAQUI', { u0: -1.0, u1: 0.8, top: 1.4, bottom: 0.6, along: 'x', bg: C.amber, ink: '#3a2030', border: tone(C.amber, -0.3) }),
    });
    person(p, ...proj(1.3, 0.0, 0.4), 6, 'front', 0);
  },
  // Fase 1: cajas de datos y la pizarra de ideas.
  dataIdeas: (p) => {
    box(p, [-2.2, -0.2, -1], [2.2, 0, 1.2], { color: C.floor, rim: false });
    box(p, [-2.2, 0, -1.2], [2.2, 2.4, -1], { color: C.wallBack, rim: false });
    box(p, [-0.2, 1.0, -1.0], [1.8, 2.1, -0.92], {
      color: C.white,
      left: (x, y) => {
        const u = Math.floor((x + 0.2) * 16);
        const v = Math.floor((2.1 - y) * 16);
        if (u === 0 || u >= 31 || v === 0 || v >= 17) return C.metal;
        if ((u % 6 === 3 || u % 6 === 4) && v % 6 === 3) return [C.red, C.teal, C.violet][(u + v) % 3];
        if (v === 13 && u > 3 && u < 20) return '#7fa8f0';
        return C.white;
      },
    });
    for (let k = 0; k < 5; k++) {
      const x = -1.9 + (k % 2) * 0.65;
      const y = Math.floor(k / 2) * 0.43;
      box(p, [x, y, 0.2], [x + 0.6, y + 0.42, 0.68], { color: C.cardboard, top: (xx) => (Math.abs(xx - (x + 0.3)) < 0.05 ? '#e6d3a4' : tone(C.cardboard, 0.14)) });
    }
  },
  // Fase 1: usuarios de pago llegando con su móvil.
  users: (p) => {
    for (let k = 0; k < 5; k++) {
      const x = -1.6 + k * 0.8;
      const z = (k % 2) * 0.4;
      const [ax, ay] = proj(x, 0.0, z);
      person(p, ax, ay, 2 + k * 3, 'front', 0);
      p.rect(ax + 2, ay - 6, 2, 3, rgb(C.dark));
      p.set(ax + 2, ay - 5, rgb(C.teal));
    }
    const [cx, cy] = proj(0, 2.2, 0);
    for (const [dx, dy] of [
      [-20, 0],
      [0, -6],
      [20, 0],
    ])
      p.art(['.ggg.', 'ggGgg', 'gGgGg', 'ggGgg', '.ggg.'], { g: rgb('#f5c542'), G: rgb('#b8862e') }, cx + dx - 2, cy + dy);
  },
  // Fase 2: el campus, oficina y centro de datos.
  campus: (p) => {
    box(p, [-4, -0.3, -2.2], [4, 0, 2.6], { color: '#86b56f', rim: false });
    box(p, [-3.6, 0, -1.8], [-0.4, 0.15, 1.8], { color: '#d8d0c4', rim: false });
    box(p, [-3.7, 0, -2.0], [-0.3, 1.6, -1.8], { color: OUTER });
    box(p, [-3.8, 0, -1.8], [-3.6, 1.6, 1.8], { color: tone(OUTER, -0.1) });
    box(p, [-2.0, 0, -1.8], [-1.9, 0.45, 1.7], { color: '#e9dccb', rim: false });
    box(p, [-2.8, 1.6, -2.0], [-1.2, 2.1, -1.9], {
      color: C.dark,
      left: signTex('OWNAI', { u0: -2.8, u1: -1.2, top: 2.1, bottom: 1.6, along: 'x', bg: '#2e2a3a', ink: C.amber }),
    });
    const folks: [number, number, number][] = [
      [-2.7, -1.0, 1],
      [-1.2, -0.8, 2],
      [-2.6, 0.8, 3],
    ];
    for (const [x, z, k] of folks) person(p, ...proj(x, 0.15, z), k, 'front', 0);
    box(p, [-3.6, 0, 1.7], [-0.3, 0.45, 1.85], { color: '#e9dccb', rim: false });
    box(p, [-0.45, 0, -1.8], [-0.3, 0.45, 1.85], { color: '#e9dccb', rim: false });
    box(p, [0.6, 0, -1.8], [3.6, 0.15, 1.8], { color: '#5a5668', rim: false });
    box(p, [0.5, 0, -2.0], [3.7, 1.9, -1.8], { color: '#8d8aa0' });
    rack(p, 1.3, -1.0, C.teal);
    rack(p, 2.4, -1.0, C.amber);
  },
  // Fase 2: racks y la pantalla con la curva de pérdida.
  pretrain: (p) => {
    box(p, [-2.4, -0.2, -1.4], [2.4, 0, 1.4], { color: '#5a5668', rim: false });
    rack(p, -1.6, -0.6, C.teal);
    rack(p, -0.6, -0.6, C.teal);
    standScreen(p, 1.2, 0.4, 1.6, 0.9, 0.9, (u, v) => {
      const cy = 1 + 9 * (1 - Math.exp(-u / 6));
      if (Math.abs(v - cy) < 0.9) return C.teal;
      return v % 4 === 0 ? '#2a2636' : '#1f1c29';
    });
  },
  // Fase 2: los tres canales de venta (app de chat, partners de nube y API).
  channels: (p) => {
    box(p, [-2.6, -0.2, -1.2], [2.6, 0, 1.2], { color: '#86b56f', rim: false });
    box(p, [-2.2, 0.1, -0.2], [-1.0, 2.6, 0.1], {
      color: C.dark,
      left: (x, y) => {
        const u = Math.floor((x + 2.2) * 16);
        const v = Math.floor((2.6 - y) * 16);
        if (u < 2 || u > 16 || v < 3 || v > 36) return C.dark;
        if (v < 8) return '#2e2a3a';
        if (v >= 11 && v <= 13 && u > 8) return '#ffb84d';
        if (v >= 16 && v <= 18 && u < 12) return C.teal;
        if (v >= 21 && v <= 23 && u > 9) return '#ffb84d';
        return '#fff3dc';
      },
    });
    ['#3c7ee0', '#ff9a2e', '#4caf50'].forEach((col, k) => {
      const x = 0.0 + k * 0.9;
      box(p, [x - 0.04, 0, -0.6], [x + 0.04, 2.2, -0.52], { color: C.metal, rim: false });
      box(p, [x + 0.04, 1.75, -0.58], [x + 0.7, 2.15, -0.54], { color: col });
    });
    box(p, [0.4, 0, 0.5], [1.6, 0.5, 0.9], {
      color: '#2e2a3a',
      left: signTex('API', { u0: 0.4, u1: 1.6, top: 0.5, bottom: 0, along: 'x', bg: '#2e2a3a', ink: '#ffffff' }),
    });
  },
  // Fase 2: la junta, con la gráfica de ARR.
  board: (p) => {
    box(p, [-2.4, -0.2, -1.4], [2.4, 0, 1.4], { color: '#c7b8de', rim: false });
    standScreen(p, 0, -1.0, 1.8, 0.95, 1.0, (u, v) => {
      const pts = [12, 10, 11, 7, 5, 2];
      const fx = (u / 26) * (pts.length - 1);
      const i = Math.min(pts.length - 2, Math.floor(fx));
      const yv = pts[i] + (pts[i + 1] - pts[i]) * (fx - i);
      if (Math.abs(v - yv) < 1) return C.green;
      return v % 4 === 0 ? '#2e2a3a' : '#1f1c29';
    });
    for (let k = 0; k < 3; k++) person(p, ...proj(-1 + k * 1.0, 0.42, -0.2), 50 + k, 'front', 0, '#3a3550');
    box(p, [-1.6, 0.7, 0.05], [1.6, 0.8, 0.7], { color: '#7a4a2a' });
    for (const d of [-1.5, 1.4]) box(p, [d, 0, 0.55], [d + 0.1, 0.7, 0.65], { color: C.dark, rim: false });
  },
  // Fase 3: el centro de datos grande, con su energía.
  datacenter: (p) => {
    box(p, [-3, -0.2, -1.8], [3, 0, 1.8], { color: '#5a5668', rim: false });
    for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) rack(p, -2.2 + k * 1.0, -1.0 + r * 1.3, (k + r) % 2 ? C.teal : C.amber);
    const [ax, ay] = proj(1.6, 3.0, -1.4);
    p.art(['....YYY', '...YYY.', '..YYY..', '.YYYYY.', '...YY..', '..YY...', '.YY....', 'Y......'], { Y: rgb('#ffd34d') }, ax - 3, ay - 4);
    cloud(p, ...proj(-1.6, 3.2, -1.4), 3);
  },
  // Fase 3: seguridad y regulación.
  safety: (p) => {
    box(p, [-2, -0.2, -1], [2, 0, 1.2], { color: C.floor, rim: false });
    person(p, ...proj(-0.8, 0, 0.2), 9, 'front', 0, C.white);
    const [ax, ay] = proj(0.7, 1.2, 0);
    p.art(
      [
        '..TTTTTTTTT..',
        '.TTTTTTTTTTT.',
        'TTTTTwwwTTTTT',
        'TTTTwwTwwTTTT',
        'TTTTwTTTwTTTT',
        'TTTTTTTTwTTTT',
        '.TTTTTTwTTTT.',
        '.TTTTTwTTTTT.',
        '..TTTTTTTTT..',
        '...TTTwTTT...',
        '....TTTTT....',
        '.....TTT.....',
        '......T......',
      ],
      { T: rgb(C.teal), w: rgb('#ffffff') },
      ax - 6,
      ay - 12,
    );
    tree(p, ...proj(1.5, 0, -0.6), 0.6);
  },
  // Fase 3: los finales. La campana de la bolsa y seis pedestales con "?".
  endings: (p) => {
    box(p, [-2.2, -0.2, -1], [2.2, 0, 1.2], { color: '#c7b8de', rim: false });
    [C.teal, C.red, C.amber, C.blue, C.metal, C.pink].forEach((col, k) => {
      const x = -1.9 + k * 0.75;
      const h = 0.4 + ((k * 37) % 5) * 0.12;
      box(p, [x, 0, -0.2], [x + 0.5, h, 0.3], { color: col });
      const [lx, ly] = proj(x + 0.25, h + 0.5, 0.05);
      label(p, '?', lx + 1, ly - 3, '#2e2a3a');
    });
    const [bx, by] = proj(0, 2.2, -0.4);
    p.art(['....bb....', '...bbbb...', '..bbbbbb..', '..bbbbbb..', '.bbbbbbbb.', 'bbbbbbbbbb', '....BB....'], { b: rgb('#f5c542'), B: rgb('#b8862e') }, bx - 5, by - 4);
    line(p, bx, by - 10, bx, by - 5, rgb(C.dark));
  },
};
