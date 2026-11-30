// Piezas compartidas de los dioramas de plastilina: personas, mesas, estaciones clicables, cámara y teclado.
import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Arc, Ball, Blob, Pill } from './clay';

export type V3 = [number, number, number];

export const C = {
  // Paleta cálida de granja acogedora: madera, papel pintado verde salvia y tonos tierra.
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
  dark: '#2e2a3a',
  skin: ['#f1c7a5', '#d9a07a', '#a86b48', '#7a4a32', '#f4d4bc'],
  shirt: ['#5fd3bc', '#ff6fa8', '#f5a623', '#7fa8f0', '#b98cf0', '#9fd36a'],
  hair: ['#2e2a3a', '#7a4a2a', '#d9b25f', '#a33b2a', '#4a4a4a'],
};

// ── Interacción ──────────────────────────────────────────

export function Station({
  id,
  label,
  enabled = true,
  labelAt,
  onSelect,
  children,
}: {
  id: string;
  label: string;
  enabled?: boolean;
  labelAt: V3;
  onSelect: (id: string) => void;
  children: ReactNode;
}) {
  const [hover, setHover] = useState(false);
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!g.current) return;
    const target = hover && enabled ? 0.06 : 0;
    g.current.position.y += (target - g.current.position.y) * Math.min(1, dt * 12);
  });
  useEffect(() => {
    document.body.style.cursor = hover && enabled ? 'pointer' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hover, enabled]);
  return (
    <group
      ref={g}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHover(true);
      }}
      onPointerOut={() => setHover(false)}
      onClick={(e) => {
        e.stopPropagation();
        if (enabled) onSelect(id);
      }}
    >
      {children}
      {hover && enabled && (
        <Html position={labelAt} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className="pixel-box whitespace-nowrap bg-[#3b2819] border-2 border-[#a0703f] px-2 py-0.5 font-pixel text-[11px] text-[#fbefd6]">{label}</div>
        </Html>
      )}
    </group>
  );
}

// ── Piezas ───────────────────────────────────────────────

/** Peinados: casquete + un detalle que distingue a cada uno. */
function Hair({ style, color, H }: { style: number; color: string; H: number }) {
  const cap = <Ball r={0.205} position={[0, H + 0.07, -0.03]} scale={[1.02, 0.62, 1.02]} color={color} />;
  switch (style) {
    case 0: // Flequillo
      return (
        <>
          {cap}
          <Ball r={0.09} position={[-0.06, H + 0.13, 0.13]} scale={[1.4, 0.5, 0.7]} rotation={[0, 0, 0.3]} color={color} shadow={false} />
        </>
      );
    case 1: // Moño
      return (
        <>
          {cap}
          <Ball r={0.09} position={[0, H + 0.25, -0.07]} color={color} />
        </>
      );
    case 2: // Coleta
      return (
        <>
          {cap}
          <Ball r={0.04} position={[0, H + 0.06, -0.2]} color={C.pink} shadow={false} />
          <Pill r={0.055} length={0.16} position={[0, H - 0.06, -0.23]} rotation={[0.35, 0, 0]} color={color} />
        </>
      );
    case 3: // Rizos de bolitas
      return (
        <>
          {Array.from({ length: 11 }, (_, k) => {
            const a = (k / 11) * Math.PI * 2;
            const up = k % 2 ? 0.16 : 0.1;
            return <Ball key={k} r={0.075} position={[Math.cos(a) * 0.15, H + up, Math.sin(a) * 0.13 - 0.03]} color={color} shadow={k % 3 === 0} />;
          })}
          <Ball r={0.11} position={[0, H + 0.2, -0.02]} color={color} />
        </>
      );
    default: // Rapado y barba
      return (
        <>
          <Ball r={0.198} position={[0, H + 0.04, -0.02]} scale={[1, 0.58, 1]} color={color} />
          <Ball r={0.13} position={[0, H - 0.1, 0.07]} scale={[1.15, 0.7, 0.85]} color={color} shadow={false} />
        </>
      );
  }
}

/** Brazo-churro con mano de bolita. Pivota en el hombro. */
function Arm({ side, shirt, skin, armRef }: { side: -1 | 1; shirt: string; skin: string; armRef: React.RefObject<THREE.Group> }) {
  return (
    <group ref={armRef}>
      <Pill r={0.065} length={0.2} position={[0, -0.14, 0]} color={shirt} />
      <Ball r={0.065} position={[0, -0.33, 0]} scale={[1, 1.1, 0.9]} color={skin} />
      <Ball r={0.03} position={[side * -0.04, -0.3, 0.04]} color={skin} shadow={false} />
    </group>
  );
}

