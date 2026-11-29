// Material de "plastilina": cerosa, con huellas de dedos, marcas de uña y formas ligeramente deformadas a mano.
// Todo procedural, sin texturas externas.
import { RoundedBox } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';

let bump: THREE.CanvasTexture | null = null;

/** Textura de relieve: presiones de dedo, huellas dactilares, marcas de uña y grano fino. Se repite sin costura. */
function clayBump(): THREE.CanvasTexture {
  if (bump) return bump;
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.fillStyle = '#808080';
  g.fillRect(0, 0, size, size);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Dibuja en las 9 copias para que los bordes casen al repetir.
  const wrap = (draw: (ox: number, oy: number) => void) => {
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) draw(dx, dy);
  };

  // 1. Presiones de dedo: óvalos hundidos con un reborde algo levantado.
  for (let i = 0; i < 70; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 14 + rnd() * 40;
    const sx = 0.6 + rnd() * 0.5;
    const rot = rnd() * Math.PI;
    const depth = 0.08 + rnd() * 0.12;
    wrap((ox, oy) => {
      g.save();
      g.translate(x + ox, y + oy);
      g.rotate(rot);
      g.scale(1, sx);
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
      grad.addColorStop(0, `rgba(0,0,0,${depth})`);
      grad.addColorStop(0.75, `rgba(0,0,0,${depth * 0.4})`);
      grad.addColorStop(0.9, `rgba(255,255,255,${depth * 0.5})`);
      grad.addColorStop(1, 'rgba(128,128,128,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.fill();
      g.restore();
    });
  }

  // 2. Huellas dactilares: espirales de crestas finas dentro de un óvalo.
  for (let i = 0; i < 14; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 16 + rnd() * 18;
    const rot = rnd() * Math.PI;
    const start = rnd() * Math.PI * 2;
    wrap((ox, oy) => {
      g.save();
      g.translate(x + ox, y + oy);
      g.rotate(rot);
      g.scale(1, 0.72);
      g.lineWidth = 1.1;
      for (let k = 3; k < r; k += 2.6) {
        const fade = 1 - k / r;
        g.strokeStyle = `rgba(0,0,0,${0.22 * fade + 0.04})`;
        g.beginPath();
        g.arc(0, k * 0.15, k, start + k * 0.05, start + k * 0.05 + Math.PI * (1.3 + fade * 0.6));
        g.stroke();
      }
      g.restore();
    });
  }

  // 3. Marcas de uña y palillo: arcos cortos hundidos con su reborde claro al lado.
  for (let i = 0; i < 55; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const len = 6 + rnd() * 16;
    const rot = rnd() * Math.PI * 2;
    const bend = 0.3 + rnd() * 0.6;
    wrap((ox, oy) => {
      g.save();
      g.translate(x + ox, y + oy);
      g.rotate(rot);
      g.lineCap = 'round';
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(0,0,0,0.28)';
      g.beginPath();
      g.arc(0, len, len, -Math.PI / 2 - bend / 2, -Math.PI / 2 + bend / 2);
      g.stroke();
      g.lineWidth = 1.2;
      g.strokeStyle = 'rgba(255,255,255,0.18)';
      g.beginPath();
      g.arc(0, len + 2, len, -Math.PI / 2 - bend / 2, -Math.PI / 2 + bend / 2);
      g.stroke();
      g.restore();
    });
  }

  // 4. Grano fino.
  for (let i = 0; i < 9000; i++) {
    const v = rnd() > 0.5 ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${0.04 + rnd() * 0.05})`;
    g.fillRect(rnd() * size, rnd() * size, 1 + rnd() * 1.5, 1 + rnd() * 1.5);
  }

  bump = new THREE.CanvasTexture(c);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = 4;
  return bump;
}

// Ruido 3D barato para deformar los vértices: nada queda perfectamente recto.
const NOISE_GLSL = /* glsl */ `
float clayHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float clayNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(clayHash(i), clayHash(i + vec3(1,0,0)), f.x), mix(clayHash(i + vec3(0,1,0)), clayHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(clayHash(i + vec3(0,0,1)), clayHash(i + vec3(1,0,1)), f.x), mix(clayHash(i + vec3(0,1,1)), clayHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
`;

function addWobble(m: THREE.Material) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${NOISE_GLSL}`).replace(
      '#include <begin_vertex>',
      /* glsl */ `#include <begin_vertex>
      {
        // La semilla es la posición del objeto: dos piezas iguales nunca se deforman igual.
        vec3 seed = modelMatrix[3].xyz * 1.7;
        // Las piezas pequeñas (ojos, botones) apenas se deforman; las grandes, como mucho ~2 cm.
        float amp = min(0.022, 0.14 * length(position));
        vec3 q = position * 2.6 + seed;
        vec3 d = vec3(clayNoise(q), clayNoise(q + 31.7), clayNoise(q + 63.1)) - 0.5;
        vec3 q2 = position * 8.0 + seed;
        vec3 d2 = vec3(clayNoise(q2), clayNoise(q2 + 11.3), clayNoise(q2 + 27.9)) - 0.5;
        transformed += (d * 2.0 + d2 * 0.6) * amp;
      }`,
    );
  };
  m.customProgramCacheKey = () => 'clay-wobble-v1';
}

