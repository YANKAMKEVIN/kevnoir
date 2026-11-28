import { describe, expect, it } from 'vitest';
import { createRng, type Rng } from '../src/core/rng';
import type { Difficulty, PersonId } from '../src/core/types';
import { apply, deduce, heardStatements, newGame, replay, type CardId, type GameAction, type GameState } from '../src/engine/game';
import { isSolved } from '../src/engine/solver';
import { PLACES } from '../src/data/locations';
import { MOTIVE_IDS, WEAPON_IDS } from '../src/data/items';
import { computeScore } from '../src/engine/scoring';

/**
 * Parties jouées au hasard (joueur maladroit) : le moteur ne doit jamais planter,
 * ne jamais conclure à tort, ne jamais mentir dans l'évaluation d'un fil,
 * et le journal doit toujours reconstruire l'état à l'identique.
 */
function randomAction(rng: Rng, s: GameState): GameAction {
  const cards = s.board.cards.map((c) => c.id);
  const roll = rng.next();
  if (roll < 0.15) return { t: 'travel', loc: rng.pick([...s.cf.locations, null]) };
  if (roll < 0.45 && s.location) return { t: 'search', slot: rng.pick(PLACES[s.location].slots).id };
  if (roll < 0.55) return { t: 'interrogate', person: rng.pick(s.cf.suspects).id };
  if (roll < 0.7) {
    const heard = heardStatements(s);
    if (heard.length) {
      const ev = rng.chance(0.5) ? rng.pick(s.found) : rng.pick(heard).id;
      return { t: 'confront', statement: rng.pick(heard).id, evidence: ev };
    }
  }
  if (roll < 0.85 && cards.length >= 2) return { t: 'link', a: rng.pick(cards), b: rng.pick(cards) };
  if (roll < 0.9 && cards.length) return { t: 'pin', card: rng.pick(cards), x: rng.next() * 1.4 - 0.2, y: rng.next() * 1.4 - 0.2 };
  if (roll < 0.93 && s.board.threads.length) {
    const t = rng.pick(s.board.threads);
    return { t: 'unlink', a: t.a, b: t.b };
  }
  if (roll < 0.95 && cards.length) return { t: 'unpin', card: rng.pick(cards) };
  return { t: 'search', slot: 'nulle-part' };
}

function checkInvariants(s: GameState, seed: number): void {
  const cf = s.cf;
  const culprit = cf.suspects.find((p) => p.id === cf.culprit)!;
  const solved = isSolved(deduce(s));
  if (solved) expect(solved, `graine ${seed}`).toEqual({ culprit: cf.culprit, weapon: cf.weapon, motive: culprit.motive });
  expect(deduce(s).culprits).toContain(cf.culprit);
  for (const t of s.board.threads) {
    const ends = [t.a, t.b];
    const touchesCulprit = ends.includes(`person:${cf.culprit}` as CardId);
    if (touchesCulprit) expect(['ecarte', 'alibi'], `graine ${seed}`).not.toContain(t.verdict);
    if (t.verdict === 'mensonge') expect(touchesCulprit).toBe(true);
  }
  for (const c of s.board.cards) {
    expect(c.x).toBeGreaterThanOrEqual(0);
    expect(c.x).toBeLessThanOrEqual(1);
    expect(c.y).toBeGreaterThanOrEqual(0);
    expect(c.y).toBeLessThanOrEqual(1);
  }
}

describe('parties aléatoires (fuzz du moteur)', () => {
  it('150 parties de 150 actions : aucun plantage, aucune conclusion fausse, rejouables', () => {
    const diffs: Difficulty[] = ['inspecteur', 'commissaire', 'legende'];
    for (let i = 0; i < 150; i++) {
      const seed = 1000 + i * 7;
      const rng = createRng(seed).fork('fuzz');
      let s = newGame(seed, diffs[i % 3]!, i % 5 === 0);
      let minute = 0;
      for (let k = 0; k < 150 && s.status !== 'verdict'; k++) {
        const r = apply(s, randomAction(rng, s));
        s = r.state;
        expect(s.minute).toBeGreaterThanOrEqual(minute);
        minute = s.minute;
        checkInvariants(s, seed);
      }
      const accused: PersonId = rng.pick(s.cf.suspects).id;
      const end = apply(s, { t: 'accuse', accusation: { culprit: accused, weapon: rng.pick(WEAPON_IDS), motive: rng.pick(MOTIVE_IDS) } });
      expect(end.ok).toBe(true);
      s = end.state;
      expect(s.status).toBe('verdict');
      expect(computeScore(s).solved).toBe(accused === s.cf.culprit);
      const again = replay(seed, s.difficulty, s.relaxed, s.log);
      expect(again).toEqual(s);
    }
  }, 60_000);
});
