// Cartel publicitario del producto delante de la puerta del garaje.
// Muestra el nicho elegido con un adorno de plastilina, y las bombillas del marco se encienden según los usuarios.
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { NicheId } from '../engine/state';
import { NICHES } from '../content/text';
import { Arc, Ball, Blob, Disc, Pill, clay } from './clay';

type V3 = [number, number, number];

const W = 2.3; // ancho del cartel
const H = 1.3; // alto del cartel
const BOARD_Y = 1.75; // centro del cartel

const THEME: Record<NicheId | 'none', { bg: string; ink: string; accent: string }> = {
  astrologers: { bg: '#2b2350', ink: '#ffe08a', accent: '#b98cf0' },
  dentists: { bg: '#e8f6f4', ink: '#2a8f84', accent: '#5fd3bc' },
  lawyers: { bg: '#f3ead8', ink: '#7a2f2a', accent: '#c8925a' },
  marketing: { bg: '#ff6fa8', ink: '#ffffff', accent: '#2e2a3a' },
  none: { bg: '#e9e2d4', ink: '#6d5a8e', accent: '#9b8f94' },
};

/** Texto del cartel pintado en un canvas (sin fuentes externas). */
function useSignTexture(niche: NicheId | null) {
  return useMemo(() => {
    const t = THEME[niche ?? 'none'];
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 580;
    const g = c.getContext('2d')!;
    g.fillStyle = t.bg;
    g.fillRect(0, 0, c.width, c.height);
    // Manchas de pintura para que no parezca impreso.
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},0.04)`;
      g.beginPath();
      g.ellipse(rnd() * c.width, rnd() * c.height, 20 + rnd() * 80, 10 + rnd() * 40, rnd() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const font = (px: number, w = 800) => `${w} ${px}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
    if (!niche) {
      g.fillStyle = t.ink;
      g.font = font(110);
      g.fillText('PRÓXIMAMENTE', c.width / 2, c.height / 2 - 30);
      g.font = font(52, 600);
      g.fillText('un producto que lo cambiará todo', c.width / 2, c.height / 2 + 70);
    } else {
      const { label, blurb } = NICHES[niche];
      const [brand, ...rest] = label.split(' ');
      // Marca grande con sombra de rotulador.
      g.font = font(150, 900);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillText(brand, c.width / 2 + 6, 150 + 6);
      g.fillStyle = t.ink;
      g.fillText(brand, c.width / 2, 150);
      const sub = rest.join(' ');
      let subSize = 84;
      g.font = font(subSize, 800);
      while (g.measureText(sub).width > c.width - 100 && subSize > 40) {
        subSize -= 4;
        g.font = font(subSize, 800);
      }
      g.fillStyle = t.accent;
      g.fillText(sub, c.width / 2, 285);
      // Eslogan en una cinta.
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(60, 380, c.width - 120, 110);
      g.font = `italic ${font(46, 600)}`;
      g.fillStyle = niche === 'marketing' ? '#ffffff' : t.ink;
      let size = 46;
      while (g.measureText(blurb).width > c.width - 160 && size > 24) {
        size -= 2;
        g.font = `italic ${font(size, 600)}`;
      }
      g.fillText(blurb, c.width / 2, 435);
      if (niche === 'astrologers') {
        // Estrellitas pintadas.
        g.fillStyle = t.ink;
        for (let i = 0; i < 18; i++) {
          const x = rnd() * c.width;
          const y = rnd() < 0.5 ? 20 + rnd() * 50 : 520 + rnd() * 45;
          g.beginPath();
          g.arc(x, y, 2 + rnd() * 4, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, [niche]);
}

/** Estrella de plastilina extruida. */
function Star({ r, position, rotation, color, glow = 0 }: { r: number; position: V3; rotation?: V3; color: string; glow?: number }) {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const rr = i % 2 ? r * 0.45 : r;
      if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: r * 0.25, bevelEnabled: true, bevelSize: r * 0.12, bevelThickness: r * 0.12, bevelSegments: 3 });
    g.center();
    return g;
  }, [r]);
  const mat = useMemo(() => clay(color, glow ? color : undefined, glow), [color, glow]);
  return <mesh geometry={geo} material={mat} position={position} rotation={rotation} castShadow />;
}