export function Person({ position, i, rotY = 0, seated = false, typing = false, shirt: shirtOverride }: { position: V3; i: number; rotY?: number; seated?: boolean; typing?: boolean; shirt?: string }) {
  const g = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const phase = i * 1.7;
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = clock.elapsedTime;
    g.current.position.y = position[1] + (typing ? Math.abs(Math.sin(t * 9 + phase)) * 0.012 : Math.sin(t * 1.5 + phase) * 0.01);
    if (armL.current && armR.current) {
      if (typing) {
        // Brazos hacia el teclado, tecleando alternos.
        armL.current.rotation.x = -1.25 + Math.max(0, Math.sin(t * 11 + phase)) * 0.18;
        armR.current.rotation.x = -1.25 + Math.max(0, Math.sin(t * 11 + phase + Math.PI)) * 0.18;
        armL.current.rotation.z = -0.15;
        armR.current.rotation.z = 0.15;
      } else {
        const sw = Math.sin(t * 1.3 + phase) * 0.08;
        armL.current.rotation.x = sw;
        armR.current.rotation.x = -sw;
        armL.current.rotation.z = 0.12;
        armR.current.rotation.z = -0.12;
      }
    }
    // Parpadeo de vez en cuando.
    if (eyes.current) eyes.current.scale.y = (t + phase * 2.3) % 4.2 < 0.12 ? 0.1 : 1;
    // Cabeceo leve: mira a los lados.
    if (head.current) head.current.rotation.y = Math.sin(t * 0.4 + phase) * (typing ? 0.08 : 0.25);
  });
  const skin = C.skin[i % C.skin.length];
  const shirt = shirtOverride ?? C.shirt[i % C.shirt.length];
  const hair = C.hair[(i * 3) % C.hair.length];
  const cheek = '#f08a8a';
  const bodyY = seated ? 0.62 : 0.75;
  const shoulderY = bodyY + 0.2;
  const H = bodyY + 0.5; // centro de la cabeza
  return (
    <group ref={g} position={position} rotation={[0, rotY, 0]}>
      {/* Cuerpo: tronco algo de pera y cuello */}
      <Pill r={0.2} length={seated ? 0.3 : 0.45} position={[0, bodyY, 0]} color={shirt} />
      <Ball r={0.07} position={[0, shoulderY + 0.13, 0]} color={skin} shadow={false} />
      {/* Brazos */}
      <group position={[-0.24, shoulderY, 0]}>
        <Arm side={-1} shirt={shirt} skin={skin} armRef={armL} />
      </group>
      <group position={[0.24, shoulderY, 0]}>
        <Arm side={1} shirt={shirt} skin={skin} armRef={armR} />
      </group>
      {/* Cabeza */}
      <group ref={head} position={[0, 0, 0]}>
        <Ball r={0.19} position={[0, H, 0]} color={skin} />
        {/* Orejas */}
        <Ball r={0.045} position={[-0.185, H, 0]} scale={[0.5, 1, 0.8]} color={skin} shadow={false} />
        <Ball r={0.045} position={[0.185, H, 0]} scale={[0.5, 1, 0.8]} color={skin} shadow={false} />
        {/* Ojos: blanco + pupila, parpadean */}
        <group ref={eyes} position={[0, H + 0.02, 0]}>
          {[-1, 1].map((sd) => (
            <group key={sd}>
              <Ball r={0.042} position={[sd * 0.07, 0, 0.155]} scale={[1, 1.15, 0.6]} color={C.white} shadow={false} vary={false} />
              <Ball r={0.022} position={[sd * 0.068, -0.004, 0.18]} color={C.dark} shadow={false} vary={false} />
              <Ball r={0.007} position={[sd * 0.062, 0.006, 0.198]} color="#ffffff" shadow={false} vary={false} />
            </group>
          ))}
        </group>
        {/* Cejas */}
        <Pill r={0.012} length={0.045} position={[-0.07, H + 0.1, 0.165]} rotation={[0, 0, Math.PI / 2 - 0.15]} color={hair} shadow={false} />
        <Pill r={0.012} length={0.045} position={[0.07, H + 0.1, 0.165]} rotation={[0, 0, Math.PI / 2 + 0.15]} color={hair} shadow={false} />
        {/* Nariz, mofletes y sonrisa */}
        <Ball r={0.034} position={[0, H - 0.025, 0.19]} scale={[1, 0.9, 0.9]} color={skin} shadow={false} />
        <Ball r={0.036} position={[-0.115, H - 0.05, 0.135]} scale={[1, 0.7, 0.4]} rotation={[0, -0.6, 0]} color={cheek} shadow={false} vary={false} />
        <Ball r={0.036} position={[0.115, H - 0.05, 0.135]} scale={[1, 0.7, 0.4]} rotation={[0, 0.6, 0]} color={cheek} shadow={false} vary={false} />
        <Arc r={0.04} tube={0.011} arc={Math.PI * 0.8} position={[0, H - 0.075, 0.172]} rotation={[0.25, 0, Math.PI + Math.PI * 0.1]} color={C.dark} />
        <Hair style={i % 5} color={hair} H={H} />
      </group>
      {/* Piernas */}
      {seated ? (
        <>
          {[-0.1, 0.1].map((x) => (
            <group key={x}>
              <Pill r={0.085} length={0.22} position={[x, 0.5, 0.17]} rotation={[Math.PI / 2, 0, 0]} color={C.dark} />
              <Pill r={0.075} length={0.3} position={[x, 0.26, 0.33]} color={C.dark} />
              <Ball r={0.08} position={[x, 0.05, 0.38]} scale={[1, 0.6, 1.5]} color="#4a4560" />
            </group>
          ))}
        </>
      ) : (
        <>
          {[-0.09, 0.09].map((x) => (
            <group key={x}>
              <Pill r={0.075} length={0.3} position={[x, 0.24, 0]} color={C.dark} />
              <Ball r={0.08} position={[x, 0.05, 0.04]} scale={[1, 0.6, 1.5]} color="#4a4560" />
            </group>
          ))}
        </>
      )}
    </group>
  );
}

