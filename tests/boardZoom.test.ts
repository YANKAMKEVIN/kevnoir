import { describe, expect, it } from 'vitest';
import { anchorScroll, clampZoom, pinchZoom, ZOOM_MAX, ZOOM_MIN } from '../src/ui/boardZoom';

/** Calculs du zoom du tableau de liège (pincer à deux doigts, molette, boutons). */
describe('zoom du tableau', () => {
  it('reste dans les bornes et résiste aux valeurs absurdes', () => {
    expect(clampZoom(1)).toBe(1);
    expect(clampZoom(10)).toBe(ZOOM_MAX);
    expect(clampZoom(0.01)).toBe(ZOOM_MIN);
    expect(clampZoom(-3)).toBe(ZOOM_MIN);
    expect(clampZoom(Number.NaN)).toBe(1);
    expect(clampZoom(Number.POSITIVE_INFINITY)).toBe(1);
  });

  it('écarter les doigts zoome, les rapprocher dézoome, proportionnellement', () => {
    expect(pinchZoom(1, 100, 150)).toBe(1.5);
    expect(pinchZoom(1, 200, 100)).toBe(0.5);
    expect(pinchZoom(1.5, 100, 100)).toBe(1.5);
    expect(pinchZoom(1, 100, 1000)).toBe(ZOOM_MAX);
  });

  it('un écart initial nul (doigts superposés) ne produit ni infini ni NaN', () => {
    const z = pinchZoom(1, 0, 50);
    expect(Number.isFinite(z)).toBe(true);
    expect(z).toBeLessThanOrEqual(ZOOM_MAX);
  });

  it('le point sous les doigts reste sous les doigts', () => {
    const scroll = 300, focal = 120, z0 = 1, z1 = 1.6;
    const s1 = anchorScroll(scroll, focal, z0, z1);
    // Coordonnée du tableau (non zoomé) sous le point focal, avant et après.
    expect((s1 + focal) / z1).toBeCloseTo((scroll + focal) / z0, 6);
  });

  it('le défilement ne devient jamais négatif en dézoomant près du bord', () => {
    expect(anchorScroll(0, 200, 1, 0.5)).toBe(0);
    expect(anchorScroll(10, 50, 2, 0.4)).toBeGreaterThanOrEqual(0);
  });

  it('zoomer puis dézoomer au même point revient au défilement de départ', () => {
    const a = anchorScroll(420, 180, 1, 1.25);
    expect(anchorScroll(a, 180, 1.25, 1)).toBeCloseTo(420, 6);
  });
});
