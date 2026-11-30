// Onboarding inicial: cinco pantallas que cuentan de qué va el juego y cómo empezar.
// Sale la primera vez (se recuerda en el navegador) y se puede volver a abrir con el botón "?".
// Mientras está abierto, el juego se pausa.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { B } from '../engine/balance';
import { money } from '../engine/format';
import { C, person, tree } from '../world2d/art';
import { box, proj } from '../world2d/iso';
import { textMask } from '../world2d/font';
import { makeSprite, rgb, type Px } from '../world2d/raster';
import { Btn } from './kit';
import { useGame } from './store';

const SEEN_KEY = 'ownai_onboarding_v1';

export function onboardingSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}
function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Sin almacenamiento (modo privado): saldrá otra vez, no pasa nada.
  }
}

// ── Ilustraciones en pixel art (mismo motor que el mundo 2D) ──

/** Pinta un dibujo de pixel art a escala entera, nítido. */
function PixelArt({ draw, label }: { draw: (p: Px) => void; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const sp = makeSprite(draw, { size: 256 });
    const dpr = window.devicePixelRatio || 1;
    // Cabe en 420 × 180 px CSS, con píxeles enteros.
    const n = Math.max(1, Math.floor(Math.min((420 * dpr) / sp.w, (180 * dpr) / sp.h)));
    c.width = sp.w * n;
    c.height = sp.h * n;
    c.style.width = `${(sp.w * n) / dpr}px`;
    c.style.height = `${(sp.h * n) / dpr}px`;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(sp.canvas, 0, 0, sp.w * n, sp.h * n);
  }, [draw]);
  return <canvas ref={ref} role="img" aria-label={label} style={{ imageRendering: 'pixelated' }} />;
}

function deskWithLaptop(p: Px, x: number, z: number, screen: string) {
  box(p, [x - 0.6, 0, z - 0.35], [x - 0.5, 0.7, z - 0.25], { color: C.woodDark, rim: false });
  box(p, [x + 0.5, 0, z - 0.35], [x + 0.6, 0.7, z - 0.25], { color: C.woodDark, rim: false });
  box(p, [x - 0.7, 0.7, z - 0.4], [x + 0.7, 0.8, z + 0.4], { color: C.wood });
  box(p, [x - 0.25, 0.8, z - 0.05], [x + 0.25, 0.83, z + 0.25], { color: '#4a4058', rim: false });
  box(p, [x - 0.25, 0.83, z + 0.22], [x + 0.25, 1.15, z + 0.25], { color: '#4a4058', left: () => screen });
}

const bubble = (p: Px, x: number, y: number, w: number, col: string, tail: 'l' | 'r') => {
  const c = rgb(col);
  p.rect(x + 1, y, w - 2, 7, c);
  p.rect(x, y + 1, w, 5, c);
  const ink = rgb('#2e2a3a');
  for (let i = 3; i < w - 3; i += 2) p.set(x + i, y + 3, ink);
  if (tail === 'l') p.rect(x + 2, y + 7, 2, 2, c);
  else p.rect(x + w - 4, y + 7, 2, 2, c);
};

