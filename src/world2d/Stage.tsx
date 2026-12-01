// Escenario del motor 2D: pinta una escena en un lienzo del tamaño de la pantalla, con escala entera
// (cada píxel del dibujo ocupa N×N píxeles físicos), cámara que se arrastra, flechas/WASD, rueda para
// acercar por escalones, foco en la estación abierta y clics píxel a píxel.
import { useEffect, useRef, useState } from 'react';
import type { GameState } from '../engine/state';
import { proj } from './iso';
import { hilite, type Draw, type SceneDef } from './kit';

const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
};

export function Stage({ def, s, selected, onSelect }: { def: SceneDef; s: GameState; selected: string | null; onSelect: (id: string) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const live = useRef({ s, selected, def });
  live.current = { s, selected, def };
  const drawn = useRef<{ d: Draw; x: number; y: number }[]>([]);
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const hover = useRef<string | null>(null);

  // Cámara: punto de la escena (en píxeles del dibujo) que va al centro del hueco visible, y escala.
  const cam = useRef({ x: 0, y: 0, tx: 0, ty: 0, n: 0, userZoom: 0, follow: true, w: 1, h: 1, dpr: 1 });
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
  const keys = useRef(new Set<string>());

  const bg = def.background();
  const bounds = { x0: bg.dx, y0: bg.dy, x1: bg.dx + bg.w, y1: bg.dy + bg.h };

  /** Escala base: la mayor que deja ver la escena entera, pero nunca menos de 2 píxeles físicos. */
  const baseN = () => {
    const c = cam.current;
    const fit = Math.floor(Math.min((c.w * c.dpr) / (bounds.x1 - bounds.x0), (c.h * c.dpr) / (bounds.y1 - bounds.y0)));
    return Math.max(2, fit);
  };

  /** Hueco visible (el cajón tapa la derecha en escritorio y la parte de abajo en móvil). */
  const view = () => {
    const c = cam.current;
    const mobile = c.w < 768;
    const sel = live.current.selected;
    return { w: sel && !mobile ? c.w - 440 : c.w, h: sel && mobile ? c.h * 0.38 : c.h };
  };

  // Al cambiar de estación: la vista vuelve a seguirla (o a la vista general) y se acerca un escalón.
  useEffect(() => {
    const c = cam.current;
    c.follow = true;
    c.userZoom = 0;
  }, [selected, def.id]);

  useEffect(() => {
    const el = wrap.current;
    const canvas = cv.current;
    if (!el || !canvas) return;
    const c = cam.current;
    const resize = () => {
      c.w = el.clientWidth;
      c.h = el.clientHeight;
      c.dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(c.w * c.dpr);
      canvas.height = Math.round(c.h * c.dpr);
      canvas.style.width = `${c.w}px`;
      canvas.style.height = `${c.h}px`;
    };
    resize();
    const [hx, hy] = proj(...def.home);
    c.x = c.tx = hx;
    c.y = c.ty = hy;
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    const g = canvas.getContext('2d')!;
    let raf = 0;
    const t0 = performance.now();
    let last = t0;
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const { s: st, selected: sel, def: d } = live.current;
      const f = sel ? d.focus[sel] : undefined;
      const n = Math.max(1, (c.userZoom || baseN()) + (f && !c.userZoom ? 1 : 0));
      c.n = n;
      // Objetivo de la cámara: la estación abierta o la vista general.
      if (c.follow) {
        const [fx, fy] = proj(...(f ?? d.home));
        c.tx = fx;
        c.ty = fy;
      }
      // Flechas y WASD.
      let kx = 0;
      let ky = 0;
      for (const k of keys.current) {
        kx += KEYS[k][0];
        ky += KEYS[k][1];
      }
      if (kx || ky) {
        c.follow = false;
        const sp = (500 * dt * c.dpr) / n;
        c.tx += kx * sp;
        c.ty += ky * sp;
      }
      // La vista no se sale de la escena: si cabe entera, se centra; si no, sus bordes no pasan del borde.
      const v = view();
      const clampAxis = (val: number, lo: number, hi: number, half: number) => (hi - lo <= half * 2 ? (lo + hi) / 2 : Math.max(lo + half, Math.min(hi - half, val)));
      c.tx = clampAxis(c.tx, bounds.x0, bounds.x1, (v.w * c.dpr) / 2 / n);
      c.ty = clampAxis(c.ty, bounds.y0, bounds.y1, (v.h * c.dpr) / 2 / n);
      const k = Math.min(1, dt * 8);
      c.x += (c.tx - c.x) * k;
      c.y += (c.ty - c.y) * k;

      // Desplazamiento en píxeles físicos, entero: así cada píxel del dibujo cae justo en la rejilla.
      const offX = Math.round((v.w * c.dpr) / 2 - Math.round(c.x) * n);
      const offY = Math.round((v.h * c.dpr) / 2 - Math.round(c.y) * n);

      g.setTransform(1, 0, 0, 1, 0, 0);
      g.imageSmoothingEnabled = false;
      g.fillStyle = d.bg;
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.setTransform(n, 0, 0, n, offX, offY);
      g.drawImage(bg.canvas, bg.dx, bg.dy);
      const list = d.draws(st, (now - t0) / 1000).sort((a, b) => a.key - b.key);
      const hot = hover.current ?? sel;
      const placed: { d: Draw; x: number; y: number }[] = [];
      for (const it of list) {
        const sp = !it.shadow && it.station && it.station === hot ? hilite(it.s) : it.s;
        g.drawImage(sp.canvas, it.s.dx, it.s.dy);
        if (!it.shadow) placed.push({ d: it, x: it.s.dx, y: it.s.dy });
      }
      drawn.current = placed;
      pickXf.current = { offX, offY, n };
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    };
    const down = (e: KeyboardEvent) => {
      if (!KEYS[e.code] || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      keys.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    const clear = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, [def]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickXf = useRef({ offX: 0, offY: 0, n: 1 });

  /** Estación bajo el puntero, mirando el píxel exacto de cada sprite (de delante hacia atrás). */
  const pick = (e: { clientX: number; clientY: number }): string | null => {
    const r = cv.current!.getBoundingClientRect();
    const c = cam.current;
    const { offX, offY, n } = pickXf.current;
    const x = Math.floor(((e.clientX - r.left) * c.dpr - offX) / n);
    const y = Math.floor(((e.clientY - r.top) * c.dpr - offY) / n);
    const list = drawn.current;
    for (let i = list.length - 1; i >= 0; i--) {
      const { d, x: sx, y: sy } = list[i];
      const lx = x - sx;
      const ly = y - sy;
      if (lx < 0 || ly < 0 || lx >= d.s.w || ly >= d.s.h) continue;
      const a = d.s.mask[ly * d.s.w + lx];
      if (!a) continue;
      if (!d.station) {
        if (a > 200) return null; // algo opaco sin estación tapa lo de detrás
        continue;
      }
      const { s: st, def: df } = live.current;
      return (df.enabled?.[d.station]?.(st) ?? true) ? d.station : null;
    }
    return null;
  };

  return (
    <div ref={wrap} className="absolute inset-0 overflow-hidden" style={{ background: def.bg, touchAction: 'none' }}>
      <canvas
        ref={cv}
        className="absolute inset-0"
        style={{ imageRendering: 'pixelated', cursor: drag.current?.moved ? 'grabbing' : tip ? 'pointer' : 'grab' }}
        onPointerDown={(e) => {
          const c = cam.current;
          drag.current = { x: e.clientX, y: e.clientY, cx: c.tx, cy: c.ty, moved: false };
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const dr = drag.current;
          const c = cam.current;
          if (dr) {
            const dx = e.clientX - dr.x;
            const dy = e.clientY - dr.y;
            if (!dr.moved && Math.hypot(dx, dy) > 4) dr.moved = true;
            if (dr.moved) {
              c.follow = false;
              c.tx = dr.cx - (dx * c.dpr) / c.n;
              c.ty = dr.cy - (dy * c.dpr) / c.n;
              c.x = c.tx;
              c.y = c.ty;
              setTip(null);
              return;
            }
          }
          const id = pick(e);
          hover.current = id;
          const r = wrap.current!.getBoundingClientRect();
          setTip(id ? { x: e.clientX - r.left, y: e.clientY - r.top, text: live.current.def.labels[id]?.(live.current.s) ?? id } : null);
        }}
        onPointerUp={(e) => {
          const dr = drag.current;
          drag.current = null;
          if (dr && !dr.moved) onSelect(pick(e) ?? '');
        }}
        onPointerLeave={() => {
          hover.current = null;
          setTip(null);
        }}
        onContextMenu={(e) => e.preventDefault()}
        onWheel={(e) => {
          // Rueda: acercar o alejar un escalón entero.
          const c = cam.current;
          const cur = c.n;
          const next = Math.max(1, Math.min(10, cur + (e.deltaY < 0 ? 1 : -1)));
          c.userZoom = next;
        }}
      />
      {tip && (
        <div
          className="pixel-box absolute pointer-events-none whitespace-nowrap bg-panel border-2 border-line-2 px-2 py-0.5 font-pixel text-[13px] text-ink"
          style={{ left: tip.x + 14, top: tip.y - 10 }}
        >
          {tip.text}
        </div>
      )}
    </div>
  );
}
