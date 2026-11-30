// Guías del juego: la inicial (de qué va y cómo empezar) y una por cada fase nueva, con ilustraciones en
// pixel art. La inicial sale la primera vez; la de cada fase, al entrar en ella. El botón "?" abre la de la
// fase actual, con pestañas para repasar las anteriores. Mientras hay una guía abierta, el juego se pausa.
import { useEffect, useRef, useState } from 'react';
import { makeSprite, type Px } from '../../world2d/raster';
import { Btn } from '../kit';
import { useGame } from '../store';
import { ART } from './art';
import { GUIDES } from './steps';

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

/** ¿Hay guía para esta fase? */
export const hasGuide = (phase: number) => phase in GUIDES;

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

export function Guide({ phase, maxPhase = phase, cta, onClose }: { phase: number; maxPhase?: number; cta: string; onClose: (start: boolean) => void }) {
  const [g, setG] = useState(phase);
  const [i, setI] = useState(0);
  const setSpeed = useGame((x) => x.setSpeed);
  const buttons = useRef<HTMLDivElement>(null);
  const guide = GUIDES[g] ?? GUIDES[0];
  const steps = guide.steps;
  const step = steps[Math.min(i, steps.length - 1)];
  const last = i >= steps.length - 1;
  const tabs = Object.keys(GUIDES)
    .map(Number)
    .filter((k) => k <= maxPhase);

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

  // Teclado: flechas para pasar, Esc para cerrar. Se captura antes que la cámara del mundo.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setI((v) => Math.min(steps.length - 1, v + 1));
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
    const bs = buttons.current?.querySelectorAll('button');
    bs?.[bs.length - 1]?.focus();
  }, [i, g]);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-labelledby="guide-title">
      <div className="fade-in bg-panel border-2 border-amber shadow-[inset_0_0_0_2px_#54371f,6px_6px_0_#000] w-full max-w-lg max-h-[92dvh] overflow-y-auto flex flex-col">
        <div className="flex items-center justify-between gap-2 px-4 pt-3">
          {tabs.length > 1 ? (
            <div className="flex gap-1.5 flex-wrap" role="tablist" aria-label="Guías">
              {tabs.map((k) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={k === g}
                  onClick={() => {
                    setG(k);
                    setI(0);
                  }}
                  className={`font-pixel text-[13px] px-2 py-0.5 border-2 cursor-pointer ${k === g ? 'bg-amber text-[#1a1306] border-amber' : 'bg-transparent text-muted border-line-2 hover:text-amber'}`}
                >
                  {GUIDES[k].name}
                </button>
              ))}
            </div>
          ) : (
            <span className="font-pixel text-[13px] text-muted">
              {i + 1} / {steps.length}
            </span>
          )}
          <button type="button" onClick={() => close(false)} className="font-pixel text-[13px] text-muted hover:text-amber bg-transparent border-0 cursor-pointer p-1">
            {last ? 'Cerrar' : 'Saltar'}
          </button>
        </div>
        <div className="grid place-items-center h-[196px] mx-4 mt-2 border-2 border-line bg-[#22304a]" key={`${g}|${step.art}`}>
          <PixelArt draw={ART[step.art]} label={step.alt} />
        </div>
        <div className="px-4 pt-3 pb-4 flex flex-col gap-2.5 text-[15px]">
          <h2 id="guide-title" className="m-0 font-pixel text-lg font-normal text-amber">
            {step.title}
          </h2>
          <div className="flex flex-col gap-2 min-h-[150px]">{step.body}</div>
          {/* Puntos de progreso: también sirven para saltar a un paso. */}
          <div className="flex justify-center items-center gap-2 py-1" aria-label="Pasos">
            {steps.map((st, k) => (
              <button
                key={st.title}
                type="button"
                aria-current={k === i ? 'step' : undefined}
                aria-label={`Paso ${k + 1}: ${st.title}`}
                onClick={() => setI(k)}
                className={`w-3.5 h-3.5 border-2 cursor-pointer p-0 ${k === i ? 'bg-amber border-amber' : k < i ? 'bg-line-2 border-line-2' : 'bg-transparent border-line-2'}`}
              />
            ))}
          </div>
          <div className="flex gap-2" ref={buttons}>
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
