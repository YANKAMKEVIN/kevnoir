import { describe, expect, it } from 'vitest';
import { apply, deduce, newGame, replay, timeLeft, type GameAction, type GameState } from '../src/engine/game';
import { COSTS } from '../src/engine/rules';
import { PLACES } from '../src/data/locations';

function must(s: GameState, a: GameAction): GameState {
  const r = apply(s, a);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
}

describe('état de partie', () => {
  it('démarre au bureau avec le rapport du légiste', () => {
    const g = newGame(11, 'commissaire');
    expect(g.location).toBeNull();
    expect(g.found).toEqual(['autopsie']);
    expect(g.board.cards.map((c) => c.id)).toEqual(['clue:autopsie']);
    expect(timeLeft(g)).toBe(g.cf.timeBudget);
  });

  it('voyager et fouiller coûtent du temps', () => {
    let g = newGame(11, 'commissaire');
    g = must(g, { t: 'travel', loc: g.cf.crimeScene });
    expect(g.minute).toBe(COSTS.travel);
    const slot = PLACES[g.cf.crimeScene].slots[0]!.id;
    g = must(g, { t: 'search', slot });
    expect(g.minute).toBe(COSTS.travel + COSTS.search);
    expect(apply(g, { t: 'search', slot }).ok).toBe(false);
  });

  it('refuse les lieux hors affaire et les fouilles sans lieu', () => {
    const g = newGame(11, 'commissaire');
    const outside = (Object.keys(PLACES) as (keyof typeof PLACES)[]).find((l) => !g.cf.locations.includes(l));
    if (outside) expect(apply(g, { t: 'travel', loc: outside }).ok).toBe(false);
    expect(apply(g, { t: 'search', slot: 'bar' }).ok).toBe(false);
  });

  it('trouver un indice l’épingle au tableau', () => {
    let g = newGame(21, 'commissaire');
    const clue = g.cf.clues.find((c) => c.slot)!;
    g = must(g, { t: 'travel', loc: clue.location });
    const r = apply(g, { t: 'search', slot: clue.slot });
    expect(r.ok && r.event.kind === 'found').toBe(true);
    expect(r.state.found).toContain(clue.id);
    expect(r.state.board.cards.some((c) => c.id === `clue:${clue.id}`)).toBe(true);
  });

  it('interroger révèle le profil et ne coûte qu’une fois', () => {
    let g = newGame(5, 'commissaire');
    const p = g.cf.suspects[0]!.id;
    g = must(g, { t: 'interrogate', person: p });
    g = must(g, { t: 'interrogate', person: p });
    expect(g.minute).toBe(COSTS.interrogate);
    expect(g.board.cards.some((c) => c.id === `person:${p}`)).toBe(true);
  });

  it('une confrontation juste fait craquer le suspect, une fausse coûte cher', () => {
    let g = newGame(8, 'commissaire');
    const culprit = g.cf.suspects.find((s) => s.id === g.cf.culprit)!;
    const alibi = culprit.statements.find((s) => s.kind === 'alibi')!;
    const breaker = alibi.breakableBy!.find((id) => g.cf.clues.some((c) => c.id === id));
    g = must(g, { t: 'interrogate', person: culprit.id });
    // mauvaise preuve : le rapport du légiste
    const before = g.minute;
    const bad = apply(g, { t: 'confront', statement: alibi.id, evidence: 'autopsie' });
    expect(bad.ok && bad.event.kind === 'resisted').toBe(true);
    expect(bad.state.minute - before).toBe(COSTS.confront + COSTS.wrongConfrontPenalty);
    if (breaker) {
      // preuve inconnue : refus
      expect(apply(g, { t: 'confront', statement: alibi.id, evidence: breaker }).ok).toBe(false);
      const clue = g.cf.clues.find((c) => c.id === breaker)!;
      g = must(g, { t: 'travel', loc: clue.location });
      g = must(g, { t: 'search', slot: clue.slot });
      const good = apply(g, { t: 'confront', statement: alibi.id, evidence: breaker });
      expect(good.ok && good.event.kind === 'cracked').toBe(true);
      expect(good.state.broken).toContain(alibi.id);
      expect(deduce(good.state).liars).toContain(culprit.id);
    }
  });

  it('l’aube bloque l’enquête mais pas l’accusation', () => {
    let g = newGame(9, 'legende');
    g = { ...g, minute: g.cf.timeBudget - 1 };
    g = must(g, { t: 'travel', loc: g.cf.crimeScene });
    expect(g.status).toBe('aube');
    expect(apply(g, { t: 'search', slot: PLACES[g.cf.crimeScene].slots[0]!.id }).ok).toBe(false);
    const done = must(g, { t: 'accuse', accusation: { culprit: g.cf.culprit, weapon: g.cf.weapon, motive: 'dette' } });
    expect(done.status).toBe('verdict');
    expect(apply(done, { t: 'travel', loc: null }).ok).toBe(false);
  });

  it('le mode détente n’a pas d’aube', () => {
    let g = newGame(9, 'legende', true);
    g = { ...g, minute: 10_000 };
    g = must(g, { t: 'travel', loc: g.cf.crimeScene });
    expect(g.status).toBe('enquete');
    expect(timeLeft(g)).toBe(Infinity);
  });

  it('le tableau : épingler, relier, couper, retirer', () => {
    let g = newGame(12, 'commissaire');
    const p = g.cf.suspects[0]!.id;
    g = must(g, { t: 'interrogate', person: p });
    g = must(g, { t: 'pin', card: 'clue:autopsie', x: 2, y: -1 });
    expect(g.board.cards.find((c) => c.id === 'clue:autopsie')).toMatchObject({ x: 0.96, y: 0.06 });
    g = must(g, { t: 'link', a: 'clue:autopsie', b: `person:${p}` });
    expect(apply(g, { t: 'link', a: `person:${p}`, b: 'clue:autopsie' }).ok).toBe(false);
    expect(apply(g, { t: 'link', a: 'clue:autopsie', b: 'clue:autopsie' }).ok).toBe(false);
    g = must(g, { t: 'unlink', a: `person:${p}`, b: 'clue:autopsie' });
    expect(g.board.threads).toHaveLength(0);
    g = must(g, { t: 'link', a: 'clue:autopsie', b: `person:${p}` });
    g = must(g, { t: 'unpin', card: `person:${p}` });
    expect(g.board.threads).toHaveLength(0);
  });

  it('rejouer le journal reconstruit exactement l’état', () => {
    let g = newGame(31, 'commissaire');
    const acts: GameAction[] = [
      { t: 'travel', loc: g.cf.crimeScene },
      ...PLACES[g.cf.crimeScene].slots.slice(0, 3).map((s) => ({ t: 'search' as const, slot: s.id })),
      { t: 'interrogate', person: g.cf.suspects[1]!.id },
      { t: 'link', a: 'clue:autopsie', b: `person:${g.cf.suspects[1]!.id}` },
    ];
    for (const a of acts) g = must(g, a);
    const r = replay(31, 'commissaire', false, g.log);
    expect(r).toEqual(g);
  });

  it('le rejeu ignore les actions corrompues', () => {
    const r = replay(31, 'commissaire', false, [{ t: 'search', slot: 'nimporte' }, { t: 'travel', loc: null }]);
    expect(r.minute).toBe(0);
  });
});
