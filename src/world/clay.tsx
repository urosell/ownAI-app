// Material de los dioramas en clave pixel art: colores planos con sombreado por bandas.
// Todo procedural, sin texturas externas.
import { useMemo } from 'react';
import * as THREE from 'three';

// Pixel art: sombreado plano en pocas bandas (como una paleta corta), sin relieve ni deformaciones.
let ramp: THREE.DataTexture | null = null;

/** Rampa de luz de 3 escalones: sombra, medio tono y luz. Filtro "nearest" para que no haya degradados. */
function toonRamp(): THREE.DataTexture {
  if (ramp) return ramp;
  const steps = [90, 170, 255];
  const data = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => data.set([v, v, v, 255], i * 4));
  ramp = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.generateMipmaps = false;
  ramp.needsUpdate = true;
  return ramp;
}

const cache = new Map<string, THREE.MeshToonMaterial>();

/** Material compartido por color (y brillo opcional). */
export function clay(color: string, emissive?: string, emissiveIntensity = 0): THREE.MeshToonMaterial {
  const key = `${color}|${emissive ?? ''}|${emissiveIntensity}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({
      color,
      gradientMap: toonRamp(),
      emissive: emissive ?? '#000000',
      emissiveIntensity,
    });
    cache.set(key, m);
  }
  return m;
}

/** Textura de pixel art hecha a mano en un lienzo: tablas de madera o papel pintado de rayas. Sin suavizado. */
const patterns = new Map<string, THREE.CanvasTexture>();
function pattern(kind: 'planks' | 'stripes', base: string): THREE.CanvasTexture {
  const key = `${kind}|${base}`;
  let t = patterns.get(key);
  if (t) return t;
  const size = 32;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const col = new THREE.Color(base);
  const shade = (k: number) => `#${col.clone().offsetHSL(0, 0, k).getHexString()}`;
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  if (kind === 'planks') {
    // Filas de 8 px; cada tabla un pelín distinta, con junta oscura y algún nudo.
    for (let row = 0; row < 4; row++) {
      const off = (row * 13) % size;
      for (let k = 0; k < 2; k++) {
        const x = (off + k * 16) % size;
        g.fillStyle = shade(((row + k) % 3) * 0.02 - 0.02);
        g.fillRect(x, row * 8, 16, 7);
        if (x + 16 > size) g.fillRect(x - size, row * 8, 16, 7);
        g.fillStyle = shade(-0.12);
        g.fillRect(x, row * 8, 1, 7);
      }
      g.fillStyle = shade(-0.14);
      g.fillRect(0, row * 8 + 7, size, 1);
      g.fillStyle = shade(0.05);
      g.fillRect(0, row * 8, size, 1);
      g.fillStyle = shade(-0.08);
      g.fillRect((off + 6) % size, row * 8 + 3, 2, 1);
    }
  } else {
    for (let x = 0; x < size; x += 8) {
      g.fillStyle = shade(0.04);
      g.fillRect(x, 0, 3, size);
      g.fillStyle = shade(-0.04);
      g.fillRect(x + 6, 0, 1, size);
    }
  }
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  patterns.set(key, t);
  return t;
}

/** Suelo o pared con textura de pixel art. `repeat`: cuántas veces se repite el dibujo en cada eje. */
export function Surface({ size, position, color, kind, repeat }: { size: V3; position: V3; color: string; kind: 'planks' | 'stripes'; repeat: [number, number] }) {
  const mat = useMemo(() => {
    const tex = pattern(kind, color).clone();
    tex.repeat.set(...repeat);
    tex.needsUpdate = true;
    return new THREE.MeshToonMaterial({ map: tex, gradientMap: toonRamp() });
  }, [kind, color, repeat[0], repeat[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <mesh position={position} material={mat} receiveShadow castShadow>
      <boxGeometry args={size} />
    </mesh>
  );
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
  void radius; // en pixel art las cajas van con aristas vivas
  const col = vary && !emissive ? knead(color, position) : color;
  const mat = useMemo(() => clay(col, emissive, glow), [col, emissive, glow]);
  return (
    <mesh position={position} rotation={rotation} material={mat} castShadow receiveShadow>
      <boxGeometry args={size} />
    </mesh>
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
  const seg = r < 0.06 ? [10, 8] : r < 0.25 ? [14, 10] : [20, 14];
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
      <capsuleGeometry args={[r, length, 4, 14]} />
    </mesh>
  );
}

export function Disc({ r, h, position, rotation, color }: { r: number; h: number; position?: V3; rotation?: V3; color: string }) {
  const mat = useMemo(() => clay(knead(color, position)), [color, position]);
  return (
    <mesh position={position} rotation={rotation} material={mat} castShadow>
      <cylinderGeometry args={[r, r, h, 18]} />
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
