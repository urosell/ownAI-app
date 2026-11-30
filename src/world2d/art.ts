// Arte del motor 2D: paleta y personajes dibujados a mano, píxel a píxel (cada carácter es un píxel).
import { Px, rgb, tone, type Col } from './raster';

export const C = {
  floor: '#9c6a42',
  wallBack: '#8fa86a',
  wallLeft: '#768f55',
  wood: '#e0a96a',
  woodDark: '#7a4a2c',
  metal: '#8d8aa0',
  white: '#f2ede4',
  cardboard: '#c9a06a',
  amber: '#f5a623',
  teal: '#5fd3bc',
  pink: '#ff6fa8',
  red: '#e2574c',
  violet: '#b98cf0',
  blue: '#7fa8f0',
  green: '#9fd36a',
  dark: '#3a3046',
  bg: '#22304a',
  skin: ['#f1c7a5', '#d9a07a', '#a86b48', '#7a4a32', '#f4d4bc'],
  shirt: ['#5fd3bc', '#ff6fa8', '#f5a623', '#7fa8f0', '#b98cf0', '#9fd36a'],
  hair: ['#3a2a3a', '#7a4a2a', '#d9b25f', '#a33b2a', '#5a5060'],
};

// Sentada, mirando al espectador. 12 × 20.
const FRONT = [
  '...HHHHHH...',
  '..HHHHHHHH..',
  '.HHHHHHHHHH.',
  '.HHhHHHHhHH.',
  '.HSSSSSSSSH.',
  '.HSSSSSSSSH.',
  '.SSESSSSESS.',
  '.SSESSSSESS.',
  '.SCSSSSSSCS.',
  '..SSSMMSSS..',
  '...ssssss...',
  '....ssss....',
  '..TTTTTTTT..',
  '.TTTTTTTTTT.',
  '.TTTTtTTTTT.',
  '.TTTTtTTTTT.',
  '.ttTTtTTTtt.',
  '.PPPPPPPPPP.',
  '.PPPPPPPPPP.',
  '.pp......pp.',
];

// Sentada, de espaldas. 12 × 19.
const BACK = [
  '...HHHHHH...',
  '..HHHHHHHH..',
  '.HHHHHHHHHH.',
  '.HHHHHHHHHH.',
  '.HHHHHHHHHH.',
  '.HHHHHHHHHH.',
  '.SHHHHHHHHS.',
  '.HHHHHHHHHH.',
  '..hHHHHHHh..',
  '...hhhhhh...',
  '....ssss....',
  '....ssss....',
  '..TTTTTTTT..',
  '.TTTTTTTTTT.',
  'TTTTTTTTTTTT',
  'TTTTTTTTTTTT',
  'tTTTTTTTTTTt',
  '.TTTTTTTTTT.',
  '.tttttttttt.',
];

/**
 * Persona sentada. `(ax, ay)`: píxel del asiento (abajo, centro). `frame` alterna las manos al teclear.
 * Cinco peinados: corto, moño, melena, barba y rizos.
 */
export function person(p: Px, ax: number, ay: number, i: number, facing: 'front' | 'back', frame: number, shirtOverride?: string) {
  const skin = C.skin[i % C.skin.length];
  const shirt = shirtOverride ?? C.shirt[i % C.shirt.length];
  const hair = C.hair[(i * 3) % C.hair.length];
  const pal: Record<string, Col> = {
    H: rgb(hair),
    h: rgb(tone(hair, -0.3)),
    S: rgb(skin),
    s: rgb(tone(skin, -0.2)),
    E: rgb('#2a1a1e'),
    C: rgb('#f08a8a'),
    M: rgb('#9a3a3a'),
    T: rgb(shirt),
    t: rgb(tone(shirt, -0.25)),
    P: rgb('#4a3d5c'),
    p: rgb('#2f2740'),
  };
  const rows = facing === 'front' ? FRONT : BACK;
  const x = ax - 6;
  const y = ay - rows.length;
  const style = i % 5;
  // Moño: dos filas por encima.
  if (style === 1) {
    p.art(['....HHHH....', '.....HH.....'].reverse(), pal, x, y - 2);
  }
  // Rizos: bolitas por encima y a los lados.
  if (style === 4) {
    p.art(['..H.HH.HH...', '.HHHHHHHHHH.'], pal, x, y - 1);
  }
  p.art(rows, pal, x, y);
  const H = pal.H;
  if (style === 2) {
    // Melena: cae por los lados de la cara.
    for (let r = 3; r <= 11; r++) {
      p.set(x, y + r, H);
      p.set(x + 11, y + r, H);
      if (r <= 9) {
        p.set(x + 1, y + r, H);
        p.set(x + 10, y + r, H);
      }
    }
    if (facing === 'back') for (let r = 9; r <= 12; r++) for (let c = 2; c <= 9; c++) p.set(x + c, y + r, H);
  }
  if (style === 3 && facing === 'front') {
    // Barba.
    p.art(['.....MM.....', '..hhhhhhhh..', '...hhhhhh...'], pal, x, y + 8);
    p.set(x + 2, y + 8, pal.h);
    p.set(x + 9, y + 8, pal.h);
  }
  // Manos tecleando (de frente) o codos moviéndose (de espaldas).
  if (facing === 'front') {
    const up = frame % 2;
    p.rect(x + 2, y + 15 + up, 2, 1, pal.S);
    p.rect(x + 8, y + 16 - up, 2, 1, pal.S);
  } else if (frame % 2) {
    p.set(x, y + 14, 0);
    p.set(x + 11, y + 15, 0);
    p.set(x, y + 16, pal.T);
  }
}

