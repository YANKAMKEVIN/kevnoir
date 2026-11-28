import { describe, expect, it } from 'vitest';
import type { CaseFile, Difficulty, Fact, LocationId, PersonId } from '../src/core/types';
import { AUTOPSY_ID, fullKnowledge, generateCase } from '../src/engine/generator';
import { apply, deduce, newGame, type GameAction, type GameState } from '../src/engine/game';
import { candidatesFrom, isSolved } from '../src/engine/solver';
import { PLACES } from '../src/data/locations';
import { WEAPONS } from '../src/data/items';

/**
 * Tests de propriété du générateur : sur des centaines de graines et les trois grades,
 * chaque affaire doit être soluble, à solution unique, chaque mensonge confrontable,
 * et la nuit doit suffire à un enquêteur qui joue juste.
 */
const DIFFS: Difficulty[] = ['inspecteur', 'commissaire', 'legende'];
const SEEDS = Array.from({ length: 300 }, (_, i) => (i * 2654435761 + 97) >>> 2);

function must(s: GameState, a: GameAction): GameState {
  const r = apply(s, a);
  if (!r.ok) throw new Error(`${a.t} refusé : ${r.reason}`);
  return r.state;
}

/** Tous les faits du dossier, aveux compris. */
function allFactsWithConfessions(cf: CaseFile): Fact[] {
  const facts = fullKnowledge(cf).facts;
  for (const s of cf.suspects) for (const st of s.statements) facts.push(...(st.confessionFacts ?? []));
  return facts;
}

/** Joue une liste d'indices à ramasser (connaissant leur place) puis interroge les personnes demandées. */
function playPlan(cf: CaseFile, seed: number, difficulty: Difficulty, clueIds: string[], interrogate: PersonId[]): GameState {
  let s = newGame(seed, difficulty);
  const byLoc = new Map<LocationId, string[]>();
  for (const id of clueIds) {
    const c = cf.clues.find((x) => x.id === id)!;
    if (!c.slot) continue;
    byLoc.set(c.location, [...(byLoc.get(c.location) ?? []), c.slot]);
  }
  for (const [loc, slots] of byLoc) {
    s = must(s, { t: 'travel', loc });
    for (const slot of new Set(slots)) s = must(s, { t: 'search', slot });
  }
  for (const p of interrogate) s = must(s, { t: 'interrogate', person: p });
  return s;
}