/** Adorno de plastilina sobre el cartel, según el nicho. */
function Topper({ niche }: { niche: NicheId }) {
  const spin = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (spin.current) spin.current.rotation.y = Math.sin(clock.elapsedTime * 0.8) * 0.35;
  });
  const top = BOARD_Y + H / 2 + 0.05;
  switch (niche) {
    case 'astrologers':
      return (
        <group>
          {/* Bola de cristal en su peana */}
          <group ref={spin} position={[0.55, top, 0]}>
            <Disc r={0.2} h={0.1} position={[0, 0.05, 0]} color="#9a6a3e" />
            <Ball r={0.27} position={[0, 0.36, 0]} color="#b98cf0" />
            <Ball r={0.07} position={[-0.09, 0.47, 0.18]} color="#ffffff" shadow={false} vary={false} />
            <Star r={0.07} position={[0.05, 0.34, 0.25]} color="#ffe08a" glow={0.6} />
          </group>
          {/* Luna creciente */}
          <Arc r={0.24} tube={0.085} arc={Math.PI * 1.25} position={[-0.6, top + 0.35, 0]} rotation={[0, 0, Math.PI * 0.55]} color="#ffe08a" />
          <Star r={0.12} position={[-0.15, top + 0.28, 0.02]} rotation={[0, 0, 0.2]} color="#ffe08a" glow={0.4} />
          <Star r={0.08} position={[-0.95, top + 0.12, 0.02]} rotation={[0, 0, -0.3]} color="#ffffff" glow={0.4} />
          <Star r={0.06} position={[0.05, top + 0.55, 0.02]} color="#ffffff" glow={0.4} />
        </group>
      );
    case 'dentists':
      return (
        <group ref={spin} position={[0, top, 0]}>
          {/* Muela sonriente */}
          <Ball r={0.3} position={[0, 0.48, 0]} scale={[1.1, 0.85, 0.8]} color="#ffffff" />
          <Pill r={0.11} length={0.18} position={[-0.15, 0.2, 0]} rotation={[0, 0, 0.2]} color="#ffffff" />
          <Pill r={0.11} length={0.18} position={[0.15, 0.2, 0]} rotation={[0, 0, -0.2]} color="#ffffff" />
          <Ball r={0.03} position={[-0.09, 0.53, 0.23]} color="#2e2a3a" shadow={false} vary={false} />
          <Ball r={0.03} position={[0.09, 0.53, 0.23]} color="#2e2a3a" shadow={false} vary={false} />
          <Arc r={0.06} tube={0.015} arc={Math.PI * 0.8} position={[0, 0.44, 0.235]} rotation={[0, 0, Math.PI * 1.1]} color="#2e2a3a" />
          <Star r={0.09} position={[0.42, 0.7, 0]} color="#5fd3bc" glow={0.6} />
        </group>
      );
    case 'lawyers':
      return (
        <group ref={spin} position={[0, top, 0]}>
          {/* Balanza de la justicia */}
          <Disc r={0.2} h={0.08} position={[0, 0.04, 0]} color="#9a6a3e" />
          <Pill r={0.04} length={0.6} position={[0, 0.4, 0]} color="#c8925a" />
          <Pill r={0.035} length={0.8} position={[0, 0.72, 0]} rotation={[0, 0, Math.PI / 2 + 0.12]} color="#c8925a" />
          {[-0.42, 0.42].map((x, k) => (
            <group key={x} position={[x, 0.72 + (k ? -0.05 : 0.05) - 0.3, 0]}>
              <Pill r={0.012} length={0.25} position={[0, 0.17, 0]} color="#7a2f2a" />
              <Disc r={0.16} h={0.04} position={[0, 0, 0]} color="#c8925a" />
            </group>
          ))}
          <Ball r={0.06} position={[0, 0.82, 0]} color="#f5a623" />
        </group>
      );
    case 'marketing':
      return (
        <group ref={spin} position={[0, top + 0.35, 0]}>
          {/* Megáfono gritando */}
          <mesh rotation={[0, 0, Math.PI / 2]} material={clay('#f5a623')} castShadow>
            <cylinderGeometry args={[0.1, 0.3, 0.6, 20, 1, true]} />
          </mesh>
          <Disc r={0.11} h={0.06} position={[-0.32, 0, 0]} rotation={[0, 0, Math.PI / 2]} color="#e2574c" />
          <Pill r={0.045} length={0.18} position={[-0.12, -0.2, 0]} color="#2e2a3a" />
          {[0.18, 0.3, 0.42].map((r, k) => (
            <Arc key={k} r={r} tube={0.025} arc={Math.PI * 0.5} position={[0.32, 0, 0]} rotation={[0, 0, -Math.PI * 0.25]} color="#ffffff" />
          ))}
        </group>
      );
  }
}