const ART: Record<string, (p: Px) => void> = {
  // La fundadora en su garaje, con una idea.
  welcome: (p) => {
    box(p, [-2.2, -0.2, -1.4], [2.2, 0, 1.4], { color: C.floor, rim: false });
    box(p, [-2.2, 0, -1.6], [2.2, 2.0, -1.4], { color: C.wallBack, rim: false });
    tree(p, ...proj(1.6, 0, -0.9), 0.7);
    person(p, ...proj(-0.1, 0.42, -0.2), 1, 'front', 0);
    deskWithLaptop(p, -0.1, 0.4, C.blue);
    // Bombilla de la idea.
    const [ax, ay] = proj(-0.1, 2.0, -0.2);
    p.art(['.YYY.', 'YYYYY', 'YYwYY', '.YYY.', '.ggg.', '..g..'], { Y: rgb('#ffd34d'), w: rgb('#fff7d6'), g: rgb('#8d8aa0') }, ax - 2, ay - 6);
  },
  // Prompts que llegan y la fundadora tecleando.
  inbox: (p) => {
    person(p, ...proj(0, 0.42, -0.2), 4, 'front', 1);
    deskWithLaptop(p, 0, 0.4, C.amber);
    const [ax, ay] = proj(0, 1.4, 0);
    bubble(p, ax - 40, ay - 30, 22, C.white, 'r');
    bubble(p, ax + 14, ay - 38, 18, C.white, 'l');
    bubble(p, ax - 30, ay - 46, 16, C.white, 'r');
    bubble(p, ax + 20, ay - 20, 20, C.teal, 'l');
    p.art(['.ggg.', 'g.g.g', 'ggggg', 'g...g'], { g: rgb('#f5c542') }, ax + 30, ay - 6);
  },
  // Anotadores en la mesa plegable: la "IA" son personas.
  team: (p) => {
    for (let k = 0; k < 3; k++) person(p, ...proj(-1 + k * 1.0, 0.42, -0.3), 5 + k, 'front', k % 2);
    box(p, [-1.7, 0.7, -0.05], [1.7, 0.8, 0.6], { color: C.white });
    for (let k = 0; k < 3; k++) box(p, [-1.2 + k * 1.0, 0.8, 0.05], [-0.8 + k * 1.0, 1.05, 0.08], { color: '#5a5068' });
    // Cartel: "¿IA?" en la fuente de píxeles del mundo.
    const [ax, ay] = proj(0, 2.1, -0.3);
    const m = textMask('¿IA?');
    p.rect(ax - 9, ay - 8, 19, 9, rgb(C.pink));
    for (let v = 0; v < 5; v++) for (let u = 0; u < m.w; u++) if (m.on(u, v)) p.set(ax - 9 + Math.floor((19 - m.w) / 2) + u, ay - 6 + v, rgb('#ffffff'));
  },
  // La primera GPU y los inversores.
  gpu: (p) => {
    box(p, [-1.2, 0.7, -0.6], [1.2, 0.8, 0.6], { color: C.metal });
    box(p, [-0.5, 0.8, -0.25], [0.5, 1.05, 0.25], {
      color: '#3d3550',
      top: (x, _y, z) => (Math.min(Math.hypot(x + 0.24, z), Math.hypot(x - 0.24, z)) < 0.17 ? C.metal : '#4f4664'),
    });
    const [lx, ly] = proj(0.45, 0.92, 0.25);
    p.set(lx, ly, rgb(C.teal));
    for (const [x, z] of [
      [-1.1, -0.5],
      [1.0, -0.5],
      [-1.1, 0.4],
      [1.0, 0.4],
    ])
      box(p, [x, 0, z], [x + 0.1, 0.7, z + 0.1], { color: C.dark, rim: false });
    // Estrellitas de "esto es una IA de verdad".
    const [ax, ay] = proj(0, 1.6, 0);
    for (const [dx, dy] of [
      [-22, -6],
      [18, -12],
      [0, -20],
    ])
      p.art(['.y.', 'yyy', '.y.'], { y: rgb('#ffd34d') }, ax + dx, ay + dy);
  },
  // Las fases: garaje → oficina → centro de datos → ¿?
  phases: (p) => {
    const steps: [number, string, number][] = [
      [-3, C.wood, 0.6],
      [-1, OUTER, 1.0],
      [1, '#8d8aa0', 1.5],
      [3, '#ffd34d', 2.1],
    ];
    steps.forEach(([x, col, h]) => box(p, [x - 0.7, 0, -0.7], [x + 0.7, h, 0.7], { color: col }));
    const [ax, ay] = proj(3, 2.1, 0);
    p.art(['.ww.', 'w..w', '...w', '..w.', '....', '..w.'], { w: rgb('#2e2a3a') }, ax - 2, ay - 8);
  },
};
const OUTER = '#c98f6a';

