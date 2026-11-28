import { useEffect, useRef } from 'preact/hooks';

interface Props { density?: number; reduced?: boolean }

/** Densité de pixels plafonnée : au-delà, la pluie coûte cher sur mobile sans gain visible. */
export const RAIN_MAX_DPR = 1.5;
/** Opacités possibles des gouttes : une seule couleur, un seul tracé par niveau et par image. */
const ALPHAS = [0.1, 0.16, 0.22, 0.28] as const;
const STYLES = ALPHAS.map((a) => `rgba(200, 220, 235, ${a})`);

interface Drop { x: number; y: number; l: number; v: number; level: number }

/**
 * Pluie en canvas, légère : aucune allocation par image (gouttes recyclées en place,
 * couleurs précalculées, un tracé par niveau d'opacité), DPR plafonné,
 * et boucle suspendue quand l'onglet est caché.
 */
export function Rain({ density = 1, reduced = false }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || reduced) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, RAIN_MAX_DPR);
    let w = 0, h = 0, raf = 0, last = performance.now();
    let drops: Drop[] = [];
    const respawn = (d: Drop, anywhere: boolean): Drop => {
      d.x = Math.random() * (w + 200) - 100;
      d.y = anywhere ? Math.random() * h : -20 - Math.random() * 100;
      d.l = 10 + Math.random() * 22;
      d.v = 700 + Math.random() * 600;
      d.level = Math.floor(Math.random() * ALPHAS.length);
      return d;
    };
    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(220, (w * h) / 9000) * density);
      drops = Array.from({ length: count }, () => respawn({ x: 0, y: 0, l: 0, v: 0, level: 0 }, true));
    };
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1;
      for (const d of drops) {
        d.y += d.v * dt;
        d.x -= d.v * dt * 0.18;
        if (d.y > h + 20) respawn(d, false);
      }
      for (let level = 0; level < STYLES.length; level++) {
        ctx.strokeStyle = STYLES[level] as string;
        ctx.beginPath();
        for (const d of drops) {
          if (d.level !== level) continue;
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + d.l * 0.18, d.y - d.l);
        }
        ctx.stroke();
      }
      raf = requestAnimationFrame(frame);
    };
    const onVis = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (document.visibilityState === 'visible') { last = performance.now(); raf = requestAnimationFrame(frame); }
    };
    resize();
    if (document.visibilityState !== 'hidden') raf = requestAnimationFrame(frame);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [density, reduced]);
  if (reduced) return null;
  return <canvas ref={ref} class="rain" aria-hidden="true" />;
}
