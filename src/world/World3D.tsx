// Lienzo 3D único: elige la escena de plastilina según la fase (garaje o campus) y monta luces, cámara y controles.
import { OrbitControls } from '@react-three/drei';
import { MOUSE, TOUCH } from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import type { GameState } from '../engine/state';
import { CAMPUS, CampusScene, useCampusGlance } from './Campus3D';
import { CameraRig, KeyboardPan, useMobile, type SceneConfig } from './common';
import { GARAGE, GarageScene, useGarageGlance } from './Garage3D';

/** En desarrollo, deja el renderizador a mano para medir (window.__r3f.gl.info). */
function DevHandle() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __r3f: unknown }).__r3f = { gl, scene, camera };
  }, [gl, scene, camera]);
  return null;
}

function Rig({ cfg, glance, selected, mobile }: { cfg: SceneConfig; glance: string | null; selected: string | null; mobile: boolean }) {
  return (
    <>
      <OrbitControls
        makeDefault
        // Botón izquierdo: girar · derecho: mover · rueda: zoom. En móvil, dos dedos mueven y hacen zoom.
        enablePan
        screenSpacePanning={false}
        panSpeed={1.2}
        mouseButtons={{ LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }}
        touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }}
        minDistance={cfg.orbit.minDistance}
        minPolarAngle={cfg.orbit.minPolar}
        maxPolarAngle={cfg.orbit.maxPolar}
        minAzimuthAngle={cfg.orbit.minAzimuth}
        maxAzimuthAngle={cfg.orbit.maxAzimuth}
        target={cfg.homeTarget}
      />
      <CameraRig cfg={cfg} selected={selected} glance={glance} mobile={mobile} />
      <KeyboardPan cfg={cfg} />
    </>
  );
}

function GarageWorld({ s, selected, onSelect, mobile }: { s: GameState; selected: string | null; onSelect: (id: string) => void; mobile: boolean }) {
  const glance = useGarageGlance(s);
  return (
    <>
      <GarageScene s={s} onSelect={onSelect} />
      <Rig cfg={GARAGE} glance={glance} selected={selected} mobile={mobile} />
    </>
  );
}

function CampusWorld({ s, selected, onSelect, mobile }: { s: GameState; selected: string | null; onSelect: (id: string) => void; mobile: boolean }) {
  const glance = useCampusGlance(s);
  return (
    <>
      <CampusScene s={s} onSelect={onSelect} />
      <Rig cfg={CAMPUS} glance={glance} selected={selected} mobile={mobile} />
    </>
  );
}

export default function World3D({ s, selected, onSelect }: { s: GameState; selected: string | null; onSelect: (id: string) => void }) {
  const mobile = useMobile();
  const campus = s.phase >= 2;
  const cfg = campus ? CAMPUS : GARAGE;
  const e = cfg.shadowExtent;
  const start = cfg.homeDir.map((v, i) => v * (campus ? 30 : 13) + cfg.homeTarget[i]) as [number, number, number];
  return (
    <Canvas
      // Al cambiar de escena se monta un lienzo nuevo: cámara y sombras de cero.
      key={campus ? 'campus' : 'garage'}
      shadows
      dpr={[1, campus ? 1.5 : 1.75]}
      camera={{ position: start, fov: 34, near: 0.1, far: 200 }}
      gl={{ antialias: true }}
      onPointerMissed={() => onSelect('')}
      style={{ touchAction: 'none' }}
    >
      <color attach="background" args={[campus ? '#a9c7e0' : '#1b1726']} />
      <fog attach="fog" args={[campus ? '#a9c7e0' : '#1b1726', cfg.fog[0], cfg.fog[1]]} />
      <hemisphereLight args={[campus ? '#fff4e0' : '#ffe9d0', campus ? '#5a6b4a' : '#3a2f55', campus ? 1.1 : 0.9]} />
      <directionalLight
        position={campus ? [12, 22, 14] : [5, 9, 6]}
        intensity={campus ? 1.9 : 1.6}
        color="#fff1dc"
        castShadow
        shadow-mapSize={campus ? [2048, 2048] : [1024, 1024]}
        shadow-camera-left={-e}
        shadow-camera-right={e}
        shadow-camera-top={e}
        shadow-camera-bottom={-e}
        shadow-camera-far={80}
        shadow-radius={6}
        shadow-bias={-0.0005}
      />
      <DevHandle />
      {campus ? <CampusWorld s={s} selected={selected} onSelect={onSelect} mobile={mobile} /> : <GarageWorld s={s} selected={selected} onSelect={onSelect} mobile={mobile} />}
    </Canvas>
  );
}