describe('propriétés du générateur (centaines de graines)', () => {
  for (const difficulty of DIFFS) {
    it(`solution unique et cohérente avec la vérité (${difficulty})`, () => {
      for (const seed of SEEDS) {
        const cf = generateCase({ seed, difficulty });
        const culprit = cf.suspects.find((s) => s.id === cf.culprit)!;
        const facts = allFactsWithConfessions(cf);
        // Les faits ne mentent jamais sur la vérité.
        for (const f of facts) {
          if (f.type === 'trait') expect(culprit.profile[f.trait], `graine ${seed}`).toBe(f.value);
          if (f.type === 'alibiConfirme') expect(f.person).not.toBe(cf.culprit);
          if (f.type === 'alibiBrise') expect(f.person).toBe(cf.culprit);
          if (f.type === 'heureDuDeces') expect(f.hour).toBe(cf.timeOfDeath);
          if (f.type === 'blessure') expect(f.wound).toBe(cf.wound);
          if (f.type === 'mobile') expect(f.motive).toBe(cf.suspects.find((s) => s.id === f.person)!.motive);
        }
        // Une seule arme ensanglantée compatible avec la blessure.
        const bloody = facts.filter((f) => f.type === 'arme' && f.bloody && WEAPONS[f.weapon].wound === cf.wound);
        expect(new Set(bloody.map((f) => (f as { weapon: string }).weapon))).toEqual(new Set([cf.weapon]));
        // Les trois innocents sont éliminés par des preuves dures (pas par élimination du dernier).
        const res = candidatesFrom({ ...fullKnowledge(cf), facts });
        expect(res.culprits).toEqual([cf.culprit]);
        expect(Object.keys(res.eliminated).sort()).toEqual(cf.suspects.filter((s) => s.id !== cf.culprit).map((s) => s.id).sort());
        expect(isSolved(res)).toEqual({ culprit: cf.culprit, weapon: cf.weapon, motive: culprit.motive });
        // Mobiles : un seul document par suspect, aucun suspect n'a deux mobiles prouvés.
        const motiveFacts = facts.filter((f): f is Extract<Fact, { type: 'mobile' }> => f.type === 'mobile');
        for (const p of cf.suspects) expect(new Set(motiveFacts.filter((f) => f.person === p.id).map((f) => f.motive)).size).toBeLessThanOrEqual(1);
      }
    });

    it(`chaque mensonge est confrontable avec une pièce accessible (${difficulty})`, () => {
      for (const seed of SEEDS.slice(0, 120)) {
        const cf = generateCase({ seed, difficulty });
        const culprit = cf.suspects.find((s) => s.id === cf.culprit)!;
        // Les mensonges du coupable : alibi et relation à la victime.
        for (const kind of ['alibi', 'relation'] as const) {
          expect(culprit.statements.find((x) => x.kind === kind)?.breakableBy?.length, `graine ${seed} ${kind}`).toBeGreaterThan(0);
        }
        // Partie omnisciente en mode détente : tout ramasser, tout entendre, puis tout confronter.
        let s = newGame(seed, difficulty, true);
        for (const loc of cf.locations) {
          s = must(s, { t: 'travel', loc });
          for (const slot of PLACES[loc].slots) s = must(s, { t: 'search', slot: slot.id });
        }
        for (const p of cf.suspects) s = must(s, { t: 'interrogate', person: p.id });
        expect(s.found.length).toBe(cf.clues.length);
        for (const p of cf.suspects) {
          for (const st of p.statements) {
            for (const ev of st.breakableBy ?? []) {
              // La pièce existe (indice placé sur un emplacement réel, ou déclaration d'une autre personne).
              const clue = cf.clues.find((c) => c.id === ev);
              const other = cf.suspects.flatMap((x) => x.statements).find((x) => x.id === ev);
              expect(clue?.slot || other, `graine ${seed} : pièce ${ev} introuvable`).toBeTruthy();
              if (other) expect(other.person).not.toBe(st.person);
            }
            if (st.breakableBy?.length) {
              const r = apply(s, { t: 'confront', statement: st.id, evidence: st.breakableBy[0]! });
              expect(r.ok && r.event.kind, `graine ${seed} : ${st.id}`).toBe('cracked');
              expect(st.confession).toBeTruthy();
              if (r.ok) s = r.state;
            }
          }
        }
      }
    });

    it(`la nuit suffit à qui joue juste (${difficulty})`, () => {
      let worstMargin = Infinity;
      for (const seed of SEEDS) {
        const cf = generateCase({ seed, difficulty });
        const culprit = cf.suspects.find((s) => s.id === cf.culprit)!;
        const weaponClue = cf.clues.find((c) => c.facts.some((f) => f.type === 'arme' && f.bloody))!;
        const motiveClue = cf.clues.find((c) => c.facts.some((f) => f.type === 'mobile' && f.person === culprit.id))!;
        // Chemin des alibis : les trois confirmations d'innocence.
        const confirms = cf.suspects.filter((p) => p.id !== cf.culprit)
          .map((p) => cf.clues.find((c) => c.facts.some((f) => f.type === 'alibiConfirme' && f.person === p.id))!.id);
        // Chemin des traits : les indices physiques, et les quatre interrogatoires.
        const traits = cf.clues.filter((c) => c.id !== AUTOPSY_ID && c.facts.some((f) => f.type === 'trait')).map((c) => c.id);
        const plans = [
          playPlan(cf, seed, difficulty, [weaponClue.id, motiveClue.id, ...confirms], []),
          playPlan(cf, seed, difficulty, [weaponClue.id, motiveClue.id, ...traits], cf.suspects.map((p) => p.id)),
        ];
        const solvedPlans = plans.filter((s) => s.status === 'enquete' && isSolved(deduce(s)));
        expect(solvedPlans.length, `graine ${seed} : aucun chemin ne résout avant l’aube`).toBeGreaterThan(0);
        for (const s of solvedPlans) {
          expect(isSolved(deduce(s))).toEqual({ culprit: cf.culprit, weapon: cf.weapon, motive: culprit.motive });
        }
        worstMargin = Math.min(worstMargin, ...solvedPlans.map((s) => cf.timeBudget - s.minute));
      }
      // Il reste toujours une vraie marge pour explorer et se tromper.
      expect(worstMargin).toBeGreaterThanOrEqual(60);
    });
  }
});
