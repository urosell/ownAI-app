// El garaje (Fases 0–1) como diorama de plastilina. Lee el estado del juego; nunca lo cambia.
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { GameState } from '../engine/state';
import { totalTokens } from '../engine/formulas';
import { Ball, Blob, Disc, Surface } from './clay';
import { C, Cloud, Person, Station, Table, useGlanceOn, type SceneConfig, type V3 } from './common';
import { ProductSign } from './ProductSign';

export const GARAGE: SceneConfig = {
  focus: {
    pc: [1.2, 1.2, 1.0],
    rack: [3.6, 1.2, -1.8],
    annotators: [-3.0, 1.0, 1.2],
    data: [4.9, 0.8, 2.6],
    posters: [-5.6, 2.8, -0.6],
    whiteboard: [0, 2.6, -3.6],
    door: [-3.2, 1.9, -2.9],
  },
  // La lámpara tapa el cartel con el ángulo por defecto.
  focusOffsetFor: { door: [3.6, 1.8, 7.4] },
  focusOffset: [3.2, 3.0, 5.2],
  homeTarget: [0, 1.2, 0],
  homeDir: [6.5, 5.3, 10.5],
  homeMinDist: 13.4,
  halfWidth: 7.2,
  bounds: { x: [-5.2, 5.2], z: [-3.4, 3.6] },
  panSpeed: 4.5,
  orbit: { minAzimuth: -0.35, maxAzimuth: 1.0, minPolar: 0.5, maxPolar: 1.25, minDistance: 5 },
  drawerShift: 1.9,
  shadowExtent: 8,
  fog: [40, 70],
};

export function useGarageGlance(s: GameState): string | null {
  return useGlanceOn({ rack: s.gpus.consumer + s.gpus.rented, annotators: s.annotators, posters: s.marketing, whiteboard: s.researchers });
}

/** GPU de consumo: cae del cielo al comprarla y rebota. */
function Gpu({ position, busy, idx }: { position: V3; busy: boolean; idx: number }) {
  const g = useRef<THREE.Group>(null);
  const born = useRef<number | null>(null);
  const led = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = clock.elapsedTime;
    if (born.current === null) born.current = t;
    const a = Math.min(1, (t - born.current) / 0.7);
    // Caída con rebote (easeOutBounce simplificado).
    const fall = a < 1 ? (1 - a) ** 2 * 2.5 - Math.sin(a * Math.PI) * 0.15 * (1 - a) : 0;
    g.current.position.y = position[1] + Math.max(0, fall);
    const squash = a < 1 && fall < 0.05 ? 0.85 : 1;
    g.current.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    if (led.current) {
      const on = busy ? Math.sin(t * 10 + idx) > 0 : true;
      (led.current.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 2.2 : 0.2;
    }
  });
  const ledMat = useMemo(() => new THREE.MeshStandardMaterial({ color: busy ? C.teal : C.amber, emissive: busy ? C.teal : C.amber, emissiveIntensity: 1.5 }), [busy]);
  return (
    <group ref={g} position={position}>
      <Blob size={[0.7, 0.16, 0.38]} position={[0, 0.08, 0]} color={C.dark} radius={0.06} />
      <Disc r={0.12} h={0.04} position={[-0.17, 0.17, 0]} color={C.metal} />
      <Disc r={0.12} h={0.04} position={[0.17, 0.17, 0]} color={C.metal} />
      <mesh ref={led} position={[0.3, 0.1, 0.2]} material={ledMat}>
        <sphereGeometry args={[0.035, 10, 8]} />
      </mesh>
    </group>
  );
}


function Lamp() {
  return (
    <group position={[0.8, 4.3, -0.4]}>
      <mesh position={[0, 0.4, 0]}>
        <cylinderGeometry args={[0.01, 0.01, 0.8, 4]} />
        <meshStandardMaterial color="#222" />
      </mesh>
      <Ball r={0.16} color={C.amber} />
      <mesh position={[0, -0.05, 0]}>
        <sphereGeometry args={[0.09, 12, 10]} />
        <meshStandardMaterial color="#fff3c4" emissive="#ffd27a" emissiveIntensity={3} />
      </mesh>
      <pointLight position={[0, -0.2, 0]} intensity={6} distance={9} decay={1.6} color="#ffcf8a" castShadow={false} />
    </group>
  );
}