// ── Contenido ────────────────────────────────────────────

interface Step {
  title: string;
  art: keyof typeof ART;
  alt: string;
  body: ReactNode;
}

const Key = ({ children }: { children: ReactNode }) => <span className="text-amber">{children}</span>;

const STEPS: Step[] = [
  {
    title: 'Bienvenida a OwnAI',
    art: 'welcome',
    alt: 'La fundadora en su garaje, con una bombilla encima',
    body: (
      <>
        <p className="m-0">Tienes un garaje, un portátil y una idea brillante: montar una empresa de inteligencia artificial.</p>
        <p className="m-0">El pequeño problema es que todavía no tienes inteligencia artificial.</p>
        <p className="m-0 text-muted">
          Tu objetivo: pasar del garaje a laboratorio frontera, tener contentos a los inversores con <Key>hype</Key> y decidir cómo acaba todo esto.
        </p>
      </>
    ),
  },
  {
    title: 'Fase 0: la IA eres tú',
    art: 'inbox',
    alt: 'La fundadora tecleando mientras llegan bocadillos de chat',
    body: (
      <>
        <p className="m-0">
          La gente manda preguntas a tu "IA". En realidad las contestas tú. Abre el <Key>Ordenador</Key>, entra en la <Key>Bandeja</Key> y pulsa{' '}
          <Key>Responder prompt</Key>: cada respuesta te da dinero y reputación.
        </p>
        <p className="m-0 text-muted">
          Cada prompt caduca a los {B.PROMPT_TTL} s y, si se te escapa, baja la reputación. Con el <Key>precio por prompt</Key> eliges entre cobrar más o que lleguen más.
        </p>
      </>
    ),
  },
  {
    title: 'Que trabajen otros',
    art: 'team',
    alt: 'Tres anotadores en una mesa con portátiles',
    body: (
      <>
        <p className="m-0">
          Contrata <Key>anotadores</Key>: responden por ti mientras tú haces cosas de CEO. Cobran cada segundo, aunque no haya trabajo. El <Key>marketing</Key> trae más prompts.
        </p>
        <p className="m-0 text-muted">
          Cuando hayas ganado {money(B.ANGEL_UNLOCK_EARNED)}, podrás hacer un pitch a <Key>inversores ángel</Key>. Pero con gente mirando, alguien podría descubrir que tu IA come
          bocadillos.
        </p>
      </>
    ),
  },
  {
    title: 'Tu primera GPU',
    art: 'gpu',
    alt: 'Una tarjeta gráfica sobre una mesa, con estrellitas',
    body: (
      <>
        <p className="m-0">
          Con {money(B.FIRST_GPU_COST)} compra una <Key>GPU de segunda mano</Key> en la mesa de GPUs. Ahí empieza lo serio, o casi:
        </p>
        <ul className="m-0 pl-5 flex flex-col gap-1 text-[13px]">
          <li>
            <Key>Fase 1 · Garaje:</Key> elige un nicho, entrena tu modelo y consigue usuarios de pago.
          </li>
          <li>
            <Key>Fase 2 · Scale-up:</Key> preentrena modelos, abre una API, vende por varios canales y sobrevive a la junta cada trimestre.
          </li>
          <li>
            <Key>Fase 3 · Laboratorio frontera:</Key> centros de datos, energía, chips propios y regulación. Tú decides el final.
          </li>
        </ul>
      </>
    ),
  },
  {
    title: 'Cómo se juega',
    art: 'phases',
    alt: 'Cuatro bloques cada vez más altos: garaje, oficina, centro de datos y una interrogación',
    body: (
      <ul className="m-0 pl-5 flex flex-col gap-1.5">
        <li>
          Pincha en los objetos de la escena o en los botones de abajo para abrir cada <Key>estación</Key>.
        </li>
        <li>
          Arriba tienes tu <Key>dinero</Key> y lo que ganas (o quemas) cada segundo.
        </li>
        <li>
          Las palabras <span className="underline decoration-dotted decoration-line-2 underline-offset-2">subrayadas con puntos</span> tienen explicación: pasa el ratón por
          encima o mantén pulsado.
        </li>
        <li>Arrastra para mover la vista y usa la rueda para acercarte. También valen las flechas y WASD.</li>
        <li className="text-muted">La partida se guarda sola. Puedes volver a ver esto con el botón ? de arriba.</li>
      </ul>
    ),
  },
];

