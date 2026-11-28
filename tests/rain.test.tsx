// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { Rain, RAIN_MAX_DPR } from '../src/ui/components/Rain';

/** Perf mobile de la pluie : DPR plafonné, tracés groupés, boucle suspendue onglet caché. */
let frames = new Map<number, FrameRequestCallback>();
let nextId = 0;
let strokes = 0;
let visibility: DocumentVisibilityState = 'visible';
const roots: HTMLElement[] = [];
function mount(): HTMLElement {
  const root = document.createElement('div');
  document.body.appendChild(root);
  roots.push(root);
  return root;
}

beforeEach(() => {
  frames = new Map();
  strokes = 0;
  visibility = 'visible';
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frames.set(++nextId, cb); return nextId; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => { frames.delete(id); });
  Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: 3 });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
  Object.defineProperty(HTMLCanvasElement.prototype, 'clientWidth', { configurable: true, get: () => 400 });
  Object.defineProperty(HTMLCanvasElement.prototype, 'clientHeight', { configurable: true, get: () => 800 });
  const ctx = new Proxy({}, {
    get: (_t, k) => (k === 'stroke' ? () => { strokes++; } : () => undefined),
    set: () => true,
  });
  HTMLCanvasElement.prototype.getContext = (() => ctx) as unknown as HTMLCanvasElement['getContext'];
});

afterEach(() => {
  for (const r of roots.splice(0)) act(() => render(null, r));
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

function runPendingFrames(t: number): number {
  const pending = [...frames.values()];
  frames.clear();
  for (const f of pending) f(t);
  return pending.length;
}

describe('pluie en canvas', () => {
  it('plafonne la densité de pixels et groupe les tracés', () => {
    const root = mount();
    act(() => render(<Rain />, root));
    const canvas = root.querySelector('canvas')!;
    expect(canvas.width).toBe(400 * RAIN_MAX_DPR);
    expect(canvas.height).toBe(800 * RAIN_MAX_DPR);
    runPendingFrames(16);
    // 35 gouttes environ, mais au plus 4 tracés (un par niveau d'opacité).
    expect(strokes).toBeLessThanOrEqual(4);
  });

  it('se met en pause quand l’onglet est caché et reprend au retour', () => {
    const root = mount();
    act(() => render(<Rain />, root));
    expect(runPendingFrames(16)).toBe(1);
    visibility = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    runPendingFrames(32);
    expect(frames.size).toBe(0);
    visibility = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
    expect(frames.size).toBe(1);
  });

  it('ne dessine rien en mouvement réduit', () => {
    const root = mount();
    act(() => render(<Rain reduced />, root));
    expect(root.querySelector('canvas')).toBeNull();
    expect(frames.size).toBe(0);
  });
});