const cache = new Map<string, THREE.MeshPhysicalMaterial>();

/** Material compartido por color (y brillo opcional). */
export function clay(color: string, emissive?: string, emissiveIntensity = 0): THREE.MeshPhysicalMaterial {
  const key = `${color}|${emissive ?? ''}|${emissiveIntensity}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.72,
      metalness: 0,
      bumpMap: clayBump(),
      bumpScale: 2.2,
      // Lustre de cera: un poco de terciopelo en los bordes y una capa brillante muy difusa.
      sheen: 0.35,
      sheenRoughness: 0.75,
      sheenColor: new THREE.Color('#ffffff'),
      clearcoat: 0.12,
      clearcoatRoughness: 0.55,
      emissive: emissive ?? '#000000',
      emissiveIntensity,
    });
    addWobble(m);
    cache.set(key, m);
  }
  return m;
}

type V3 = [number, number, number];

/** Variación de tono por pieza, como si cada una fuera de una masa amasada aparte. Determinista por posición. */
const jitterCache = new Map<string, string>();
function knead(color: string, position?: V3): string {
  if (!position) return color;
  const h = Math.abs(Math.sin(position[0] * 12.9898 + position[1] * 78.233 + position[2] * 37.719) * 43758.5453) % 1;
  const step = Math.floor(h * 5) - 2; // -2..2: pocas variantes para no multiplicar materiales
  if (step === 0) return color;
  const key = `${color}|${step}`;
  let out = jitterCache.get(key);
  if (!out) {
    const c = new THREE.Color(color);
    c.offsetHSL(step * 0.006, step * 0.015, step * 0.018);
    out = `#${c.getHexString()}`;
    jitterCache.set(key, out);
  }
  return out;
}

/** Caja redondeada de plastilina. */
export function Blob({
  size,
  position,
  rotation,
  color,
  radius,
  emissive,
  glow = 0,
  vary = true,
}: {
  size: V3;
  position?: V3;
  rotation?: V3;
  color: string;
  radius?: number;
  emissive?: string;
  glow?: number;
  vary?: boolean;
}) {
  const r = radius ?? Math.min(...size) * 0.3;
  const col = vary && !emissive ? knead(color, position) : color;
  const mat = useMemo(() => clay(col, emissive, glow), [col, emissive, glow]);
  return (
    <RoundedBox args={size} radius={r} smoothness={3} position={position} rotation={rotation} material={mat} castShadow receiveShadow />
  );
}

export function Ball({
  r,
  position,
  rotation,
  color,
  scale,
  shadow = true,
  vary = true,
}: {
  r: number;
  position?: V3;
  rotation?: V3;
  color: string;
  scale?: V3;
  shadow?: boolean;
  vary?: boolean;
}) {
  const col = vary ? knead(color, position) : color;
  const mat = useMemo(() => clay(col), [col]);
  const seg = r < 0.06 ? [10, 8] : r < 0.25 ? [16, 12] : [22, 16];
  return (
    <mesh position={position} rotation={rotation} scale={scale} material={mat} castShadow={shadow} receiveShadow>
      <sphereGeometry args={[r, seg[0], seg[1]]} />
    </mesh>
  );
}

export function Pill({
  r,
  length,
  position,
  rotation,
  color,
  shadow = true,
}: {
  r: number;
  length: number;
  position?: V3;
  rotation?: V3;
  color: string;
  shadow?: boolean;
}) {
  const mat = useMemo(() => clay(knead(color, position)), [color, position]);
  return (
    <mesh position={position} rotation={rotation} material={mat} castShadow={shadow} receiveShadow>
      <capsuleGeometry args={[r, length, 6, 16]} />
    </mesh>
  );
}

export function Disc({ r, h, position, rotation, color }: { r: number; h: number; position?: V3; rotation?: V3; color: string }) {
  const mat = useMemo(() => clay(knead(color, position)), [color, position]);
  return (
    <mesh position={position} rotation={rotation} material={mat} castShadow>
      <cylinderGeometry args={[r, r, h, 20]} />
    </mesh>
  );
}

/** Arco de churro de plastilina (sonrisas, asas, cejas curvas). */
export function Arc({
  r,
  tube,
  arc = Math.PI,
  position,
  rotation,
  color,
}: {
  r: number;
  tube: number;
  arc?: number;
  position?: V3;
  rotation?: V3;
  color: string;
}) {
  const mat = useMemo(() => clay(color), [color]);
  return (
    <mesh position={position} rotation={rotation} material={mat}>
      <torusGeometry args={[r, tube, 6, 14, arc]} />
    </mesh>
  );
}
