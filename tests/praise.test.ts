import { describe, expect, it } from 'vitest';
import { PLACES } from '../src/data/locations';
import { apply, newGame, type GameState } from '../src/engine/game';
import { guideStep, guideTarget } from '../src/engine/guide';
import { FAIL_KICKER, nextReward, performanceLine, verdictKicker, WIN_KICKERS } from '../src/engine/praise';
import { computeScore } from '../src/engine/scoring';

const g = newGame(2024, 'commissaire');
const culprit = g.cf.suspects.find((s) => s.id === g.cf.culprit)!;
const accuse = (s: GameState, over: Partial<{ culprit: string; weapon: string; motive: string }> = {}) =>
  apply(s, { t: 'accuse', accusation: { culprit: culprit.id, weapon: g.cf.weapon, motive: culprit.motive, ...over } as never }).state;

describe('la une : surtitre, exploit, suite', () => {
  it('8 surtitres de victoire distincts, qui varient d’une affaire à l’autre', () => {
    expect(new Set(WIN_KICKERS).size).toBe(8);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const s = newGame(seed, 'inspecteur');
      const c = s.cf.suspects.find((x) => x.id === s.cf.culprit)!;
      const end = apply(s, { t: 'accuse', accusation: { culprit: c.id, weapon: s.cf.weapon, motive: c.motive } }).state;
      seen.add(verdictKicker(seed, computeScore(end)));
    }
    expect(seen.size).toBeGreaterThanOrEqual(6);
  });
  it('une erreur judiciaire porte son propre surtitre', () => {
    const wrong = g.cf.suspects.find((s) => s.id !== culprit.id)!;
    const end = accuse(g, { culprit: wrong.id });
    expect(verdictKicker(g.seed, computeScore(end))).toBe(FAIL_KICKER);
    expect(performanceLine(end, computeScore(end))).toContain('il manquait de quoi confondre');
    expect(nextReward(end, computeScore(end), 0)).toContain('Un nouveau crime vous attend');
  });
  it('la phrase nomme la performance : minutes d’avance, arme ou mobile manqués', () => {
    const win = accuse(g);
    expect(performanceLine(win, computeScore(win))).toBe(`Coupable, arme et mobile exacts, ${g.cf.timeBudget} minutes avant l’aube.`);
    const noWeapon = accuse(g, { weapon: g.cf.weapon === 'fiole' ? 'cordon' : 'fiole' });
    expect(performanceLine(noWeapon, computeScore(noWeapon))).toContain('l’arme du crime vous a échappé');
    const noMotive = accuse(g, { motive: culprit.motive === 'dette' ? 'heritage' : 'dette' });
    expect(performanceLine(noMotive, computeScore(noMotive))).toContain('son mobile vous a échappé');
    const relaxed = accuse({ ...g, relaxed: true });
    expect(performanceLine(relaxed, computeScore(relaxed))).toContain('mensonge');
  });
  it('la suite annonce le prochain rang, le prochain grade, et la série en cours', () => {
    const late = accuse({ ...g, minute: g.cf.timeBudget }, { weapon: g.cf.weapon === 'fiole' ? 'cordon' : 'fiole' });
    const sc = computeScore(late);
    expect(sc.rank).toBe('B');
    expect(nextReward(late, sc, 1)).toBe(`Encore ${1450 - sc.total} points pour le rang A.`);
    const win = accuse(g);
    expect(nextReward(win, computeScore(win), 3)).toBe('Rang S : le grade Légende est à votre portée. Série : 3 affaires résolues d’affilée.');
    const legend = newGame(7, 'legende');
    const c = legend.cf.suspects.find((x) => x.id === legend.cf.culprit)!;
    const end = apply(legend, { t: 'accuse', accusation: { culprit: c.id, weapon: legend.cf.weapon, motive: c.motive } }).state;
    if (computeScore(end).rank === 'S') expect(nextReward(end, computeScore(end), 0)).toContain('plus de secrets');
  });
});

describe('premier geste guidé', () => {
  it('sur 200 affaires, la main trouve toujours un recoin qui cache un indice, de préférence sur la scène du crime', () => {
    let onScene = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = newGame(seed, 'inspecteur');
      const t = guideTarget(s.cf)!;
      expect(t, `graine ${seed}`).not.toBeNull();
      expect(PLACES[t.loc].slots.some((x) => x.id === t.slot)).toBe(true);
      expect(s.cf.clues.some((c) => c.location === t.loc && c.slot === t.slot)).toBe(true);
      if (t.loc === s.cf.crimeScene) onScene++;
    }
    expect(onScene).toBeGreaterThan(150);
  });
  it('désigne le lieu, puis le recoin, et s’efface après la première fouille', () => {
    const t = guideTarget(g.cf)!;
    expect(guideStep(g, false)).toEqual({ kind: 'lieu', loc: t.loc });
    const there = apply(g, { t: 'travel', loc: t.loc }).state;
    expect(guideStep(there, false)).toEqual({ kind: 'recoin', loc: t.loc, slot: t.slot });
    const searched = apply(there, { t: 'search', slot: t.slot }).state;
    expect(searched.found.length).toBe(there.found.length + 1);
    expect(guideStep(searched, false)).toBeNull();
  });
  it('ne revient jamais une fois le tutoriel terminé', () => {
    expect(guideStep(g, true)).toBeNull();
  });
});