/** Nube de GPUs alquiladas, con los cubitos morados colgando. */
export function cloud(p: Px, ax: number, ay: number, n: number) {
  const pal = { W: rgb(C.white), w: rgb(tone(C.white, -0.15)), V: rgb(C.violet), v: rgb(tone(C.violet, -0.25)) };
  p.art(
    [
      '......WWWW..........',
      '....WWWWWWWW..WWW...',
      '..WWWWWWWWWWWWWWWWW.',
      '.WWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWW',
      '.wwwwwwwwwwwwwwwwww.',
      '...wwwwwwwwwwwwww...',
    ],
    pal,
    ax - 10,
    ay - 7,
  );
  for (let k = 0; k < Math.min(n, 8); k++) {
    const cx = ax - 9 + k * 2.5;
    p.rect(Math.round(cx), ay + 2 + (k % 2), 2, 2, pal.V);
    p.set(Math.round(cx) + 1, ay + 3 + (k % 2), pal.v);
  }
}

/** Lámpara colgante con su cable. */
export function lamp(p: Px, ax: number, ay: number, cordTop: number) {
  const pal = { A: rgb(C.amber), a: rgb(tone(C.amber, -0.25)), Y: rgb('#fff3c4'), c: rgb('#3a2a2a') };
  for (let y = cordTop; y < ay - 5; y++) p.set(ax, y, pal.c);
  p.art(['...A...', '..AAA..', '.AAAAA.', 'AAAAAAA', 'aaaaaaa', '..YYY..'], pal, ax - 3, ay - 5);
}

/** Árbol: copa de bolas con luz arriba a la izquierda y trama en la sombra, tronco y raíces. `k`: tamaño. */
export function tree(p: Px, ax: number, ay: number, k = 1) {
  const leaf = ['#4f8a49', '#5f9e58', '#74b86a', '#9fd36a'];
  const trunk = rgb('#8a5a36');
  const trunkD = rgb('#6a4026');
  const th = Math.round(10 * k);
  for (let y = 0; y < th; y++) {
    p.rect(ax - 2, ay - y, 4, 1, trunk);
    p.set(ax + 1, ay - y, trunkD);
  }
  p.set(ax - 3, ay, trunk);
  p.set(ax + 2, ay, trunkD);
  const blobs: [number, number, number][] = [
    [0, -th - 9 * k, 10 * k],
    [-7 * k, -th - 4 * k, 7 * k],
    [7 * k, -th - 5 * k, 7.5 * k],
    [1 * k, -th - 1 * k, 7 * k],
  ];
  const cx0 = ax;
  const cy0 = ay;
  for (let y = -Math.ceil(40 * k); y <= 0; y++)
    for (let x = -Math.ceil(18 * k); x <= Math.ceil(18 * k); x++) {
      let best = -1;
      for (const [bx, by, r] of blobs) {
        const d = Math.hypot(x - bx, y - by) / r;
        if (d <= 1) {
          // Luz desde arriba a la izquierda, por bola.
          const l = (-(x - bx) - (y - by)) / r;
          best = Math.max(best, l > 0.55 ? 3 : l > 0.05 ? 2 : l > -0.5 ? 1 : 0);
        }
      }
      if (best < 0) continue;
      // Trama entre escalones para que no queden bandas planas.
      if (best === 1 && (x + y) % 3 === 0) best = 0;
      if (best === 3 && (x * 7 + y * 3) % 5 !== 0) best = 2;
      p.set(cx0 + x, cy0 + y, rgb(leaf[best]));
    }
}