export function Table({ position, w, d, h = 0.9, color = C.wood, legs = C.woodDark }: { position: V3; w: number; d: number; h?: number; color?: string; legs?: string }) {
  const lx = w / 2 - 0.15;
  const lz = d / 2 - 0.15;
  return (
    <group position={position}>
      <Blob size={[w, 0.12, d]} position={[0, h, 0]} color={color} radius={0.05} />
      {[
        [-lx, -lz],
        [lx, -lz],
        [-lx, lz],
        [lx, lz],
      ].map(([x, z], k) => (
        <Blob key={k} size={[0.1, h, 0.1]} position={[x, h / 2, z]} color={legs} radius={0.04} />
      ))}
    </group>
  );
}

export function Cloud({ position, n }: { position: V3; n: number }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.position.y = position[1] + Math.sin(clock.elapsedTime * 0.8) * 0.08;
  });
  return (
    <group ref={g} position={position}>
      <Ball r={0.45} position={[0, 0, 0]} color={C.white} shadow={false} />
      <Ball r={0.35} position={[-0.45, -0.08, 0]} color={C.white} shadow={false} />
      <Ball r={0.38} position={[0.45, -0.05, 0.05]} color={C.white} shadow={false} />
      {Array.from({ length: Math.min(n, 8) }, (_, k) => (
        <Blob key={k} size={[0.14, 0.14, 0.14]} position={[-0.42 + k * 0.12, -0.42, 0.25]} color={C.violet} emissive={C.violet} glow={0.8} radius={0.04} />
      ))}
    </group>
  );
}

// ── Cámara y teclado (genéricos por escena) ─────────────

/** Lo que cada escena le dice a la cámara: dónde mirar, cómo encuadrar y por dónde se puede mover. */
export interface SceneConfig {
  /** Punto al que mira la cámara al abrir cada estación. */
  focus: Record<string, V3>;
  /** Desplazamiento cámara–objetivo por estación (si no, `focusOffset`). */
  focusOffsetFor?: Record<string, V3>;
  focusOffset: V3;
  /** Vista general: hacia dónde mira, desde qué dirección y qué ancho (m) debe caber. */
  homeTarget: V3;
  homeDir: V3;
  homeMinDist: number;
  halfWidth: number;
  /** Límites del punto de mira al moverse con el teclado. */
  bounds: { x: [number, number]; z: [number, number] };
  panSpeed: number;
  orbit: { minAzimuth: number; maxAzimuth: number; minPolar: number; maxPolar: number; minDistance: number };
  /** Cuánto se desplaza la vista cuando el cajón tapa la derecha. */
  drawerShift: number;
  shadowExtent: number;
  fog: [number, number];
}

