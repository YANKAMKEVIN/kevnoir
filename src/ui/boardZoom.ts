import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { RefObject } from 'preact';

/** Zoom du tableau de liège : pincer à deux doigts, Ctrl + molette (pavé tactile) ou boutons. */
export const ZOOM_MIN = 0.4;
export const ZOOM_MAX = 2;
export const ZOOM_STEP = 1.25;

export function clampZoom(z: number): number {
  if (!Number.isFinite(z)) return 1;
  return Math.round(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z)) * 1000) / 1000;
}

/** Zoom visé quand l'écart entre deux doigts passe de `d0` à `d1` (gestes partis de `z0`). */
export function pinchZoom(z0: number, d0: number, d1: number): number {
  return clampZoom((z0 * d1) / Math.max(1, d0));
}

/**
 * Nouveau défilement pour que le point du tableau situé sous `focal`
 * (en pixels depuis le bord de la zone visible) y reste après le passage de `z0` à `z1`.
 */
export function anchorScroll(scroll: number, focal: number, z0: number, z1: number): number {
  return Math.max(0, ((scroll + focal) / z0) * z1 - focal);
}

interface Pinch { d0: number; z0: number; target: number; fx: number; fy: number; frame: number }

/**
 * `onPinchStart` est appelé dès qu'un second doigt se pose : le glisser de carte
 * ou le fil en cours est abandonné au profit du zoom.
 */
export function useBoardZoom(wrap: RefObject<HTMLDivElement | null>, onPinchStart: () => void) {
  const [zoom, setZoomState] = useState(1);
  const zoomRef = useRef(1);
  const pendingScroll = useRef<{ x: number; y: number } | null>(null);
  const pinch = useRef<Pinch | null>(null);
  const onStart = useRef(onPinchStart);
  onStart.current = onPinchStart;

  /** Zoome en gardant fixe le point `(fx, fy)` de la zone visible (centre par défaut). */
  const zoomAt = (z: number, fx?: number, fy?: number) => {
    const el = wrap.current;
    const z0 = zoomRef.current;
    const z1 = clampZoom(z);
    if (!el || z1 === z0) return;
    const x = fx ?? el.clientWidth / 2;
    const y = fy ?? el.clientHeight / 2;
    pendingScroll.current = { x: anchorScroll(el.scrollLeft, x, z0, z1), y: anchorScroll(el.scrollTop, y, z0, z1) };
    zoomRef.current = z1;
    setZoomState(z1);
  };
  const zoomAtRef = useRef(zoomAt);
  zoomAtRef.current = zoomAt;

  useLayoutEffect(() => {
    const el = wrap.current;
    const p = pendingScroll.current;
    if (!el || !p) return;
    pendingScroll.current = null;
    el.scrollLeft = p.x;
    el.scrollTop = p.y;
  }, [zoom]);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const spread = (t: TouchList) => Math.hypot(t[0]!.clientX - t[1]!.clientX, t[0]!.clientY - t[1]!.clientY);
    const flush = () => {
      const p = pinch.current;
      if (!p) return;
      cancelAnimationFrame(p.frame);
      p.frame = 0;
      zoomAtRef.current(p.target, p.fx, p.fy);
    };
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      const z0 = zoomRef.current;
      pinch.current = { d0: spread(e.touches), z0, target: z0, fx: 0, fy: 0, frame: 0 };
      onStart.current();
    };
    const move = (e: TouchEvent) => {
      const p = pinch.current;
      if (!p || e.touches.length < 2) return;
      if (e.cancelable) e.preventDefault();
      const r = el.getBoundingClientRect();
      p.target = pinchZoom(p.z0, p.d0, spread(e.touches));
      p.fx = (e.touches[0]!.clientX + e.touches[1]!.clientX) / 2 - r.left;
      p.fy = (e.touches[0]!.clientY + e.touches[1]!.clientY) / 2 - r.top;
      // Un seul rendu par image, quelle que soit la cadence des événements tactiles.
      if (!p.frame) p.frame = requestAnimationFrame(() => { p.frame = 0; zoomAtRef.current(p.target, p.fx, p.fy); });
    };
    const end = (e: TouchEvent) => {
      if (!pinch.current || e.touches.length >= 2) return;
      flush();
      pinch.current = null;
    };
    const wheel = (e: WheelEvent) => {
      // Pincement sur pavé tactile (Chrome, Safari) ou Ctrl + molette.
      if (!e.ctrlKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAtRef.current(zoomRef.current * Math.exp(-e.deltaY / 200), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('touchstart', start, { passive: false });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      if (pinch.current) cancelAnimationFrame(pinch.current.frame);
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
      el.removeEventListener('wheel', wheel);
    };
  }, []);

  return { zoom, zoomAt, isPinching: () => pinch.current !== null };
}
