import { useEffect, useState } from 'preact/hooks';
import type { MotionSetting } from '../save/save';
import { store, useStore } from './store';

const QUERY = '(prefers-reduced-motion: reduce)';

/** Le système (téléphone, ordinateur) demande-t-il moins de mouvement ? Faux si on ne peut pas le savoir. */
export function systemPrefersReduced(): boolean {
  try {
    return typeof matchMedia === 'function' && matchMedia(QUERY).matches;
  } catch {
    return false;
  }
}

/** Animations réduites effectives : le choix du joueur, ou celui de l'appareil en « Selon l'appareil ». */
export function isReduced(setting: MotionSetting, system: boolean): boolean {
  return setting === 'reduites' || (setting === 'auto' && system);
}

/** Valeur effective à l'instant (hors composant). */
export function reducedMotionNow(): boolean {
  return isReduced(store.get().save.settings.motion, systemPrefersReduced());
}

/** Suit la préférence du système, y compris quand elle change pendant la partie. */
export function useSystemReduced(): boolean {
  const [system, setSystem] = useState(systemPrefersReduced);
  useEffect(() => {
    let mq: MediaQueryList;
    try {
      if (typeof matchMedia !== 'function') return;
      mq = matchMedia(QUERY);
    } catch {
      return;
    }
    const update = () => setSystem(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return system;
}

/** Animations réduites effectives, pour un composant. */
export function useReducedMotion(): boolean {
  const setting = useStore((s) => s.save.settings.motion);
  return isReduced(setting, useSystemReduced());
}
