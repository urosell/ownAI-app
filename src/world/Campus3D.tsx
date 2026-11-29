// Fase 2 · Scale-up: un campus de plastilina con dos edificios sin tejado (para ver dentro).
// A la izquierda las oficinas (investigación, anotación, marketing, RRHH, junta y negocio);
// a la derecha el centro de datos, que empieza casi vacío y se llena de racks al comprar GPUs.
// Lee el estado del juego; nunca lo cambia.
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { arr, totalTokens } from '../engine/formulas';
import { fmt } from '../engine/format';
import { B } from '../engine/balance';
import type { GameState } from '../engine/state';
import { Ball, Blob, Disc, Pill, clay } from './clay';
import { C, Cloud, Person, Station, Table, useGlanceOn, type SceneConfig, type V3 } from './common';
import { ProductSign } from './ProductSign';

// ── Plano ────────────────────────────────────────────────
// Oficinas: x ∈ [-15, -1], z ∈ [-6, 6], 3 columnas × 2 filas de salas.
// Centro de datos: x ∈ [1.5, 15], z ∈ [-6, 6].
const OFF = { x0: -15, x1: -1, z0: -6, z1: 6 };
const DC = { x0: 1.5, x1: 15, z0: -6, z1: 6 };
const COL_W = (OFF.x1 - OFF.x0) / 3;
const colX = (c: number) => OFF.x0 + COL_W * (c + 0.5);
const rowZ = (r: number) => (r === 0 ? -3 : 3);
const WALL_H = 3.0;
const LOW_H = 0.55;

const ROOMS = {
  research: { c: 0, r: 0, label: 'Investigación', floor: '#b8c9e8' },
  data: { c: 1, r: 0, label: 'Anotación y datos', floor: '#d9cbb0' },
  hype: { c: 2, r: 0, label: 'Marketing', floor: '#f3b6cf' },
  talent: { c: 0, r: 1, label: 'RRHH', floor: '#c9e3b8' },
  board: { c: 1, r: 1, label: 'Sala de juntas', floor: '#c7b8de' },
  api: { c: 2, r: 1, label: 'Negocio', floor: '#f6d9a0' },
} as const;
type RoomId = keyof typeof ROOMS;

const roomCenter = (id: RoomId): V3 => [colX(ROOMS[id].c), 0, rowZ(ROOMS[id].r)];

export const CAMPUS: SceneConfig = {
  focus: {
    research: [colX(0), 0.8, -3],
    data: [colX(1), 0.8, -3],
    hype: [colX(2), 0.8, -3],
    talent: [colX(0), 0.8, 3],
    board: [colX(1), 0.8, 3],
    api: [colX(2), 0.8, 3],
    models: [3.9, 0.9, 3.9],
    compute: [9.5, 1.0, -1.5],
    door: [0, 1.9, 9.2],
    chat: [-11.5, 1.7, 9.6],
    cloud: [11, 1.1, 9.6],
    analytics: [-5.6, 1.3, 9.8],
  },
  focusOffsetFor: { door: [2.6, 1.6, 7.2], compute: [2.0, 17, 16], chat: [2.2, 1.4, 6.4], cloud: [2.4, 3.2, 7.2], analytics: [1.6, 2.6, 6.8] },
  focusOffset: [2.8, 7.4, 7.6],
  homeTarget: [0, 0, 1.5],
  homeDir: [0.18, 0.95, 1],
  homeMinDist: 22,
  halfWidth: 17,
  bounds: { x: [-16, 16], z: [-6, 10] },
  panSpeed: 9,
  orbit: { minAzimuth: -0.75, maxAzimuth: 0.75, minPolar: 0.3, maxPolar: 1.2, minDistance: 6 },
  drawerShift: 2.6,
  shadowExtent: 20,
  fog: [70, 150],
};

export function useCampusGlance(s: GameState): string | null {
  return useGlanceOn({
    compute: s.gpus.datacenter + s.gpus.rented,
    research: s.researchers + s.seniorResearchers,
    api: s.contracts.filter((c) => c.accepted).length,
    chat: s.chat.launched ? 1 : 0,
    cloud: s.partners.length,
    analytics: s.analyticsTeam ? 1 : 0,
  });
}

// ── Texturas de texto (pintadas en canvas, sin fuentes externas) ──

