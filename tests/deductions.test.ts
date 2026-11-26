import { describe, expect, it } from 'vitest';
import { apply, newGame, type GameAction, type GameState } from '../src/engine/game';
import { evaluateLink, personMarks, traitLabel } from '../src/engine/deductions';

function must(s: GameState, a: GameAction): GameState {
  const r = apply(s, a);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
}
function findAll(g: GameState): GameState {
  for (const c of g.cf.clues.filter((x) => x.slot)) {
    if (g.location !== c.location) g = must(g, { t: 'travel', loc: c.location });
    g = must(g, { t: 'search', slot: c.slot });
  }
  for (const s of g.cf.suspects) g = must(g, { t: 'interrogate', person: s.id });
  return g;
}

describe('fils de déduction', () => {
  const g = findAll(newGame(404, 'commissaire', true));
  const culprit = g.cf.culprit;

  it('un trait compatible relie le coupable', () => {
    const trait = g.cf.clues.find((c) => c.slot && c.facts.some((f) => f.type === 'trait'));
    if (!trait) return;
    expect(evaluateLink(g, `clue:${trait.id}`, `person:${culprit}`).kind).toBe('compatible');
  });

  it('un alibi confirmé écarte l’innocent', () => {
    for (const s of g.cf.suspects.filter((x) => x.id !== culprit)) {
      const c = g.cf.clues.find((x) => x.facts.some((f) => f.type === 'alibiConfirme' && f.person === s.id))!;
      expect(evaluateLink(g, `person:${s.id}`, `clue:${c.id}`).kind).toBe('alibi');
    }
  });

  it('un document de mobile relie son suspect', () => {
    const doc = g.cf.clues.find((x) => x.facts.some((f) => f.type === 'mobile' && f.person === culprit))!;
    expect(evaluateLink(g, `clue:${doc.id}`, `person:${culprit}`).kind).toBe('mobile');
  });

  it('l’arme correspond à la blessure, le leurre non', () => {
    const weapon = g.cf.clues.find((x) => x.facts.some((f) => f.type === 'arme' && f.bloody))!;
    expect(evaluateLink(g, 'clue:autopsie', `clue:${weapon.id}`).kind).toBe('arme');
    const decoy = g.cf.clues.find((x) => x.facts.some((f) => f.type === 'arme' && !f.bloody));
    if (decoy) expect(evaluateLink(g, `clue:${decoy.id}`, 'clue:autopsie').kind).toBe('leurre');
  });

  it('deux suspects ou deux indices sans rapport ne donnent rien', () => {
    const [a, b] = g.cf.suspects;
    expect(evaluateLink(g, `person:${a!.id}`, `person:${b!.id}`).kind).toBe('aucun');
    const decor = g.cf.clues.find((x) => x.facts.some((f) => f.type === 'decor'))!;
    expect(evaluateLink(g, `clue:${decor.id}`, `person:${a!.id}`).kind).toBe('aucun');
  });

  it('un profil inconnu ne permet pas de conclure', () => {
    let fresh = newGame(404, 'commissaire', true);
    const trait = fresh.cf.clues.find((c) => c.slot && c.facts.some((f) => f.type === 'trait'));
    if (!trait) return;
    fresh = must(fresh, { t: 'travel', loc: trait.location });
    fresh = must(fresh, { t: 'search', slot: trait.slot });
    expect(evaluateLink(fresh, `clue:${trait.id}`, `person:${culprit}`).kind).toBe('inconnu');
  });

  it('les marques du tableau suivent les fils posés', () => {
    const innocent = g.cf.suspects.find((x) => x.id !== culprit)!;
    const c = g.cf.clues.find((x) => x.facts.some((f) => f.type === 'alibiConfirme' && f.person === innocent.id))!;
    let s = must(g, { t: 'link', a: `clue:${c.id}`, b: `person:${innocent.id}` });
    expect(personMarks(s, innocent.id).cleared).toBe(true);
    expect(personMarks(s, culprit).cleared).toBe(false);
  });

  it('libellés des traits accordés', () => {
    expect(traitLabel('delorme', 'hand', 'gauche')).toBe('gauchère');
    expect(traitLabel('vasseur', 'smoker', true)).toBe('fumeur');
    expect(traitLabel('cazal', 'hair', 'aucun')).toBe('chauve');
  });
});
