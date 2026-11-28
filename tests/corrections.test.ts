import { describe, expect, it } from 'vitest';
import { apply, newGame, replay, type GameAction, type GameState } from '../src/engine/game';
import { sanitize } from '../src/save/save';
import { isGameAction } from '../src/engine/actions';

/** Non-régression des bugs corrigés (voir la description de la PR). */
function must(s: GameState, a: GameAction): GameState {
  const r = apply(s, a);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
}

describe('fils du tableau réévalués', () => {
  it('un fil posé sur une déclaration devient « Mensonge » quand le suspect craque', () => {
    let g = newGame(4242, 'commissaire', true);
    const culprit = g.cf.suspects.find((p) => p.id === g.cf.culprit)!;
    const alibi = culprit.statements.find((x) => x.kind === 'alibi')!;
    const breaker = alibi.breakableBy![0]!;
    for (const p of g.cf.suspects) g = must(g, { t: 'interrogate', person: p.id });
    const clue = g.cf.clues.find((c) => c.id === breaker);
    if (clue) {
      g = must(g, { t: 'travel', loc: clue.location });
      g = must(g, { t: 'search', slot: clue.slot });
    }
    // Le joueur épingle la déclaration depuis le carnet et la relie au suspect avant de la confronter.
    g = must(g, { t: 'pin', card: `stmt:${alibi.id}`, x: 0.5, y: 0.5 });
    g = must(g, { t: 'link', a: `stmt:${alibi.id}`, b: `person:${culprit.id}` });
    expect(g.board.threads.at(-1)!.verdict).toBe('aucun');
    g = must(g, { t: 'confront', statement: alibi.id, evidence: breaker });
    expect(g.broken).toContain(alibi.id);
    // Avant correctif, le fil restait « Rien » et coûtait 10 points de « fil inutile ».
    expect(g.board.threads.at(-1)!.verdict).toBe('mensonge');
  });
});

describe('actions hors règles refusées (journal falsifié ou corrompu)', () => {
  it('impossible d’épingler ou de relier un indice pas encore trouvé', () => {
    const g = newGame(12, 'commissaire');
    const hidden = g.cf.clues.find((c) => c.slot)!;
    expect(apply(g, { t: 'pin', card: `clue:${hidden.id}`, x: 0.5, y: 0.5 }).ok).toBe(false);
    expect(apply(g, { t: 'link', a: 'clue:autopsie', b: `clue:${hidden.id}` }).ok).toBe(false);
    expect(apply(g, { t: 'link', a: 'clue:autopsie', b: `person:${g.cf.suspects[0]!.id}` }).ok).toBe(false);
  });

  it('le rejeu ne plante pas sur des actions mal formées', () => {
    const junk = [
      { t: 'link', a: undefined, b: 'clue:autopsie' },
      { t: 'pin', card: 'clue:autopsie', x: 'abc', y: null },
      { t: 'accuse', accusation: { culprit: 'personne', weapon: 'banane', motive: 'ennui' } },
      { t: 'accuse' },
      { t: 'interrogate', person: { id: 1 } },
      null, 42, 'travel',
    ] as unknown as GameAction[];
    const s = replay(31, 'commissaire', false, junk);
    expect(s.status).toBe('enquete');
    expect(s.log).toEqual([]);
    expect(s.board.cards[0]).toMatchObject({ x: 0.12, y: 0.2 });
  });

  it('une accusation d’un non-suspect est refusée', () => {
    const g = newGame(12, 'commissaire');
    const outsider = g.cf.victim;
    expect(apply(g, { t: 'accuse', accusation: { culprit: outsider, weapon: g.cf.weapon, motive: 'dette' } }).ok).toBe(false);
  });

  it('la sauvegarde écarte les actions mal formées du journal', () => {
    const s = sanitize({ current: { seed: 5, log: [{ t: 'travel', loc: 'docks' }, { t: 'travel', loc: 'lune' }, { t: 'link', a: 1 }, { t: 'search', slot: 'bar' }] } });
    expect(s.current?.log).toEqual([{ t: 'travel', loc: 'docks' }, { t: 'search', slot: 'bar' }]);
  });

  it('valide la forme de chaque type d’action', () => {
    expect(isGameAction({ t: 'travel', loc: null })).toBe(true);
    expect(isGameAction({ t: 'confront', statement: 's1', evidence: 'c3' })).toBe(true);
    expect(isGameAction({ t: 'unpin', card: 'person:vasseur' })).toBe(true);
    expect(isGameAction({ t: 'unpin', card: 'person:inconnu' })).toBe(false);
    expect(isGameAction({ t: 'voler' })).toBe(false);
  });
});
