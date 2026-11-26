import { describe, expect, it } from 'vitest';
import type { Difficulty } from '../src/core/types';
import { newGame } from '../src/engine/game';
import { runBot } from '../src/engine/bot';
import { computeScore } from '../src/engine/scoring';

/**
 * Le bot enquête sans jamais lire la solution : il fouille, interroge, confronte
 * et n'accuse que lorsque le solveur n'a plus qu'une réponse possible.
 */
const N = 400;

describe('bot enquêteur (parcours complets)', () => {
  it('résout 100 % des affaires sans limite de temps, toujours juste', () => {
    for (const d of ['inspecteur', 'commissaire', 'legende'] as Difficulty[]) {
      for (let seed = 1; seed <= N; seed++) {
        const run = runBot(newGame(seed * 31, d, true));
        const sc = computeScore(run.state);
        expect(run.state.status).toBe('verdict');
        expect(sc.solved, `graine ${seed * 31} (${d})`).toBe(true);
        expect(run.state.accusation?.weapon).toBe(run.state.cf.weapon);
        expect(run.state.accusation?.motive).toBe(run.state.cf.suspects.find((s) => s.id === run.state.cf.culprit)?.motive);
      }
    }
  });

  it('équilibrage : taux de résolution avant l’aube par difficulté', () => {
    const rate = (d: Difficulty) => {
      let ok = 0;
      for (let seed = 1; seed <= N; seed++) if (runBot(newGame(seed * 17, d)).solvedBeforeDawn) ok++;
      return ok / N;
    };
    expect(rate('inspecteur')).toBeGreaterThanOrEqual(0.99);
    expect(rate('commissaire')).toBeGreaterThanOrEqual(0.97);
    const leg = rate('legende');
    expect(leg).toBeGreaterThanOrEqual(0.7);
    expect(leg).toBeLessThan(0.97);
  });

  it('pose des fils de déduction utiles avant d’accuser', () => {
    const run = runBot(newGame(777, 'commissaire'), { threads: true });
    const useful = run.state.board.threads.filter((t) => t.verdict !== 'aucun');
    expect(useful.length).toBeGreaterThan(3);
    expect(computeScore(run.state).solved).toBe(true);
  });
});
