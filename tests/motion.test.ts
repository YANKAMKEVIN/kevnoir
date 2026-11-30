import { afterEach, describe, expect, it, vi } from 'vitest';
import { isReduced, systemPrefersReduced } from '../src/ui/motion';

/** Animations : le choix du joueur passe avant ; « Selon l'appareil » suit `prefers-reduced-motion`. */
describe('animations réduites effectives', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('combine le réglage du jeu et la préférence du système', () => {
    expect(isReduced('auto', true)).toBe(true);
    expect(isReduced('auto', false)).toBe(false);
    expect(isReduced('reduites', false)).toBe(true);
    expect(isReduced('reduites', true)).toBe(true);
    expect(isReduced('completes', true)).toBe(false);
    expect(isReduced('completes', false)).toBe(false);
  });

  it('lit la préférence du système', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(prefers-reduced-motion: reduce)' }));
    expect(systemPrefersReduced()).toBe(true);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    expect(systemPrefersReduced()).toBe(false);
  });

  it('sans matchMedia (vieux navigateur, test) ou s’il lève une erreur : animations normales', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(systemPrefersReduced()).toBe(false);
    vi.stubGlobal('matchMedia', () => { throw new Error('bloqué'); });
    expect(systemPrefersReduced()).toBe(false);
  });
});