function textTexture(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w = 512, h = 128): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Rótulo pintado en el suelo de cada sala. */
function FloorLabel({ text, position, width = 3.6 }: { text: string; position: V3; width?: number }) {
  const tex = useMemo(
    () =>
      textTexture((g, w, h) => {
        g.font = `800 64px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = 'rgba(46,42,58,0.55)';
        g.fillText(text.toUpperCase(), w / 2, h / 2);
      }),
    [text],
  );
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[width, width / 4]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </mesh>
  );
}

/** Letrero de fachada (texto sobre fondo). */
function Sign({ text, position, size, bg, ink, glow = 0, rotation }: { text: string; position: V3; size: [number, number]; bg: string; ink: string; glow?: number; rotation?: V3 }) {
  const tex = useMemo(
    () =>
      textTexture(
        (g, w, h) => {
          g.fillStyle = bg;
          g.fillRect(0, 0, w, h);
          let px = Math.floor(h * 0.62);
          g.font = `900 ${px}px ${FONT}`;
          while (g.measureText(text).width > w * 0.9 && px > 10) g.font = `900 ${(px -= 4)}px ${FONT}`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillStyle = ink;
          if (glow) {
            g.shadowColor = ink;
            g.shadowBlur = 18;
          }
          g.fillText(text, w / 2, h / 2 + 4);
        },
        1024,
        Math.round((1024 * size[1]) / size[0]),
      ),
    [text, bg, ink, glow, size],
  );
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: glow ? '#ffffff' : '#000000', emissiveMap: glow ? tex : null, emissiveIntensity: glow }),
    [tex, glow],
  );
  return (
    <mesh position={position} rotation={rotation} material={mat}>
      <planeGeometry args={size} />
    </mesh>
  );
}

// ── Piezas del campus ────────────────────────────────────

function Tree({ position, s = 1 }: { position: V3; s?: number }) {
  return (
    <group position={position} scale={s}>
      <Pill r={0.16} length={1.0} position={[0, 0.65, 0]} color="#8a5a36" />
      <Ball r={0.85} position={[0, 1.85, 0]} color="#5f9e58" />
      <Ball r={0.6} position={[0.5, 1.55, 0.25]} color="#6cae62" />
      <Ball r={0.55} position={[-0.45, 1.6, -0.2]} color="#57924f" />
    </group>
  );
}

function Plant({ position }: { position: V3 }) {
  return (
    <group position={position}>
      <Disc r={0.2} h={0.35} position={[0, 0.18, 0]} color="#c46a4a" />
      <Ball r={0.28} position={[0, 0.55, 0]} color="#6cae62" />
      <Ball r={0.18} position={[0.15, 0.75, 0.05]} color="#5f9e58" />
    </group>
  );
}

/** Escritorio con monitor y silla; alguien sentado si `who` no es null. */
function Desk({ position, rotY = 0, who, shirt, typing = true, screen = '#7fa8f0' }: { position: V3; rotY?: number; who: number | null; shirt?: string; typing?: boolean; screen?: string }) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <Table position={[0, 0, 0]} w={1.15} d={0.7} h={0.78} color={C.white} legs={C.metal} />
      <Blob size={[0.55, 0.36, 0.05]} position={[0, 1.1, -0.15]} color={C.dark} radius={0.02} />
      <Blob size={[0.48, 0.29, 0.02]} position={[0, 1.1, -0.12]} color={screen} emissive={screen} glow={0.5} radius={0.01} vary={false} />
      <Blob size={[0.42, 0.04, 0.16]} position={[0, 0.86, 0.12]} color="#4a4560" radius={0.015} />
      <Blob size={[0.5, 0.08, 0.5]} position={[0, 0.45, 0.62]} color={C.dark} radius={0.03} />
      {who !== null && <Person i={who} position={[0, 0, 0.55]} rotY={Math.PI} seated typing={typing} shirt={shirt} />}
    </group>
  );
}

/** Rack de servidores: cae del cielo al instalarse; LEDs parpadean si se está entrenando. */
function Rack({ position, busy, idx }: { position: V3; busy: boolean; idx: number }) {
  const g = useRef<THREE.Group>(null);
  const born = useRef<number | null>(null);
  const leds = useRef<THREE.Mesh[]>([]);
  const ledMat = useMemo(() => new THREE.MeshStandardMaterial({ color: busy ? C.teal : C.amber, emissive: busy ? C.teal : C.amber, emissiveIntensity: 1.6 }), [busy]);
  const offMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3b3748' }), []);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = clock.elapsedTime;
    if (born.current === null) born.current = t;
    const a = Math.min(1, (t - born.current) / 0.8);
    g.current.position.y = position[1] + (a < 1 ? (1 - a) ** 2 * 6 : 0);
    const sq = a < 1 && a > 0.85 ? 0.9 : 1;
    g.current.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    leds.current.forEach((m, k) => {
      if (m) m.material = busy && Math.sin(t * (7 + k) + idx * 1.3 + k) < -0.2 ? offMat : ledMat;
    });
  });
  return (
    <group ref={g} position={position}>
      <Blob size={[0.85, 2.0, 0.9]} position={[0, 1.0, 0]} color="#34303f" radius={0.08} />
      {/* Bandejas de servidores */}
      {[0.35, 0.75, 1.15, 1.55].map((y) => (
        <Blob key={y} size={[0.7, 0.28, 0.04]} position={[0, y, 0.45]} color="#4a4560" radius={0.03} vary={false} />
      ))}
      {[0.35, 0.75, 1.15, 1.55].map((y, k) => (
        <mesh
          key={k}
          ref={(m) => {
            if (m) leds.current[k] = m;
          }}
          position={[0.25, y, 0.48]}
          material={ledMat}
        >
          <sphereGeometry args={[0.035, 8, 6]} />
        </mesh>
      ))}
    </group>
  );
}

/** Ventilador de refrigeración exterior con aspas que giran (más rápido entrenando). */
function Cooler({ position, busy }: { position: V3; busy: boolean }) {
  const fan = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (fan.current) fan.current.rotation.y += dt * (busy ? 9 : 2.5);
  });
  return (
    <group position={position}>
      <Blob size={[1.4, 0.9, 1.4]} position={[0, 0.45, 0]} color="#b7b1c4" radius={0.12} />
      <Disc r={0.55} h={0.06} position={[0, 0.92, 0]} color="#4a4560" />
      <group ref={fan} position={[0, 0.98, 0]}>
        {[0, 1, 2].map((k) => (
          <Blob key={k} size={[0.95, 0.04, 0.16]} rotation={[0, (k * Math.PI) / 3, 0.15]} color={C.metal} radius={0.02} vary={false} />
        ))}
        <Ball r={0.09} color={C.dark} vary={false} />
      </group>
    </group>
  );
}

/** Pantalla grande sobre un pie que llega al suelo. */
function Screen({ position, rotY = 0, w = 1.8, h = 1.0, tex }: { position: V3; rotY?: number; w?: number; h?: number; tex: THREE.Texture }) {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.6 }), [tex]);
  const pole = Math.max(0.1, position[1] - h / 2);
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <Blob size={[0.12, pole, 0.12]} position={[0, -h / 2 - pole / 2, -0.08]} color={C.dark} radius={0.04} />
      <Blob size={[0.6, 0.06, 0.4]} position={[0, -position[1] + 0.03, -0.08]} color={C.dark} radius={0.02} />
      <Blob size={[w + 0.12, h + 0.12, 0.08]} position={[0, 0, -0.05]} color={C.dark} radius={0.04} />
      <mesh position={[0, 0, 0]} material={mat}>
        <planeGeometry args={[w, h]} />
      </mesh>
    </group>
  );
}

// ── Edificios ────────────────────────────────────────────

/** Muro bajo a lo largo de X o Z (de `a` a `b`), con color y altura. */
function Wall({ axis, at, a, b, h, color, thick = 0.22 }: { axis: 'x' | 'z'; at: number; a: number; b: number; h: number; color: string; thick?: number }) {
  const len = b - a;
  const mid = (a + b) / 2;
  return axis === 'x' ? (
    <Blob size={[len, h, thick]} position={[mid, h / 2 + 0.2, at]} color={color} radius={0.08} />
  ) : (
    <Blob size={[thick, h, len]} position={[at, h / 2 + 0.2, mid]} color={color} radius={0.08} />
  );
}

function OfficeShell() {
  const wall = '#e9dccb';
  const outer = '#c98f6a';
  return (
    <group>
      <Blob size={[OFF.x1 - OFF.x0 + 0.4, 0.25, OFF.z1 - OFF.z0 + 0.4]} position={[(OFF.x0 + OFF.x1) / 2, 0.08, 0]} color="#d8d0c4" radius={0.1} />
      {/* Fachada trasera e izquierda, altas */}
      <Wall axis="x" at={OFF.z0 - 0.1} a={OFF.x0 - 0.2} b={OFF.x1 + 0.2} h={WALL_H} color={outer} thick={0.3} />
      <Wall axis="z" at={OFF.x0 - 0.1} a={OFF.z0 - 0.2} b={OFF.z1 + 0.2} h={WALL_H} color={outer} thick={0.3} />
      {/* Ventanas de la fachada trasera */}
      {[0, 1, 2].map((c) => (
        <Blob key={c} size={[2.4, 1.0, 0.06]} position={[colX(c), 2.15, OFF.z0 + 0.08]} color="#a9d3f0" emissive="#a9d3f0" glow={0.25} radius={0.04} vary={false} />
      ))}
      {/* Fachada delantera y derecha, bajas, con hueco de entrada */}
      <Wall axis="x" at={OFF.z1 + 0.1} a={OFF.x0 - 0.2} b={colX(1) - 0.8} h={LOW_H + 0.2} color={outer} thick={0.3} />
      <Wall axis="x" at={OFF.z1 + 0.1} a={colX(1) + 0.8} b={OFF.x1 + 0.2} h={LOW_H + 0.2} color={outer} thick={0.3} />
      <Wall axis="z" at={OFF.x1 + 0.1} a={OFF.z0 - 0.2} b={OFF.z1 + 0.2} h={LOW_H + 0.2} color={outer} thick={0.3} />
      {/* Tabiques bajos entre salas */}
      <Wall axis="z" at={OFF.x0 + COL_W} a={OFF.z0} b={OFF.z1} h={LOW_H} color={wall} />
      <Wall axis="z" at={OFF.x0 + 2 * COL_W} a={OFF.z0} b={OFF.z1} h={LOW_H} color={wall} />
      <Wall axis="x" at={0} a={OFF.x0} b={OFF.x1} h={LOW_H} color={wall} />
      {/* Moquetas y rótulos de cada sala */}
      {(Object.keys(ROOMS) as RoomId[]).map((id) => {
        const [x, , z] = roomCenter(id);
        return (
          <group key={id}>
            <Blob size={[COL_W - 0.5, 0.05, 5.5]} position={[x, 0.22, z]} color={ROOMS[id].floor} radius={0.02} />
            <FloorLabel text={ROOMS[id].label} position={[x, 0.26, z + 2.35]} />
          </group>
        );
      })}
      {/* Logo en lo alto de la fachada */}
      <Blob size={[4.6, 1.1, 0.3]} position={[colX(1), WALL_H + 0.85, OFF.z0 - 0.1]} color={C.dark} radius={0.1} />
      <Sign text="OwnAI" position={[colX(1), WALL_H + 0.85, OFF.z0 + 0.06]} size={[4.3, 0.9]} bg="#2e2a3a" ink="#f5a623" glow={0.8} />
    </group>
  );
}

function DatacenterShell() {
  const outer = '#8d8aa0';
  return (
    <group>
      <Blob size={[DC.x1 - DC.x0 + 0.4, 0.25, DC.z1 - DC.z0 + 0.4]} position={[(DC.x0 + DC.x1) / 2, 0.08, 0]} color="#5a5668" radius={0.1} />
      <Wall axis="x" at={DC.z0 - 0.1} a={DC.x0 - 0.2} b={DC.x1 + 0.2} h={WALL_H + 0.6} color={outer} thick={0.3} />
      <Wall axis="z" at={DC.x1 + 0.1} a={DC.z0 - 0.2} b={DC.z1 + 0.2} h={LOW_H + 0.2} color={outer} thick={0.3} />
      <Wall axis="z" at={DC.x0 - 0.1} a={DC.z0 - 0.2} b={DC.z1 + 0.2} h={LOW_H + 0.2} color={outer} thick={0.3} />
      <Wall axis="x" at={DC.z1 + 0.1} a={DC.x0 - 0.2} b={DC.x1 + 0.2} h={LOW_H + 0.2} color={outer} thick={0.3} />
      {/* Rejillas de ventilación en la fachada trasera */}
      {Array.from({ length: 6 }, (_, k) => (
        <group key={k} position={[DC.x0 + 1.6 + k * 2.2, 2.3, DC.z0 + 0.07]}>
          {[0, 1, 2, 3].map((j) => (
            <Blob key={j} size={[1.3, 0.08, 0.06]} position={[0, j * 0.18 - 0.27, 0]} color="#5a5668" radius={0.03} vary={false} />
          ))}
        </group>
      ))}
      {/* Pasillo frío marcado en el suelo */}
      <Blob size={[DC.x1 - DC.x0 - 1, 0.03, 0.5]} position={[(DC.x0 + DC.x1) / 2 + 0.5, 0.22, 1.6]} color="#3f6a8a" radius={0.01} vary={false} />
      {/* Sala de control acristalada */}
      <Wall axis="x" at={2.2} a={DC.x0} b={6.3} h={LOW_H} color="#b7b1c4" />
      <Wall axis="z" at={6.3} a={2.2} b={DC.z1} h={LOW_H} color="#b7b1c4" />
      <mesh position={[3.9, 1.4, 2.2]}>
        <boxGeometry args={[4.8, 1.8, 0.04]} />
        <meshStandardMaterial color="#bfe3f5" transparent opacity={0.18} roughness={0.1} />
      </mesh>
      <mesh position={[6.3, 1.4, 4.1]}>
        <boxGeometry args={[0.04, 1.8, 3.8]} />
        <meshStandardMaterial color="#bfe3f5" transparent opacity={0.18} roughness={0.1} />
      </mesh>
      <Blob size={[4.3, 0.05, 3.3]} position={[3.9, 0.22, 4.1]} color="#9aa8c8" radius={0.02} />
      <FloorLabel text="Sala de control" position={[3.9, 0.26, 5.55]} width={3.4} />
      <Blob size={[5.6, 1.1, 0.3]} position={[(DC.x0 + DC.x1) / 2, WALL_H + 1.45, DC.z0 - 0.1]} color={C.dark} radius={0.1} />
      <Sign text="CENTRO DE DATOS" position={[(DC.x0 + DC.x1) / 2, WALL_H + 1.45, DC.z0 + 0.06]} size={[5.3, 0.9]} bg="#2e2a3a" ink="#5fd3bc" glow={0.7} />
    </group>
  );
}

// ── Salas ────────────────────────────────────────────────

function ResearchRoom({ s }: { s: GameState }) {
  const [x, , z] = roomCenter('research');
  const juniors = Math.min(6, s.researchers);
  const seniors = Math.min(6 - juniors, s.seniorResearchers);
  const n = juniors + seniors;
  const notes = Math.min(14, Math.ceil(Math.log2(s.ideas + 1)));
  const spots: V3[] = [
    [-1.4, 0, -0.9],
    [0, 0, -0.9],
    [1.4, 0, -0.9],
    [-1.4, 0, 1.0],
    [0, 0, 1.0],
    [1.4, 0, 1.0],
  ];
  return (
    <group position={[x, 0.24, z]}>
      {/* Pizarras con fórmulas y pósits (las ideas) */}
      {[-0.95, 0.95].map((wx, k) => (
        <group key={wx} position={[wx, 0, -2.6]}>
          <Blob size={[1.7, 1.05, 0.08]} position={[0, 1.75, 0]} color={C.white} radius={0.04} />
          <Blob size={[1.75, 0.06, 0.15]} position={[0, 1.2, 0.04]} color={C.metal} radius={0.02} />
          {[0, 1, 2].map((l) => (
            <Pill key={l} r={0.012} length={0.6 + ((l + k) % 2) * 0.4} position={[-0.2 + (l % 2) * 0.1, 2.05 - l * 0.22, 0.05]} rotation={[0, 0, Math.PI / 2]} color={[C.dark, '#3f6a8a', C.red][l]} shadow={false} />
          ))}
        </group>
      ))}
      {Array.from({ length: notes }, (_, k) => (
        <Blob key={k} size={[0.16, 0.16, 0.02]} position={[-1.65 + (k % 7) * 0.55, 2.2 - Math.floor(k / 7) * 0.3, -2.53]} rotation={[0, 0, (k % 3) * 0.12 - 0.12]} color={[C.amber, C.pink, C.teal][k % 3]} radius={0.01} vary={false} />
      ))}
      {spots.map((p, k) => (
        <Desk key={k} position={p} who={k < n ? 20 + k : null} shirt={k >= juniors && k < n ? C.white : undefined} screen="#9fd36a" />
      ))}
      <Plant position={[1.9, 0, -2.4]} />
    </group>
  );
}

function DataRoom({ s }: { s: GameState }) {
  const [x, , z] = roomCenter('data');
  const n = Math.min(8, s.annotators);
  const boxes = Math.min(10, Math.max(1, Math.ceil(Math.log10(totalTokens(s) + 1) - 6)));
  return (
    <group position={[x, 0.24, z]}>
      {/* Estantería con cajas de datos */}
      <Blob size={[3.6, 0.08, 0.6]} position={[0, 0.6, -2.55]} color={C.woodDark} radius={0.02} />
      <Blob size={[3.6, 0.08, 0.6]} position={[0, 1.3, -2.55]} color={C.woodDark} radius={0.02} />
      {[-1.75, 1.75].map((px) => (
        <Blob key={px} size={[0.08, 1.5, 0.6]} position={[px, 0.75, -2.55]} color={C.woodDark} radius={0.02} />
      ))}
      {Array.from({ length: boxes }, (_, k) => (
        <Blob key={k} size={[0.6, 0.45, 0.45]} position={[-1.35 + (k % 5) * 0.68, k < 5 ? 0.88 : 1.58, -2.55]} rotation={[0, (k % 3) * 0.08 - 0.08, 0]} color={C.cardboard} radius={0.04} />
      ))}
      {/* Puestos de anotación */}
      {Array.from({ length: 8 }, (_, k) => {
        const px = -1.6 + (k % 4) * 1.07;
        const pz = k < 4 ? -0.7 : 1.2;
        return (
          <group key={k} position={[px, 0, pz]}>
            <Blob size={[0.9, 0.06, 0.55]} position={[0, 0.74, 0]} color={C.white} radius={0.02} />
            <Blob size={[0.08, 0.74, 0.08]} position={[0, 0.37, 0]} color={C.metal} radius={0.03} />
            <Blob size={[0.42, 0.28, 0.04]} position={[0, 1.0, -0.12]} rotation={[-0.15, 0, 0]} color="#4a4560" radius={0.02} />
            {k < n && <Person i={30 + k} position={[0, 0, 0.5]} rotY={Math.PI} seated typing />}
          </group>
        );
      })}
    </group>
  );
}

function MarketingRoom({ s }: { s: GameState }) {
  const [x, , z] = roomCenter('hype');
  const hot = s.hype > 60;
  const n = Math.min(4, 1 + Math.floor(s.hype / 25));
  const fill = Math.max(0.05, s.hype / 100);
  const poufs: V3[] = [
    [-1.3, 0, 0.2],
    [0.1, 0, 1.0],
    [1.4, 0, 0.1],
    [-0.4, 0, 1.9],
  ];
  return (
    <group position={[x, 0.24, z]}>
      {/* Neón: más intenso con hype alto */}
      <Blob size={[3.4, 0.75, 0.1]} position={[0, 2.15, -2.62]} color={C.dark} radius={0.05} />
      <Sign text="MOVE FAST, RAISE ROUNDS" position={[0, 2.15, -2.56]} size={[3.2, 0.6]} bg="#2e2a3a" ink="#ff6fa8" glow={hot ? 1.6 : 0.8} />
      {/* Termómetro de hype */}
      <group position={[1.95, 0, -2.5]}>
        <Pill r={0.11} length={1.3} position={[0, 1.15, 0]} color={C.white} />
        <Pill r={0.07} length={1.25 * fill} position={[0, 0.55 + (1.25 * fill) / 2, 0.06]} color={C.red} />
        <Ball r={0.16} position={[0, 0.45, 0.02]} color={C.red} />
      </group>
      {/* Pósters de campañas */}
      {[C.teal, C.amber, C.violet].map((col, k) => (
        <Blob key={k} size={[0.55, 0.75, 0.04]} position={[-1.8 + k * 0.7, 1.1, -2.6]} rotation={[0, 0, (k - 1) * 0.06]} color={col} radius={0.02} />
      ))}
      {/* Pufs con gente y portátiles */}
      {poufs.map((p, k) => (
        <group key={k} position={p}>
          <Ball r={0.4} position={[0, 0.25, 0]} scale={[1, 0.6, 1]} color={[C.pink, C.amber, C.teal, C.violet][k]} />
          {k < n && (
            <>
              <Person i={40 + k} position={[0, -0.08, 0]} rotY={Math.PI * 0.85 + k} seated typing={hot} />
            </>
          )}
        </group>
      ))}
      {/* Megáfono sobre una mesita */}
      <Disc r={0.3} h={0.06} position={[1.5, 0.55, 1.8]} color={C.white} />
      <Pill r={0.04} length={0.45} position={[1.5, 0.28, 1.8]} color={C.metal} />
      <mesh position={[1.5, 0.72, 1.8]} rotation={[0, 0.6, Math.PI / 2]} material={clay(C.amber)} castShadow>
        <cylinderGeometry args={[0.06, 0.17, 0.35, 16, 1, true]} />
      </mesh>
    </group>
  );
}

function TalentRoom({ s }: { s: GameState }) {
  const [x, , z] = roomCenter('talent');
  const waiting = Math.min(3, 1 + Math.floor((s.researchers + s.seniorResearchers) / 4));
  const equity = Math.max(0.02, s.equityPool);
  const pieMat = useMemo(() => clay(C.amber), []);
  return (
    <group position={[x, 0.24, z]}>
      {/* Mesa de entrevistas: reclutadora y candidato */}
      <Table position={[0.2, 0, -0.6]} w={1.6} d={0.9} h={0.78} color={C.wood} legs={C.woodDark} />
      {Array.from({ length: 3 }, (_, k) => (
        <Blob key={k} size={[0.32, 0.03, 0.42]} position={[-0.1 + k * 0.05, 0.86 + k * 0.03, -0.55]} rotation={[0, k * 0.2, 0]} color={C.white} radius={0.01} />
      ))}
      <Blob size={[0.5, 0.08, 0.5]} position={[0.2, 0.45, -1.4]} color={C.dark} radius={0.03} />
      <Person i={11} position={[0.2, 0, -1.35]} rotY={0} seated />
      <Blob size={[0.5, 0.08, 0.5]} position={[0.2, 0.45, 0.25]} color={C.dark} radius={0.03} />
      <Person i={12} position={[0.2, 0, 0.2]} rotY={Math.PI} seated />
      {/* Candidatos esperando en sillas */}
      {Array.from({ length: 3 }, (_, k) => (
        <group key={k} position={[-1.85, 0, 0.6 + k * 0.75]}>
          <Blob size={[0.5, 0.08, 0.5]} position={[0, 0.45, 0]} color={C.metal} radius={0.03} />
          {k < waiting && <Person i={13 + k} position={[0.02, 0, 0]} rotY={Math.PI / 2} seated />}
        </group>
      ))}
      {/* Panel de corcho con patas: aquí se cuelgan la tarta de equity y el cartel */}
      <Blob size={[3.6, 1.2, 0.1]} position={[0, 1.75, -2.66]} color="#c49a6c" radius={0.05} />
      {[-1.6, 1.6].map((px) => (
        <Blob key={px} size={[0.1, 1.2, 0.1]} position={[px, 0.6, -2.66]} color={C.woodDark} radius={0.03} />
      ))}
      {/* Tarta de equity repartida */}
      <group position={[-0.9, 1.75, -2.56]} rotation={[Math.PI / 2, 0, 0]}>
        <Disc r={0.5} h={0.06} color={C.white} />
        <mesh position={[0, 0.04, 0]} material={pieMat}>
          <cylinderGeometry args={[0.48, 0.48, 0.06, 32, 1, false, 0, equity * Math.PI * 2]} />
        </mesh>
      </group>
      <Sign text="SE BUSCA GENIO" position={[0.75, 1.75, -2.6]} size={[1.5, 0.55]} bg="#f2ede4" ink="#7a2f2a" />
      <Plant position={[1.9, 0, -2.3]} />
      {/* Archivador */}
      <Blob size={[0.6, 1.1, 0.5]} position={[1.9, 0.55, 1.6]} color={C.metal} radius={0.05} />
    </group>
  );
}

function BoardRoom({ s }: { s: GameState }) {
  const [x, , z] = roomCenter('board');
  const up = s.valuationMult >= 1 && arr(s) >= s.board.lastArr;
  const tex = useMemo(
    () =>
      textTexture(
        (g, w, h) => {
          g.fillStyle = '#1f1c29';
          g.fillRect(0, 0, w, h);
          g.strokeStyle = 'rgba(255,255,255,0.12)';
          for (let i = 1; i < 5; i++) {
            g.beginPath();
            g.moveTo(0, (h * i) / 5);
            g.lineTo(w, (h * i) / 5);
            g.stroke();
          }
          g.strokeStyle = up ? '#9fd36a' : '#e2574c';
          g.lineWidth = 14;
          g.lineJoin = 'round';
          g.beginPath();
          const pts = up ? [0.85, 0.7, 0.75, 0.5, 0.4, 0.2] : [0.25, 0.3, 0.5, 0.45, 0.7, 0.85];
          pts.forEach((p, i) => {
            const px = 40 + (i * (w - 80)) / (pts.length - 1);
            if (i === 0) g.moveTo(px, p * h);
            else g.lineTo(px, p * h);
          });
          g.stroke();
          g.fillStyle = up ? '#9fd36a' : '#e2574c';
          g.font = `900 64px ${FONT}`;
          g.textAlign = 'right';
          g.fillText(up ? '▲ ARR' : '▼ ARR', w - 30, 70);
        },
        512,
        288,
      ),
    [up],
  );
  const sides: { p: V3; r: number }[] = [
    { p: [-0.9, 0, -0.95], r: 0 },
    { p: [0.3, 0, -0.95], r: 0 },
    { p: [-0.9, 0, 0.95], r: Math.PI },
    { p: [0.3, 0, 0.95], r: Math.PI },
  ];
  return (
    <group position={[x, 0.24, z]}>
      <Screen position={[0, 1.65, -2.45]} w={2.2} h={1.25} tex={tex} />
      <Table position={[-0.3, 0, 0]} w={3.0} d={1.2} h={0.8} color="#7a4a2a" legs={C.dark} />
      {/* Junta: trajes oscuros. La fundadora en la cabecera. */}
      {sides.map(({ p, r }, k) => (
        <group key={k}>
          <Blob size={[0.5, 0.08, 0.5]} position={[p[0], 0.45, p[2] + (r ? 0.1 : -0.1)]} color={C.dark} radius={0.03} />
          <Person i={50 + k} position={p} rotY={r} seated shirt="#3a3550" />
        </group>
      ))}
      <Person i={1} position={[1.55, 0, 0]} rotY={-Math.PI / 2} seated typing={!!s.currentRun} />
      {Array.from({ length: 4 }, (_, k) => (
        <Disc key={k} r={0.06} h={0.1} position={[-1.2 + k * 0.6, 0.91, k % 2 ? 0.3 : -0.3]} color={C.white} />
      ))}
    </group>
  );
}

function BusinessRoom({ s }: { s: GameState }) {
  const [x, , z] = roomCenter('api');
  const signed = s.contracts.filter((c) => c.accepted).length;
  const sellers = Math.min(3, 1 + signed);
  const coins = Math.min(12, Math.ceil(Math.log10(s.revenuePerSecond + 1) * 3));
  return (
    <group position={[x, 0.24, z]}>
      {/* Contratos enmarcados en un panel */}
      <Blob size={[3.6, 1.4, 0.1]} position={[0, 1.65, -2.6]} color="#7a4a2a" radius={0.05} />
      {Array.from({ length: Math.min(6, signed) }, (_, k) => (
        <group key={k} position={[-1.35 + (k % 6) * 0.54, 1.65, -2.53]}>
          <Blob size={[0.44, 0.6, 0.05]} color={C.amber} radius={0.02} />
          <Blob size={[0.34, 0.48, 0.02]} position={[0, 0, 0.025]} color={C.white} radius={0.01} vary={false} />
        </group>
      ))}
      {signed === 0 && <Sign text="aquí irán los contratos" position={[0, 1.65, -2.54]} size={[3.2, 0.5]} bg="#7a4a2a" ink="#f6d9a0" />}
      {/* Comerciales al teléfono */}
      {[-1.3, 0.1, 1.5].map((px, k) => (
        <group key={k}>
          <Desk position={[px, 0, -0.5]} who={k < sellers ? 60 + k : null} screen="#f5a623" typing={false} />
          <Ball r={0.07} position={[px + 0.38, 1.0, -0.4]} scale={[1.6, 0.6, 0.8]} color={C.red} />
        </group>
      ))}
      {/* Equipo de pricing: aparece al contratarlo, con su cartelito */}
      {s.pricingTeam && (
        <group position={[0.1, 0, 1.2]}>
          <Desk position={[0, 0, 0]} who={65} screen={s.autoPricing ? '#9fd36a' : '#8d8aa0'} typing={s.autoPricing} />
          <Sign text="PRICING" position={[0, 1.42, -0.17]} size={[0.6, 0.16]} bg="#2e2a3a" ink="#9fd36a" glow={s.autoPricing ? 0.8 : 0} />
        </group>
      )}
      {/* Montón de monedas: ingresos */}
      {Array.from({ length: coins }, (_, k) => (
        <Disc key={k} r={0.22} h={0.06} position={[1.4 + (k % 3) * 0.05, 0.05 + k * 0.065, 1.8]} color="#f5c542" />
      ))}
      {/* Gong para cada contrato firmado */}
      <group position={[-1.6, 0, 1.6]}>
        <Pill r={0.04} length={1.2} position={[-0.45, 0.6, 0]} color={C.woodDark} />
        <Pill r={0.04} length={1.2} position={[0.45, 0.6, 0]} color={C.woodDark} />
        <Pill r={0.04} length={0.9} position={[0, 1.25, 0]} rotation={[0, 0, Math.PI / 2]} color={C.woodDark} />
        <Disc r={0.36} h={0.05} position={[0, 0.8, 0]} rotation={[Math.PI / 2, 0, 0]} color="#e0b04a" />
      </group>
    </group>
  );
}

/** Sala de control: pantalla con el entrenamiento en curso (barra de progreso de plastilina). */
function ControlRoom({ s }: { s: GameState }) {
  const run = s.currentRun;
  const failed = run?.status === 'failed';
  const bar = useRef<THREE.Group>(null);
  useFrame(() => {
    if (bar.current) bar.current.scale.x = Math.max(0.001, run ? run.progress : 0);
  });
  const tex = useMemo(
    () =>
      textTexture(
        (g, w, h) => {
          g.fillStyle = '#1f1c29';
          g.fillRect(0, 0, w, h);
          // Curva de pérdida bajando.
          g.strokeStyle = failed ? '#e2574c' : '#5fd3bc';
          g.lineWidth = 10;
          g.beginPath();
          for (let i = 0; i <= 40; i++) {
            const px = 30 + (i / 40) * (w - 60);
            const py = 40 + (h - 120) * (1 - Math.exp(-i / 9)) + Math.sin(i * 1.7) * 6;
            if (i === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
          }
          if (failed) g.lineTo(w - 30, 30);
          g.stroke();
          g.fillStyle = failed ? '#e2574c' : '#ece8f4';
          const label = failed ? 'LOSS = NaN' : run ? run.modelName : 'sin entrenamiento';
          let px = 44;
          g.font = `800 ${px}px ${FONT}`;
          while (g.measureText(label).width > w - 60 && px > 16) g.font = `800 ${(px -= 2)}px ${FONT}`;
          g.fillText(label, 30, h - 30);
        },
        512,
        288,
      ),
    [failed, run?.modelName], // eslint-disable-line react-hooks/exhaustive-deps
  );
  return (
    <group>
      <Screen position={[3.9, 1.75, 2.55]} w={2.4} h={1.35} tex={tex} />
      {/* Barra de progreso bajo la pantalla */}
      <Blob size={[2.5, 0.16, 0.08]} position={[3.9, 0.92, 2.55]} color={C.dark} radius={0.04} />
      <group ref={bar} position={[2.7, 0.92, 2.6]}>
        <Blob size={[2.4, 0.1, 0.06]} position={[1.2, 0, 0]} color={failed ? C.red : C.teal} emissive={failed ? C.red : C.teal} glow={0.7} radius={0.03} vary={false} />
      </group>
      <Desk position={[3.2, 0.24, 4.2]} who={70} typing={!!run && !failed} screen={failed ? C.red : C.teal} />
      <Desk position={[4.7, 0.24, 4.2]} who={71} typing={!!run && !failed} screen="#7fa8f0" />
    </group>
  );
}

/** Huecos para racks: los primeros se rellenan con las GPUs compradas; el resto se marcan en el suelo. */
const RACK_SLOTS: V3[] = (() => {
  const out: V3[] = [];
  for (const z of [-4.9, -3.2, -1.5, 0.2]) for (let k = 0; k < 11; k++) out.push([2.6 + k * 1.15, 0.22, z]);
  for (const z of [3.1, 4.8]) for (let k = 0; k < 7; k++) out.push([7.2 + k * 1.15, 0.22, z]);
  return out;
})();
const GPUS_PER_RACK = 8;

function RackHall({ s }: { s: GameState }) {
  const racks = Math.min(RACK_SLOTS.length, Math.ceil(s.gpus.datacenter / GPUS_PER_RACK));
  const busy = !!s.currentRun && s.currentRun.status === 'running';
  const coolers = Math.max(1, Math.min(5, Math.ceil(racks / 10)));
  return (
    <group>
      {RACK_SLOTS.map((p, k) =>
        k < racks ? (
          <Rack key={k} idx={k} position={p} busy={busy} />
        ) : (
          // Marca de cinta amarilla: aquí irá el próximo rack.
          <group key={k} position={[p[0], 0.225, p[2]]}>
            {[
              [0, -0.45, 0.9, 0.05],
              [0, 0.45, 0.9, 0.05],
              [-0.43, 0, 0.05, 0.9],
              [0.43, 0, 0.05, 0.9],
            ].map(([dx, dz, w, d], j) => (
              <mesh key={j} position={[dx, 0, dz]}>
                <boxGeometry args={[w, 0.02, d]} />
                <meshStandardMaterial color={k === racks ? '#f5c542' : '#7d7660'} />
              </mesh>
            ))}
          </group>
        ),
      )}
      {/* Refrigeración en el exterior, a la derecha */}
      {Array.from({ length: coolers }, (_, k) => (
        <Cooler key={k} position={[16.4, 0, -4.4 + k * 2.1]} busy={busy} />
      ))}
      {s.gpus.rented > 0 && <Cloud position={[9, 6.2, -2.5]} n={s.gpus.rented} />}
    </group>
  );
}

// ── Canales de venta (fuera de los edificios) ────────────

/** Móvil gigante en el césped: la app de chat. Apagado hasta lanzarla; luego muestra el chat y los usuarios. */
function ChatTotem({ s }: { s: GameState }) {
  const on = s.chat.launched;
  const users = on ? fmt(s.chat.users, { decimals: 0 }) : '';
  const throttled = on && s.chat.served < 0.8;
  const tex = useMemo(
    () =>
      textTexture(
        (g, w, h) => {
          g.fillStyle = on ? '#fff3dc' : '#1f1c29';
          g.fillRect(0, 0, w, h);
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          if (!on) {
            g.fillStyle = '#8d8aa0';
            g.font = `900 34px ${FONT}`;
            g.fillText('PRÓXIMAMENTE', w / 2, h / 2);
            return;
          }
          g.fillStyle = '#2e2a3a';
          g.fillRect(0, 0, w, 70);
          g.fillStyle = '#ffb84d';
          g.font = `900 38px ${FONT}`;
          g.fillText('OwnAI Chat', w / 2, 38);
          // Burbujas: usuario a la derecha, IA a la izquierda.
          const bubble = (x: number, y: number, bw: number, color: string) => {
            g.fillStyle = color;
            g.beginPath();
            g.roundRect(x, y, bw, 52, 22);
            g.fill();
          };
          bubble(w - 200, 100, 170, '#ffb84d');
          bubble(30, 172, 200, '#5fd3bc');
          bubble(w - 160, 244, 130, '#ffb84d');
          bubble(30, 316, 160, '#5fd3bc');
          if (throttled) {
            g.fillStyle = '#e2574c';
            g.beginPath();
            g.roundRect(24, 384, w - 48, 44, 12);
            g.fill();
            g.fillStyle = '#fff';
            g.font = `900 22px ${FONT}`;
            g.fillText('Has alcanzado el límite', w / 2, 407);
          }
          g.fillStyle = '#2e2a3a';
          g.font = `900 40px ${FONT}`;
          g.fillText(users, w / 2, h - 64);
          g.font = `700 24px ${FONT}`;
          g.fillText('usuarios', w / 2, h - 28);
        },
        256,
        512,
      ),
    [on, users, throttled],
  );
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: on ? 0.5 : 0.15, roughness: 0.6 }), [tex, on]);
  return (
    <group position={[-11.5, 0, 9.6]} rotation={[0, 0.25, 0]}>
      <Blob size={[1.2, 0.2, 0.8]} position={[0, 0.1, 0]} color={C.dark} radius={0.06} />
      <group position={[0, 1.75, 0]} rotation={[-0.08, 0, 0]}>
        <Blob size={[1.5, 2.9, 0.26]} color={C.dark} radius={0.2} />
        <mesh position={[0, 0.02, 0.2]} material={mat}>
          <planeGeometry args={[1.26, 2.52]} />
        </mesh>
        <Ball r={0.06} position={[0, 1.33, 0.17]} color="#4a4560" shadow={false} />
      </group>
    </group>
  );
}

/** Rincón de analytics: pantalla con el reparto de ingresos en barras y dos analistas. */
function AnalyticsCorner({ s }: { s: GameState }) {
  const on = s.analyticsTeam;
  // Reparto de ingresos redondeado al 5 % (solo se repinta cuando cambia de verdad).
  const ch = s.channels;
  const vals = [ch.api.revenue, ch.subs.revenue, ch.cloud.revenue, ch.contracts.revenue];
  const sum = vals.reduce((a, b) => a + b, 0) || 1;
  const key = on ? vals.map((v) => Math.round((v / sum) * 20)).join(',') : 'off';
  const tex = useMemo(
    () =>
      textTexture(
        (g, w, h) => {
          g.fillStyle = '#1f1c29';
          g.fillRect(0, 0, w, h);
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          if (key === 'off') {
            g.fillStyle = '#8d8aa0';
            g.font = `900 30px ${FONT}`;
            g.fillText('SE BUSCAN ANALISTAS', w / 2, h / 2);
            return;
          }
          const shares = key.split(',').map(Number);
          const colors = ['#5fd3bc', '#ffb84d', '#6aa9ff', '#c98bff'];
          const bw = 60;
          shares.forEach((v, i) => {
            const bh = Math.max(6, (v / 20) * (h - 70));
            g.fillStyle = colors[i];
            g.fillRect(60 + i * (bw + 50), h - 30 - bh, bw, bh);
          });
          g.strokeStyle = '#f5c542';
          g.lineWidth = 6;
          g.beginPath();
          g.moveTo(40, h - 60);
          g.lineTo(180, h - 110);
          g.lineTo(300, h - 95);
          g.lineTo(470, h - 190);
          g.stroke();
          g.fillStyle = '#f2ede4';
          g.font = `800 26px ${FONT}`;
          g.fillText('€/s por canal', w / 2, 24);
        },
        512,
        256,
      ),
    [key],
  );
  return (
    <group position={[-5.6, 0, 9.8]}>
      <Blob size={[3.2, 0.12, 2.2]} position={[0, 0.06, 0]} color="#cfd6e6" radius={0.04} />
      <Screen position={[0, 1.9, -0.75]} w={2.0} h={1.0} tex={tex} />
      {[-0.65, 0.65].map((px, k) => (
        <Desk key={k} position={[px, 0.12, 0.05]} who={on ? 80 + k : null} screen={on ? '#7fa8f0' : '#3a3450'} typing={on} />
      ))}
    </group>
  );
}

const PARTNER_FLAG: Record<string, { color: string; ink: string; short: string }> = {
  nimbus: { color: '#3c7ee0', ink: '#ffffff', short: 'NIMBUS' },
  amazonas: { color: '#ff9a2e', ink: '#2e2a3a', short: 'AMAZONAS' },
  gugle: { color: '#4caf50', ink: '#ffffff', short: 'GUGLE' },
};

/** Pabellón de partners: una banderola por proveedor de nube; con acuerdos, dos personas se dan la mano. */
function PartnersPavilion({ s }: { s: GameState }) {
  const signed = s.partners.length > 0;
  const unhappy = s.partners.some((p) => p.satisfaction < 40);
  return (
    <group position={[11, 0, 9.6]}>
      <Blob size={[3.8, 0.12, 2.4]} position={[0, 0.06, 0]} color="#d9cfbf" radius={0.04} />
      <Table position={[0, 0.12, -0.55]} w={1.3} d={0.6} h={0.78} color={C.white} legs={C.metal} />
      {signed ? (
        <>
          <Person i={70} position={[-0.42, 0.12, 0.3]} rotY={Math.PI / 2} />
          <Person i={73} position={[0.42, 0.12, 0.3]} rotY={-Math.PI / 2} />
          <Ball r={0.08} position={[0, 0.95, 0.3]} scale={[1.4, 1, 1]} color={C.skin[0]} />
        </>
      ) : (
        <Sign text="SE BUSCAN PARTNERS" position={[0, 1.15, -0.55]} size={[1.3, 0.22]} bg="#2e2a3a" ink="#6aa9ff" />
      )}
      {B.CLOUD_PARTNERS.map((def, k) => {
        const deal = s.partners.find((p) => p.id === def.id);
        const f = PARTNER_FLAG[def.id];
        const x = -1.35 + k * 1.35;
        const top = deal ? 2.2 : 1.0; // sin acuerdo, la banderola está a media asta
        return (
          <group key={def.id} position={[x, 0, -1.0]}>
            <Pill r={0.04} length={2.4} position={[0, 1.3, 0]} color={C.metal} />
            <Sign
              text={f.short}
              position={[0.38, top, 0.02]}
              size={[0.7, 0.36]}
              bg={deal ? f.color : '#8d8aa0'}
              ink={deal ? f.ink : '#d6d2de'}
              glow={deal && deal.satisfaction >= 40 ? 0.4 : 0}
            />
          </group>
        );
      })}
      {unhappy && <Sign text="¡SIN SERVICIO!" position={[0, 2.85, 0.4]} size={[1.0, 0.2]} bg="#e2574c" ink="#ffffff" />}
    </group>
  );
}

// ── Escena ───────────────────────────────────────────────

export function CampusScene({ s, onSelect }: { s: GameState; onSelect: (id: string) => void }) {
  const room = (id: RoomId, el: React.ReactNode, label?: string) => {
    const [x, , z] = roomCenter(id);
    return (
      <Station id={id} label={label ?? ROOMS[id].label} labelAt={[x, 3.0, z]} onSelect={onSelect}>
        {el}
      </Station>
    );
  };
  return (
    <group>
      {/* Terreno, caminos y árboles */}
      <Blob size={[42, 0.3, 26]} position={[0, -0.15, 2]} color="#86b56f" radius={0.2} />
      <Blob size={[2.2, 0.06, 17]} position={[0.25, 0.03, 4.5]} color="#d9cfbf" radius={0.03} />
      <Blob size={[36, 0.06, 2.0]} position={[0, 0.03, 8.0]} color="#d9cfbf" radius={0.03} />
      <Blob size={[2.6, 0.06, 1.6]} position={[colX(1), 0.04, 6.9]} color="#d9cfbf" radius={0.03} />
      <Tree position={[-17.5, 0, 9.5]} s={1.2} />
      <Tree position={[-8.4, 0, 12.4]} />
      <Tree position={[6.5, 0, 10.6]} s={0.9} />
      <Tree position={[18, 0, 9]} s={1.3} />
      <Tree position={[-18, 0, -3]} s={1.1} />
      <Tree position={[18.5, 0, 3]} />

      <OfficeShell />
      {room('research', <ResearchRoom s={s} />)}
      {room('data', <DataRoom s={s} />)}
      {room('hype', <MarketingRoom s={s} />)}
      {room('talent', <TalentRoom s={s} />)}
      {room('board', <BoardRoom s={s} />, 'Junta')}
      {room('api', <BusinessRoom s={s} />)}

      <DatacenterShell />
      <Station id="models" label="Modelos" labelAt={[3.9, 3.2, 3.5]} onSelect={onSelect}>
        <ControlRoom s={s} />
      </Station>
      <Station id="compute" label="Computación" labelAt={[9.5, 3.6, -1.5]} onSelect={onSelect}>
        <RackHall s={s} />
      </Station>

      <Station id="chat" label="App de chat" labelAt={[-11.5, 3.9, 9.6]} onSelect={onSelect}>
        <ChatTotem s={s} />
      </Station>
      <Station id="analytics" label="Analytics" labelAt={[-5.6, 3.4, 9.8]} onSelect={onSelect}>
        <AnalyticsCorner s={s} />
      </Station>
      <Station id="cloud" label="Partners" labelAt={[11, 3.9, 9.6]} onSelect={onSelect}>
        <PartnersPavilion s={s} />
      </Station>

      {/* Cartel del producto en la entrada, si hay nicho */}
      {s.niche && (
        <Station id="door" label="Producto" labelAt={[0, 3.6, 9.2]} onSelect={onSelect}>
          <ProductSign niche={s.niche} users={s.users} position={[0.2, 0, 9.4]} rotY={0.05} />
        </Station>
      )}
    </group>
  );
}
