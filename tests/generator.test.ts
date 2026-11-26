import { describe, expect, it } from 'vitest';
import type { Difficulty, Fact, PersonId } from '../src/core/types';
import { AUTOPSY_ID, fullKnowledge, generateCase, initials, verifyCase } from '../src/engine/generator';
import { candidatesFrom } from '../src/engine/solver';
import { PLACES } from '../src/data/locations';
import { CAST, PERSON_IDS } from '../src/data/cast';
import { WEAPONS } from '../src/data/items';

const DIFFS: Difficulty[] = ['inspecteur', 'commissaire', 'legende'];
const SEEDS = Array.from({ length: 250 }, (_, i) => i * 7919 + 13);

describe('générateur d’affaires', () => {
  it('est déterministe', () => {
    expect(generateCase({ seed: 77 })).toEqual(generateCase({ seed: 77 }));
    expect(generateCase({ seed: 77 }).culprit === generateCase({ seed: 78 }).culprit && generateCase({ seed: 77 }).victim === generateCase({ seed: 78 }).victim
      && generateCase({ seed: 77 }).crimeScene === generateCase({ seed: 78 }).crimeScene).toBe(false);
  });

  for (const difficulty of DIFFS) {
    it(`produit des affaires valides et sans ambiguïté (${difficulty})`, () => {
      for (const seed of SEEDS) {
        const cf = generateCase({ seed, difficulty });
        expect(verifyCase(cf)).toBe(true);
        // Distribution des rôles
        expect(cf.suspects).toHaveLength(4);
        expect(new Set([cf.victim, ...cf.suspects.map((s) => s.id)]).size).toBe(5);
        expect(cf.suspects.map((s) => s.id)).toContain(cf.culprit);
        expect(WEAPONS[cf.weapon].wound).toBe(cf.wound);
        // Un seul indice par emplacement, emplacements existants
        const keys = cf.clues.filter((c) => c.slot).map((c) => `${c.location}:${c.slot}`);
        expect(new Set(keys).size).toBe(keys.length);
        for (const c of cf.clues.filter((x) => x.slot)) {
          expect(PLACES[c.location].slots.some((s) => s.id === c.slot)).toBe(true);
          expect(cf.locations).toContain(c.location);
        }
        expect(cf.clues[0]?.id).toBe(AUTOPSY_ID);
      }
    });
  }

  it('chaque innocent a un alibi vérifiable, le coupable un alibi brisable', () => {
    for (const seed of SEEDS) {
      const cf = generateCase({ seed });
      const facts = fullKnowledge(cf).facts;
      for (const s of cf.suspects) {
        if (s.id === cf.culprit) {
          expect(facts.some((f) => f.type === 'alibiBrise' && f.person === s.id)).toBe(true);
          const alibi = s.statements.find((x) => x.kind === 'alibi');
          expect(alibi?.breakableBy?.length).toBeGreaterThan(0);
          expect(alibi?.confessionFacts).toEqual([{ type: 'alibiBrise', person: s.id }]);
        } else {
          expect(facts.some((f) => f.type === 'alibiConfirme' && f.person === s.id)).toBe(true);
          expect(facts.some((f) => f.type === 'alibiBrise' && f.person === s.id)).toBe(false);
          expect(s.alibi.truthful).toBe(true);
        }
      }
    }
  });

  it('en Commissaire, aucun indice de trait ne désigne seul le coupable', () => {
    for (const seed of SEEDS) {
      const cf = generateCase({ seed, difficulty: 'commissaire' });
      const k = fullKnowledge(cf);
      const traits = k.facts.filter((f) => f.type === 'trait');
      expect(traits.length).toBeGreaterThan(0);
      for (const t of traits) {
        const res = candidatesFrom({ ...k, facts: [t] });
        expect(res.culprits.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('le coupable n’est jamais éliminé par les indices', () => {
    for (const seed of SEEDS) {
      const cf = generateCase({ seed });
      expect(candidatesFrom(fullKnowledge(cf)).eliminated[cf.culprit]).toBeUndefined();
    }
  });

  it('le mobile du coupable est toujours prouvable par un document', () => {
    for (const seed of SEEDS) {
      const cf = generateCase({ seed });
      const culprit = cf.suspects.find((s) => s.id === cf.culprit)!;
      expect(cf.clues.some((c) => c.facts.some((f: Fact) => f.type === 'mobile' && f.person === cf.culprit && f.motive === culprit.motive))).toBe(true);
    }
  });

  it('aucun texte ne contient de gabarit non rempli', () => {
    for (const seed of SEEDS) {
      const cf = generateCase({ seed });
      const texts = [...cf.brief, ...cf.truth, cf.title, ...cf.clues.flatMap((c) => [c.title, c.text]),
        ...cf.suspects.flatMap((s) => s.statements.flatMap((st) => [st.text, st.confession ?? '']))];
      for (const t of texts) {
        expect(t).not.toMatch(/[{}[\]]|undefined|NaN/);
        expect(t).not.toMatch(/\bde [AEIOUÉH]/);
      }
    }
  });

  it('le légiste donne la blessure et l’heure', () => {
    const cf = generateCase({ seed: 3 });
    const autopsy = cf.clues[0]!;
    expect(autopsy.facts).toContainEqual({ type: 'blessure', wound: cf.wound });
    expect(autopsy.facts).toContainEqual({ type: 'heureDuDeces', hour: cf.timeOfDeath });
  });

  it('les initiales sont uniques dans tout le casting', () => {
    const all = PERSON_IDS.map(initials);
    expect(new Set(all).size).toBe(all.length);
    expect(initials('saintaubin')).toBe('H. S.-A.');
    expect(initials('mbaye')).toBe('E. M.');
  });

  it('couvre une grande variété de victimes, coupables et lieux', () => {
    const victims = new Set<PersonId>();
    const culprits = new Set<PersonId>();
    const scenes = new Set<string>();
    for (const seed of SEEDS) {
      const cf = generateCase({ seed });
      victims.add(cf.victim); culprits.add(cf.culprit); scenes.add(cf.crimeScene);
    }
    expect(victims.size).toBe(Object.keys(CAST).length);
    expect(culprits.size).toBe(Object.keys(CAST).length);
    expect(scenes.size).toBe(8);
  });
});
