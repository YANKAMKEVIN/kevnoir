import type { Fact, MotiveId, PersonId, Profile, WeaponId, WoundClass } from '../core/types';
import { WEAPONS } from '../data/items';

/** Ce qu'un enquêteur sait à un instant donné. */
export interface Knowledge {
  facts: Fact[];
  /** Profils observés (après interrogatoire). */
  profiles: Partial<Record<PersonId, Profile>>;
  suspects: PersonId[];
}

export type EliminationReason =
  | { kind: 'trait'; trait: keyof Profile }
  | { kind: 'alibi' };

export interface Deduction {
  /** Suspects encore possibles. */
  culprits: PersonId[];
  eliminated: Partial<Record<PersonId, EliminationReason>>;
  /** Suspects dont l'alibi est brisé. */
  liars: PersonId[];
  weapon: WeaponId | null;
  wound: WoundClass | null;
  motives: Partial<Record<PersonId, MotiveId>>;
}

/** Raisonnement pur : qui reste possible au vu des faits connus ? */
export function candidatesFrom(k: Knowledge): Deduction {
  const eliminated: Deduction['eliminated'] = {};
  const traits = k.facts.filter((f): f is Extract<Fact, { type: 'trait' }> => f.type === 'trait');
  for (const id of k.suspects) {
    const p = k.profiles[id];
    if (p) {
      const bad = traits.find((t) => p[t.trait] !== t.value);
      if (bad) {
        eliminated[id] = { kind: 'trait', trait: bad.trait };
        continue;
      }
    }
    if (k.facts.some((f) => f.type === 'alibiConfirme' && f.person === id)) eliminated[id] = { kind: 'alibi' };
  }
  const liars = k.suspects.filter((id) => k.facts.some((f) => f.type === 'alibiBrise' && f.person === id));
  let culprits = k.suspects.filter((id) => !eliminated[id]);
  // Un alibi brisé chez un suspect non éliminé suffit à le désigner.
  const strong = culprits.filter((id) => liars.includes(id));
  if (strong.length === 1) culprits = strong;
  // Si les traits ne sont pas tous vérifiables (profils inconnus), on reste prudent : on ne réduit que sur preuves.

  const woundFact = k.facts.find((f): f is Extract<Fact, { type: 'blessure' }> => f.type === 'blessure');
  const wound = woundFact?.wound ?? null;
  const weapons = k.facts.filter((f): f is Extract<Fact, { type: 'arme' }> => f.type === 'arme');
  const weapon = weapons.find((w) => w.bloody && (!wound || WEAPONS[w.weapon].wound === wound))?.weapon ?? null;

  const motives: Deduction['motives'] = {};
  for (const f of k.facts) if (f.type === 'mobile') motives[f.person] = f.motive;

  return { culprits, eliminated, liars, weapon, wound, motives };
}

/** Une affaire est « résolue » pour l'enquêteur quand il n'y a plus qu'un coupable possible, l'arme et son mobile. */
export function isSolved(d: Deduction): { culprit: PersonId; weapon: WeaponId; motive: MotiveId } | null {
  if (d.culprits.length !== 1 || !d.weapon) return null;
  const culprit = d.culprits[0] as PersonId;
  const motive = d.motives[culprit];
  if (!motive) return null;
  return { culprit, weapon: d.weapon, motive };
}
