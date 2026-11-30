// Lienzo 3D único, en pixel art: elige la escena según la fase (garaje o campus) y monta luces, cámara y controles.
import { OrbitControls } from '@react-three/drei';
import { MOUSE, TOUCH } from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import type { GameState } from '../engine/state';
import { CAMPUS, CampusScene, useCampusGlance } from './Campus3D';
import { CameraRig, ISO_DIR, ISO_DIST, KeyboardPan, useMobile, type SceneConfig } from './common';
import { PixelRenderer, usePixelSize } from './pixel';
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
        // Pixel art: el ángulo de cámara es fijo. Arrastrar (cualquier botón o un dedo) mueve · rueda o pellizco: zoom.
        enableRotate={false}
        enablePan
        screenSpacePanning={false}
        panSpeed={1.2}
        mouseButtons={{ LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }}
        touches={{ ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN }}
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
  const pixel = usePixelSize();
  const start = cfg.homeTarget.map((v, i) => v + ISO_DIR.getComponent(i) * ISO_DIST) as [number, number, number];
  return (
    <Canvas
      // Al cambiar de escena se monta un lienzo nuevo: cámara y sombras de cero.
      key={campus ? 'campus' : 'garage'}
      shadows="basic"
      // El lienzo ya va a baja resolución: cada píxel del mundo ocupa `pixel` px CSS y se amplía sin suavizar.
      dpr={1 / pixel}
      orthographic
      camera={{ position: start, zoom: 40, near: 1, far: 160 }}
      gl={{ antialias: false }}
      onPointerMissed={() => onSelect('')}
      style={{ touchAction: 'none', imageRendering: 'pixelated' }}
    >
      <color attach="background" args={[campus ? '#a9c7e0' : '#22304a']} />
      <hemisphereLight args={[campus ? '#fff4e0' : '#ffe9d0', campus ? '#5a6b4a' : '#5a4030', campus ? 1.1 : 0.9]} />
      <directionalLight
        position={campus ? [12, 22, 14] : [5, 9, 6]}
        intensity={campus ? 1.9 : 1.6}
        color="#fff1dc"
        castShadow
        shadow-mapSize={campus ? [1024, 1024] : [512, 512]}
        shadow-camera-left={-e}
        shadow-camera-right={e}
        shadow-camera-top={e}
        shadow-camera-bottom={-e}
        shadow-camera-far={80}
        shadow-bias={-0.0005}
      />
      <DevHandle />
      <PixelRenderer pixel={pixel} />
      {campus ? <CampusWorld s={s} selected={selected} onSelect={onSelect} mobile={mobile} /> : <GarageWorld s={s} selected={selected} onSelect={onSelect} mobile={mobile} />}
    </Canvas>
  );
}
