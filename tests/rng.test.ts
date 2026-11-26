import { describe, expect, it } from 'vitest';
import { codeToSeed, createRng, dailySeed, hashString, seedToCode } from '../src/core/rng';

describe('rng', () => {
  it('est déterministe pour une même graine', () => {
    const a = createRng(123);
    const b = createRng(123);
    expect(Array.from({ length: 20 }, () => a.next())).toEqual(Array.from({ length: 20 }, () => b.next()));
  });
  it('produit des valeurs dans [0,1)', () => {
    const r = createRng(7);
    for (let i = 0; i < 5000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('int respecte les bornes incluses', () => {
    const r = createRng(9);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) seen.add(r.int(2, 5));
    expect([...seen].sort()).toEqual([2, 3, 4, 5]);
  });
  it('shuffle conserve les éléments', () => {
    const r = createRng(1);
    expect(r.shuffle([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
  });
  it('fork isole les sous-tirages', () => {
    const r = createRng(5);
    expect(r.fork('a').next()).not.toEqual(r.fork('b').next());
    expect(createRng(5).fork('a').next()).toEqual(createRng(5).fork('a').next());
  });
  it('pick refuse une liste vide', () => {
    expect(() => createRng(1).pick([])).toThrow();
  });
  it('code <-> graine est bijectif', () => {
    for (const seed of [0, 1, 42, 123456, 0x3fffffff, 987654321 & 0x3fffffff]) {
      const code = seedToCode(seed);
      expect(code).toMatch(/^[2-9A-Z]{3}-[2-9A-Z]{3}$/);
      expect(codeToSeed(code)).toBe(seed);
    }
  });
  it('codeToSeed tolère la casse et rejette les codes invalides', () => {
    expect(codeToSeed(seedToCode(42).toLowerCase())).toBe(42);
    expect(codeToSeed('ABC')).toBeNull();
    expect(codeToSeed('AB1-OOO')).toBeNull();
  });
  it('affaire du jour stable dans la journée et différente le lendemain', () => {
    expect(dailySeed(new Date(2026, 10, 26, 8))).toBe(dailySeed(new Date(2026, 10, 26, 23)));
    expect(dailySeed(new Date(2026, 10, 26))).not.toBe(dailySeed(new Date(2026, 10, 27)));
  });
  it('hashString est stable', () => {
    expect(hashString('kevnoir')).toBe(hashString('kevnoir'));
    expect(hashString('a')).not.toBe(hashString('b'));
  });
});
