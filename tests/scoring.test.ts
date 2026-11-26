import { describe, expect, it } from 'vitest';
import { apply, newGame } from '../src/engine/game';
import { computeScore } from '../src/engine/scoring';

describe('score', () => {
  const g = newGame(2024, 'commissaire');
  const culprit = g.cf.suspects.find((s) => s.id === g.cf.culprit)!;

  it('une accusation parfaite rapide donne un rang S', () => {
    const r = apply(g, { t: 'accuse', accusation: { culprit: culprit.id, weapon: g.cf.weapon, motive: culprit.motive } });
    const sc = computeScore(r.state);
    expect(sc.solved).toBe(true);
    expect(sc.total).toBe(1000 + 250 + 250 + g.cf.timeBudget);
    expect(sc.rank).toBe('S');
  });

  it('un mauvais coupable est une erreur judiciaire', () => {
    const wrong = g.cf.suspects.find((s) => s.id !== culprit.id)!;
    const r = apply(g, { t: 'accuse', accusation: { culprit: wrong.id, weapon: g.cf.weapon, motive: culprit.motive } });
    const sc = computeScore(r.state);
    expect(sc).toMatchObject({ solved: false, rank: 'X', total: 0 });
  });

  it('arme et mobile faux réduisent le score', () => {
    const r = apply({ ...g, minute: g.cf.timeBudget }, { t: 'accuse', accusation: { culprit: culprit.id, weapon: g.cf.weapon === 'fiole' ? 'cordon' : 'fiole', motive: culprit.motive === 'dette' ? 'heritage' : 'dette' } });
    const sc = computeScore(r.state);
    expect(sc.total).toBe(1000);
    expect(sc.rank).toBe('C');
  });

  it('sans accusation : aucun point', () => {
    expect(computeScore(g).total).toBe(0);
  });
});
