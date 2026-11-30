// Pixel art isométrico: el mundo se pinta a baja resolución y se le pasa un filtro que dibuja contornos
// oscuros (saltos de profundidad) y una línea de luz en las aristas (cambios de normal), como un sprite a mano.
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';

/**
 * Tamaño de cada píxel del mundo en px CSS. Se cuenta en píxeles físicos de la pantalla para que cada píxel
 * del mundo ocupe un número entero de ellos (nítido, sin escalados raros): ~850–960 píxeles de ancho de lienzo.
 */
export function usePixelSize(): number {
  const calc = () => {
    if (typeof window === 'undefined') return 2;
    const dpr = window.devicePixelRatio || 1;
    const device = Math.max(1, Math.min(4, Math.round((window.innerWidth * dpr) / 900)));
    return device / dpr;
  };
  const [px, setPx] = useState(calc);
  useEffect(() => {
    const r = () => setPx(calc());
    window.addEventListener('resize', r);
    return () => window.removeEventListener('resize', r);
  }, []);
  return px;
}

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform sampler2D tNormal;
uniform vec2 res;
uniform float near;
uniform float far;
uniform vec3 outline;
varying vec2 vUv;

// Cámara ortográfica: la profundidad ya es lineal.
float depthAt(vec2 uv) { return near + texture2D(tDepth, uv).x * (far - near); }
vec3 normalAt(vec2 uv) { return texture2D(tNormal, uv).xyz * 2.0 - 1.0; }

void main() {
  vec2 px = 1.0 / res;
  vec4 col = texture2D(tColor, vUv);
  float d = depthAt(vUv);
  vec3 n = normalAt(vUv);
  vec2 offs[4];
  offs[0] = vec2(px.x, 0.0); offs[1] = vec2(-px.x, 0.0); offs[2] = vec2(0.0, px.y); offs[3] = vec2(0.0, -px.y);

  // Contorno: algún vecino queda bastante más lejos que este píxel (borde exterior de la figura).
  float depthEdge = 0.0;
  float normalEdge = 0.0;
  for (int i = 0; i < 4; i++) {
    float dn = depthAt(vUv + offs[i]);
    depthEdge += clamp(dn - d - 0.25, 0.0, 1.0);
    // Arista: cambia la normal sin salto de profundidad grande y el vecino no está por delante.
    vec3 nn = normalAt(vUv + offs[i]);
    float bias = step(-0.05, dn - d);
    normalEdge += (1.0 - dot(n, nn)) * bias;
  }

  vec3 c = col.rgb;
  if (d < far * 0.999 && depthEdge > 0.0) {
    c = mix(c, outline, 0.75);
  } else if (normalEdge > 0.35) {
    c = c * 1.22 + 0.03;
  }
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}
`;

/**
 * Toma el control del render (prioridad 1): escena → color+profundidad, escena con normales → normales,
 * y un cuadro a pantalla completa que las combina. Antes de pintar, encaja cámara y zoom en la rejilla de
 * píxeles para que nada "tiemble" al moverse.
 */
export function PixelRenderer({ pixel, outline = '#2a1a1e' }: { pixel: number; outline?: string }) {
  const { gl, scene, camera, size } = useThree();
  const res = useMemo(() => {
    const color = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, colorSpace: THREE.SRGBColorSpace });
    color.depthTexture = new THREE.DepthTexture(1, 1);
    const normal = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const normalMat = new THREE.MeshNormalMaterial();
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        tColor: { value: color.texture },
        tDepth: { value: color.depthTexture },
        tNormal: { value: normal.texture },
        res: { value: new THREE.Vector2(1, 1) },
        near: { value: 0.1 },
        far: { value: 200 },
        outline: { value: new THREE.Color(outline) },
      },
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    const post = new THREE.Scene();
    post.add(quad);
    return { color, normal, normalMat, mat, post, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
  }, [outline]);

  useEffect(() => {
    const w = Math.max(1, Math.round(size.width / pixel));
    const h = Math.max(1, Math.round(size.height / pixel));
    res.color.setSize(w, h);
    res.normal.setSize(w, h);
    res.mat.uniforms.res.value.set(w, h);
  }, [res, size.width, size.height, pixel]);

  useEffect(
    () => () => {
      res.color.dispose();
      res.normal.dispose();
      res.normalMat.dispose();
      res.mat.dispose();
    },
    [res],
  );

  const right = useMemo(() => new THREE.Vector3(), []);
  const up = useMemo(() => new THREE.Vector3(), []);
  const saved = useMemo(() => new THREE.Vector3(), []);
  const clear = useMemo(() => new THREE.Color(), []);

  useFrame(() => {
    const cam = camera as THREE.OrthographicCamera;
    // Zoom en escalones enteros: cada metro ocupa un número exacto de píxeles del mundo.
    const zoom = cam.zoom;
    cam.zoom = Math.max(pixel, Math.round(zoom / pixel) * pixel);
    cam.updateProjectionMatrix();
    // Encaja la posición en la rejilla de píxeles (en el plano de la pantalla).
    saved.copy(cam.position);
    cam.updateMatrixWorld();
    right.setFromMatrixColumn(cam.matrixWorld, 0);
    up.setFromMatrixColumn(cam.matrixWorld, 1);
    const unit = pixel / cam.zoom;
    const pr = cam.position.dot(right);
    const pu = cam.position.dot(up);
    cam.position.addScaledVector(right, Math.round(pr / unit) * unit - pr).addScaledVector(up, Math.round(pu / unit) * unit - pu);
    cam.updateMatrixWorld();

    res.mat.uniforms.near.value = cam.near;
    res.mat.uniforms.far.value = cam.far;

    gl.setRenderTarget(res.color);
    gl.render(scene, cam);

    // Normales: sin fondo, sin niebla y sin recalcular sombras.
    const bg = scene.background;
    const fog = scene.fog;
    scene.background = null;
    scene.fog = null;
    scene.overrideMaterial = res.normalMat;
    const auto = gl.shadowMap.autoUpdate;
    gl.shadowMap.autoUpdate = false;
    gl.getClearColor(clear);
    const alpha = gl.getClearAlpha();
    gl.setRenderTarget(res.normal);
    gl.setClearColor(0x8080ff, 1);
    gl.clear();
    gl.setClearColor(clear, alpha);
    gl.render(scene, cam);
    gl.shadowMap.autoUpdate = auto;
    scene.overrideMaterial = null;
    scene.background = bg;
    scene.fog = fog;

    gl.setRenderTarget(null);
    gl.render(res.post, res.cam);

    cam.position.copy(saved);
    cam.zoom = zoom;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }, 1);
  return null;
}