// ── Escena ───────────────────────────────────────────────

export function GarageScene({ s, onSelect }: { s: GameState; onSelect: (id: string) => void }) {
  const p1 = s.phase >= 1;
  const gpuCount = Math.min(12, s.gpus.consumer);
  const training = !!s.currentRun;
  const annotators = Math.min(6, s.annotators);
  const tokens = totalTokens(s);
  const boxes = p1 ? Math.max(tokens > 0 ? 1 : 0, Math.min(6, Math.ceil(Math.log10(tokens + 1) - 5))) : 0;
  const ideas = Math.min(12, Math.floor(s.ideas / 5));
  const note = s.money < 100 ? C.red : s.money < 1000 ? C.amber : '#9fd36a';
  const posters = Math.min(5, s.marketing);
  const busy = s.queue.length > 0;

  return (
    <group>
      {/* Suelo y paredes */}
      <Surface size={[12, 0.4, 8]} position={[0, -0.2, 0]} color={C.floor} kind="planks" repeat={[12, 8]} />
      <Surface size={[12, 5, 0.4]} position={[0, 2.5, -4]} color={C.wallBack} kind="stripes" repeat={[12, 5]} />
      <Surface size={[0.4, 5, 8]} position={[-6, 2.5, 0]} color={C.wallLeft} kind="stripes" repeat={[8, 5]} />
      {/* Zócalo de madera */}
      <Blob size={[12, 0.5, 0.46]} position={[0, 0.25, -3.98]} color={C.woodDark} vary={false} />
      <Blob size={[0.46, 0.5, 8]} position={[-5.98, 0.25, 0]} color={C.woodDark} vary={false} />

      {/* Puerta del garaje → producto (cartel publicitario del nicho elegido) */}
      <Station id="door" label="Producto" enabled={p1} labelAt={[-3.6, 3.7, -2.9]} onSelect={onSelect}>
        <group position={[-3.6, 0, -3.75]}>
          {Array.from({ length: 6 }, (_, k) => (
            <Blob key={k} size={[2.8, 0.48, 0.14]} position={[0, 0.3 + k * 0.5, 0]} color={k % 2 ? '#b7b1c4' : '#c9c3d4'} radius={0.06} />
          ))}
        </group>
        {(p1 || s.niche) && <ProductSign niche={s.niche} users={s.users} position={[-3.6, 0, -2.9]} rotY={0.42} />}
      </Station>

      {/* Pósters de marketing en la pared izquierda */}
      {Array.from({ length: posters }, (_, k) => (
        <Blob key={k} size={[0.06, 0.9, 0.65]} position={[-5.76, 2.6 + (k % 2) * 1.0, -2.4 + k * 0.9]} color={[C.pink, C.teal, C.amber, C.violet, C.red][k]} radius={0.03} />
      ))}

      {/* Pizarra → investigación */}
      <Station id="whiteboard" label="Investigación" enabled={s.phase === 1} labelAt={[0, 4.0, -3.6]} onSelect={onSelect}>
        <Blob size={[2.4, 1.5, 0.1]} position={[0, 2.7, -3.76]} color={C.white} radius={0.05} />
        <Blob size={[2.5, 0.08, 0.2]} position={[0, 1.92, -3.7]} color={C.metal} radius={0.03} />
        {Array.from({ length: ideas }, (_, k) => (
          <Ball key={k} r={0.07} position={[-0.95 + (k % 6) * 0.38, 3.05 - Math.floor(k / 6) * 0.4, -3.68]} color={[C.red, C.teal, C.violet][k % 3]} />
        ))}
        {/* Pósit del dinero */}
        <Blob size={[0.4, 0.4, 0.04]} position={[1.55, 3.1, -3.75]} rotation={[0, 0, 0.12]} color={note} radius={0.02} />
      </Station>

      <Lamp />

      {/* Mesa de la fundadora → ordenador */}
      <Station id="pc" label="Ordenador" labelAt={[1.2, 2.6, 1.0]} onSelect={onSelect}>
        <Table position={[1.2, 0, 1.0]} w={2.2} d={1.1} />
        <Blob size={[1.0, 0.65, 0.08]} position={[1.2, 1.45, 0.65]} color={C.dark} radius={0.04} />
        <Blob size={[0.88, 0.52, 0.02]} position={[1.2, 1.45, 0.7]} color={busy ? C.amber : '#7fa8f0'} emissive={busy ? C.amber : '#7fa8f0'} glow={busy ? 0.9 : 0.6} radius={0.01} />
        <Blob size={[0.12, 0.3, 0.12]} position={[1.2, 1.1, 0.62]} color={C.dark} radius={0.04} />
        <Blob size={[0.8, 0.05, 0.28]} position={[1.2, 0.99, 1.1]} color="#4a4560" radius={0.02} />
        <Disc r={0.08} h={0.16} position={[2.0, 1.04, 1.1]} color={C.white} />
        {/* Silla y fundadora */}
        <Blob size={[0.6, 0.1, 0.6]} position={[1.2, 0.5, 1.85]} color={C.dark} radius={0.04} />
        <Blob size={[0.6, 0.7, 0.1]} position={[1.2, 0.9, 2.15]} color={C.dark} radius={0.04} />
        <Person i={1} position={[1.2, 0, 1.75]} rotY={Math.PI} seated typing={busy} />
        {/* Cajas de pizza */}
        {Array.from({ length: Math.min(4, 1 + Math.floor(s.promptsAnswered / 200)) }, (_, k) => (
          <Blob key={k} size={[0.7, 0.07, 0.7]} position={[2.9, 0.04 + k * 0.08, 2.4]} rotation={[0, k * 0.3, 0]} color={C.cardboard} radius={0.02} />
        ))}
      </Station>

      {/* Mesa plegable de anotadores */}
      <Station id="annotators" label="Anotadores" labelAt={[-3.0, 2.4, 1.2]} onSelect={onSelect}>
        <Table position={[-3.0, 0, 1.0]} w={2.8} d={0.9} h={0.8} color={C.white} legs={C.metal} />
        {Array.from({ length: annotators }, (_, k) => {
          const x = -4.0 + (k % 3) * 1.0;
          const back = k >= 3;
          return (
            <group key={k}>
              <Blob size={[0.45, 0.3, 0.04]} position={[x, 1.02, back ? 0.85 : 1.15]} rotation={[back ? 0.3 : -0.3, back ? 0 : Math.PI, 0]} color="#4a4560" radius={0.02} />
              <Person i={k + 5} position={[x, 0, back ? 0.2 : 1.85]} rotY={back ? 0 : Math.PI} seated typing />
            </group>
          );
        })}
        {annotators === 0 && <Blob size={[0.9, 0.5, 0.04]} position={[-3.0, 1.2, 1.0]} color={C.white} radius={0.02} />}
      </Station>

      {/* Mesa de GPUs (+ nube de alquiladas) */}
      <Station id="rack" label={s.phase === 0 ? 'Primera GPU' : 'GPUs y entrenamiento'} labelAt={[3.6, 2.8, -1.8]} onSelect={onSelect}>
        <Table position={[3.6, 0, -1.8]} w={2.6} d={1.4} color={C.metal} legs={C.dark} />
        {Array.from({ length: gpuCount }, (_, k) => (
          <Gpu key={k} idx={k} busy={training} position={[2.75 + (k % 3) * 0.85, 0.96 + Math.floor(k / 3 / 2) * 0.2, -2.3 + (Math.floor(k / 3) % 2) * 0.55]} />
        ))}
        {/* Regleta y cables */}
        <Blob size={[0.6, 0.08, 0.14]} position={[3.6, 0.05, -1.0]} color={C.white} radius={0.03} />
        {s.gpus.rented > 0 && <Cloud position={[3.6, 3.4, -2.0]} n={s.gpus.rented} />}
      </Station>

      {/* Cajas de discos duros → datos */}
      <Station id="data" label="Datos" enabled={p1} labelAt={[4.9, 1.8, 2.6]} onSelect={onSelect}>
        {Array.from({ length: Math.max(boxes, p1 ? 1 : 0) }, (_, k) => (
          <Blob key={k} size={[0.6, 0.42, 0.48]} position={[4.6 + (k % 2) * 0.65, 0.21 + Math.floor(k / 2) * 0.43, 2.6]} rotation={[0, (k % 3) * 0.1 - 0.1, 0]} color={boxes > 0 ? C.cardboard : '#a88d68'} radius={0.05} />
        ))}
      </Station>
    </group>
  );
}