// ── Componente ───────────────────────────────────────────

export function Onboarding({ onClose, cta = 'Abrir el ordenador' }: { onClose: (start: boolean) => void; cta?: string }) {
  const [i, setI] = useState(0);
  const setSpeed = useGame((x) => x.setSpeed);
  const primary = useRef<HTMLDivElement>(null);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;

  // El juego se pausa mientras se lee; al cerrar vuelve a la velocidad que tenía.
  useEffect(() => {
    const prev = useGame.getState().speed;
    setSpeed(0);
    return () => setSpeed(prev || 1);
  }, [setSpeed]);

  const close = (start: boolean) => {
    markSeen();
    onClose(start);
  };

  // Teclado: flechas para pasar, Esc para saltar. Se captura antes que la cámara del mundo.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setI((v) => Math.min(STEPS.length - 1, v + 1));
      else if (e.key === 'ArrowLeft') setI((v) => Math.max(0, v - 1));
      else if (e.key === 'Escape') close(false);
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const bs = primary.current?.querySelectorAll('button');
    bs?.[bs.length - 1]?.focus();
  }, [i]);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-labelledby="onb-title">
      <div className="fade-in bg-panel border-2 border-amber shadow-[inset_0_0_0_2px_#54371f,6px_6px_0_#000] w-full max-w-lg max-h-[92dvh] overflow-y-auto flex flex-col">
        <div className="flex items-center justify-between gap-2 px-4 pt-3">
          <span className="font-pixel text-[11px] text-muted">
            {i + 1} / {STEPS.length}
          </span>
          <button type="button" onClick={() => close(false)} className="font-pixel text-[11px] text-muted hover:text-amber bg-transparent border-0 cursor-pointer p-1">
            Saltar
          </button>
        </div>
        <div className="grid place-items-center h-[196px] mx-4 mt-2 border-2 border-line bg-[#22304a]" key={step.art}>
          <PixelArt draw={ART[step.art]} label={step.alt} />
        </div>
        <div className="px-4 pt-3 pb-4 flex flex-col gap-2.5 text-[14px]">
          <h2 id="onb-title" className="m-0 font-pixel text-lg font-normal text-amber">
            {step.title}
          </h2>
          <div className="flex flex-col gap-2 min-h-[140px]">{step.body}</div>
          {/* Puntos de progreso: también sirven para saltar a un paso. */}
          <div className="flex justify-center gap-2 py-1" role="tablist" aria-label="Pasos">
            {STEPS.map((st, k) => (
              <button
                key={st.title}
                type="button"
                role="tab"
                aria-selected={k === i}
                aria-label={`Paso ${k + 1}: ${st.title}`}
                onClick={() => setI(k)}
                className={`w-3 h-3 border-2 cursor-pointer p-0 ${k === i ? 'bg-amber border-amber' : k < i ? 'bg-line-2 border-line-2' : 'bg-transparent border-line-2'}`}
              />
            ))}
          </div>
          <div className="flex gap-2" ref={primary}>
            {i > 0 && (
              <Btn onClick={() => setI(i - 1)} className="flex-1">
                Atrás
              </Btn>
            )}
            <Btn primary onClick={() => (last ? close(true) : setI(i + 1))} className="flex-[2]">
              {last ? cta : 'Siguiente'}
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}