/** Segundos que le quedan a la animación automática de la cámara. Si el jugador mueve la cámara, se corta. */
export const rigAnim = { left: 0 };

/** Vista isométrica de pixel art (2:1): 45° en horizontal y 30° de elevación. La cámara nunca gira. */
export const ISO_DIR = new THREE.Vector3(Math.cos(Math.PI / 6) * Math.SQRT1_2, Math.sin(Math.PI / 6), Math.cos(Math.PI / 6) * Math.SQRT1_2);
/** Distancia fija cámara–punto de mira (con cámara ortográfica solo sirve para no recortar la escena). */
export const ISO_DIST = 60;

/** Zoom (px CSS por metro) para que una caja del mundo quepa entera en pantalla. */
function fitZoom(box: { x: [number, number]; y: [number, number]; z: [number, number] }, center: THREE.Vector3, w: number, h: number): number {
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), ISO_DIR).normalize();
  const up = new THREE.Vector3().crossVectors(ISO_DIR, right).normalize();
  let ex = 0.1;
  let ey = 0.1;
  for (const x of box.x) for (const y of box.y) for (const z of box.z) {
    const v = new THREE.Vector3(x, y, z).sub(center);
    ex = Math.max(ex, Math.abs(v.dot(right)));
    ey = Math.max(ey, Math.abs(v.dot(up)));
  }
  return Math.min(w / (2 * ex), h / (2 * ey));
}

/** Lleva la cámara hacia la estación abierta y la devuelve al cerrar. Ortográfica: acercarse es cambiar el zoom. */
export function CameraRig({ cfg, selected, glance, mobile }: { cfg: SceneConfig; selected: string | null; glance: string | null; mobile: boolean }) {
  const { camera, controls, size } = useThree() as unknown as { camera: THREE.OrthographicCamera; controls: OrbitControlsImpl | null; size: { width: number; height: number } };
  // Vista general: que quepa toda la escena (los límites de paseo más un margen).
  const home = useMemo(() => {
    const target = new THREE.Vector3(...cfg.homeTarget);
    const m = 0.4;
    const box = { x: [cfg.bounds.x[0] - m, cfg.bounds.x[1] + m] as [number, number], y: [0, 2] as [number, number], z: [cfg.bounds.z[0] - m, cfg.bounds.z[1] + m] as [number, number] };
    const zoom = fitZoom(box, target, size.width, size.height);
    return { target, zoom };
  }, [cfg, size.width, size.height]);
  const focus = glance ?? selected;
  useEffect(() => {
    rigAnim.left = 1.4;
    if (controls) {
      controls.minZoom = home.zoom * 0.7;
      controls.maxZoom = home.zoom * 5;
    }
  }, [focus, home, controls]);
  useFrame((_, dt) => {
    if (!controls || rigAnim.left <= 0) return;
    rigAnim.left -= dt;
    const f = cfg.focus[focus ?? ''];
    const target = f ? new THREE.Vector3(...f) : home.target.clone();
    // Encuadre de cada estación: lo que veía la antigua cámara en perspectiva (fov 34°) a esa distancia.
    const len = new THREE.Vector3(...((focus ? cfg.focusOffsetFor?.[focus] : undefined) ?? cfg.focusOffset)).length() * (mobile ? 1.5 : 1);
    const zoom = f ? Math.min(home.zoom * 5, size.height / 2 / (len * Math.tan(THREE.MathUtils.degToRad(17)))) : home.zoom;
    if (f && selected) {
      if (mobile) {
        // El cajón tapa la mitad de abajo: bajamos el punto de mira para que el objeto quede arriba.
        target.y -= (size.height * 0.25) / zoom;
      } else {
        // El cajón tapa la derecha: desplazamos la vista en la horizontal de pantalla para que el objeto quede a la izquierda.
        const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), ISO_DIR).normalize();
        target.addScaledVector(right, 220 / zoom);
      }
    }
    const k = Math.min(1, dt * 4);
    controls.target.lerp(target, k);
    camera.position.copy(controls.target).addScaledVector(ISO_DIR, ISO_DIST);
    camera.zoom += (zoom - camera.zoom) * k;
    camera.updateProjectionMatrix();
    controls.update();
  });
  return null;
}

