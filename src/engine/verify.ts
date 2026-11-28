import type { CaseFile, Fact } from '../core/types';
import { candidatesFrom, type Knowledge } from './solver';

/** Toutes les informations obtenables dans l'affaire. */
export function fullKnowledge(cf: CaseFile): Knowledge {
  const facts: Fact[] = cf.clues.flatMap((c) => c.facts);
  for (const s of cf.suspects) {
    for (const stmt of s.statements) facts.push(...stmt.facts);
  }
  // Aveux : le coupable admet sa présence et son mobile une fois confondu.
  return {
    facts,
    profiles: Object.fromEntries(cf.suspects.map((s) => [s.id, s.profile])),
    suspects: cf.suspects.map((s) => s.id),
  };
}

/** Vérifie que l'affaire est soluble et sans ambiguïté par deux chemins indépendants. */
export function verifyCase(cf: CaseFile): boolean {
  const k = fullKnowledge(cf);
  const res = candidatesFrom(k);
  if (res.culprits.length !== 1 || res.culprits[0] !== cf.culprit) return false;
  // Chemin 1 : les traits seuls désignent le coupable.
  const traitsOnly = candidatesFrom({ ...k, facts: k.facts.filter((f) => f.type === 'trait') });
  if (traitsOnly.culprits.length !== 1 || traitsOnly.culprits[0] !== cf.culprit) return false;
  // Chemin 2 : les alibis seuls (confirmés + brisé).
  const alibis = candidatesFrom({ ...k, facts: k.facts.filter((f) => f.type === 'alibiConfirme' || f.type === 'alibiBrise') });
  if (alibis.culprits.length !== 1 || alibis.culprits[0] !== cf.culprit) return false;
  if (res.weapon !== cf.weapon) return false;
  const culprit = cf.suspects.find((s) => s.id === cf.culprit);
  if (!culprit || res.motives[cf.culprit] !== culprit.motive) return false;
  return true;
}