/** Bombillas alrededor del marco: se encienden según los usuarios y hacen persecución cuando están todas. */
function Bulbs({ users }: { users: number }) {
  const N = 18;
  const lit = Math.min(N, Math.ceil((N * Math.log10(users + 1)) / 3)); // 1000 usuarios = todas
  const on = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffcf6a', emissiveIntensity: 2.2 }), []);
  const off = useMemo(() => clay('#6d6578'), []);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const pos = useMemo(() => {
    // Recorre el perímetro del marco.
    const pts: V3[] = [];
    const per = 2 * (W + H);
    for (let i = 0; i < N; i++) {
      let d = (i / N) * per;
      let p: V3;
      if (d < W) p = [-W / 2 + d, H / 2, 0];
      else if ((d -= W) < H) p = [W / 2, H / 2 - d, 0];
      else if ((d -= H) < W) p = [W / 2 - d, -H / 2, 0];
      else p = [-W / 2, -H / 2 + (d - W), 0];
      pts.push([p[0] * 1.04, p[1] * 1.08, 0.15]);
    }
    return pts;
  }, []);
  useFrame(({ clock }) => {
    const step = Math.floor(clock.elapsedTime * 6);
    refs.current.forEach((m, i) => {
      if (!m) return;
      if (i >= lit) m.material = off;
      else m.material = lit === N && (i + step) % 3 === 0 ? off : on;
    });
  });
  return (
    <group position={[0, BOARD_Y, 0]}>
      {pos.map((p, i) => (
        <mesh
          key={i}
          ref={(m) => {
            refs.current[i] = m;
          }}
          position={p}
          material={i < lit ? on : off}
        >
          <sphereGeometry args={[0.045, 10, 8]} />
        </mesh>
      ))}
    </group>
  );
}

export function ProductSign({ niche, users, position, rotY = 0 }: { niche: NicheId | null; users: number; position: V3; rotY?: number }) {
  const tex = useSignTexture(niche);
  const faceMat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }), [tex]);
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {/* Patas y travesaño */}
      <Blob size={[0.12, BOARD_Y, 0.12]} position={[-W / 2 + 0.25, BOARD_Y / 2, -0.05]} color="#9a6a3e" radius={0.04} />
      <Blob size={[0.12, BOARD_Y, 0.12]} position={[W / 2 - 0.25, BOARD_Y / 2, -0.05]} color="#9a6a3e" radius={0.04} />
      <Blob size={[W - 0.4, 0.08, 0.08]} position={[0, 0.5, -0.05]} color="#9a6a3e" radius={0.03} />
      {/* Marco y lámina */}
      <Blob size={[W + 0.16, H + 0.16, 0.12]} position={[0, BOARD_Y, 0]} color="#c8925a" radius={0.05} />
      {/* La lámina va algo separada: la plastilina del marco ondula y, pegada, se comía media cara del cartel. */}
      <mesh position={[0, BOARD_Y, 0.13]} material={faceMat}>
        <planeGeometry args={[W, H]} />
      </mesh>
      <Bulbs users={users} />
      {niche && <Topper niche={niche} />}
    </group>
  );
}