// Flechas y WASD (por posición física de la tecla, vale también en teclados AZERTY).
const PAN_KEYS: Record<string, string> = {
  ArrowUp: 'ArrowUp',
  ArrowDown: 'ArrowDown',
  ArrowLeft: 'ArrowLeft',
  ArrowRight: 'ArrowRight',
  KeyW: 'ArrowUp',
  KeyS: 'ArrowDown',
  KeyA: 'ArrowLeft',
  KeyD: 'ArrowRight',
};

/** Flechas y WASD: desplazan la cámara por el suelo (relativo a hacia dónde mira), sin salirse de la escena. */
export function KeyboardPan({ cfg }: { cfg: SceneConfig }) {
  const { camera, controls } = useThree() as unknown as { camera: THREE.PerspectiveCamera; controls: OrbitControlsImpl | null };
  const keys = useRef(new Set<string>());
  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    };
    const down = (e: KeyboardEvent) => {
      const dir = PAN_KEYS[e.code];
      if (!dir || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      keys.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    const clear = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, []);
  // El ratón (arrastrar con el botón derecho) también corta la animación automática.
  useEffect(() => {
    if (!controls) return;
    const stop = () => {
      rigAnim.left = 0;
    };
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [controls]);
  const fwd = useMemo(() => new THREE.Vector3(), []);
  const right = useMemo(() => new THREE.Vector3(), []);
  const want = useMemo(() => new THREE.Vector3(), []);
  const vel = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, rawDt) => {
    if (!controls) return;
    const dt = Math.min(rawDt, 0.1); // con pocos FPS no debe ir a cámara lenta
    const k = keys.current;
    // Direcciones sobre el suelo según hacia dónde mira la cámara.
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    fwd.normalize();
    right.crossVectors(fwd, camera.up).normalize();
    want.set(0, 0, 0);
    for (const code of k) {
      const d = PAN_KEYS[code];
      if (d === 'ArrowUp') want.add(fwd);
      else if (d === 'ArrowDown') want.sub(fwd);
      else if (d === 'ArrowRight') want.add(right);
      else if (d === 'ArrowLeft') want.sub(right);
    }
    if (want.lengthSq() > 0) {
      rigAnim.left = 0;
      // Más rápido cuanto más lejos está la cámara: de lejos se recorre la escena en un par de segundos.
      // Más rápido cuanto más se ve: de lejos se recorre la escena en un par de segundos.
      const seen = window.innerWidth / Math.max(1, (camera as unknown as THREE.OrthographicCamera).zoom);
      want.normalize().multiplyScalar(Math.max(cfg.panSpeed, seen * 0.35));
    }
    // Arranca y frena con suavidad en vez de a golpes.
    vel.lerp(want, Math.min(1, dt * 12));
    if (vel.lengthSq() < 1e-4 && want.lengthSq() === 0) vel.set(0, 0, 0);
    const t = controls.target;
    const mx = vel.x * dt;
    const mz = vel.z * dt;
    // Que el punto de mira no salga de la escena (vale también para el arrastre con el ratón).
    const nx = THREE.MathUtils.clamp(t.x + mx, cfg.bounds.x[0], cfg.bounds.x[1]);
    const nz = THREE.MathUtils.clamp(t.z + mz, cfg.bounds.z[0], cfg.bounds.z[1]);
    const dx = nx - t.x;
    const dz = nz - t.z;
    if (dx === 0 && dz === 0) return;
    t.x += dx;
    t.z += dz;
    camera.position.x += dx;
    camera.position.z += dz;
    controls.update();
  });
  return null;
}

/** Glance: cuando compras algo, la cámara echa un vistazo a dónde ha aparecido. */
export function useGlanceOn(watch: Record<string, number>): string | null {
  const [glance, setGlance] = useState<string | null>(null);
  const prev = useRef(watch);
  const sig = Object.values(watch).join('|');
  useEffect(() => {
    const p = prev.current;
    prev.current = watch;
    const hit = Object.keys(watch).find((k) => k in p && watch[k] > p[k]);
    if (!hit) return;
    setGlance(hit);
    const t = setTimeout(() => setGlance(null), 2200);
    return () => clearTimeout(t);
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  return glance;
}

export function useMobile(): boolean {
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);
  useEffect(() => {
    const r = () => setMobile(window.innerWidth < 768);
    window.addEventListener('resize', r);
    return () => window.removeEventListener('resize', r);
  }, []);
  return mobile;
}
