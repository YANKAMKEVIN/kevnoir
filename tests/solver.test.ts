import { describe, expect, it } from 'vitest';
import type { Profile } from '../src/core/types';
import { candidatesFrom, isSolved } from '../src/engine/solver';

const P = (hand: Profile['hand'], smoker: boolean, shoe: Profile['shoe'], hair: Profile['hair']): Profile => ({ hand, smoker, shoe, hair });
const profiles = {
  vasseur: P('gauche', true, 'grande', 'blancs'),
  delorme: P('droite', true, 'petite', 'noirs'),
  mbaye: P('gauche', false, 'moyenne', 'gris'),
  cazal: P('droite', false, 'grande', 'aucun'),
};
const suspects = Object.keys(profiles) as (keyof typeof profiles)[];

describe('solveur', () => {
  it('sans fait, tout le monde reste suspect', () => {
    expect(candidatesFrom({ facts: [], profiles, suspects }).culprits).toHaveLength(4);
  });
  it('élimine sur un trait incompatible', () => {
    const d = candidatesFrom({ facts: [{ type: 'trait', trait: 'hand', value: 'gauche' }], profiles, suspects });
    expect(d.culprits.sort()).toEqual(['mbaye', 'vasseur']);
    expect(d.eliminated.delorme).toEqual({ kind: 'trait', trait: 'hand' });
  });
  it('ne peut pas éliminer un profil inconnu', () => {
    const d = candidatesFrom({ facts: [{ type: 'trait', trait: 'hand', value: 'gauche' }], profiles: { vasseur: profiles.vasseur }, suspects });
    expect(d.culprits).toHaveLength(4);
  });
  it('élimine un alibi confirmé', () => {
    const d = candidatesFrom({ facts: [{ type: 'alibiConfirme', person: 'cazal' }], profiles, suspects });
    expect(d.eliminated.cazal).toEqual({ kind: 'alibi' });
  });
  it('un seul alibi brisé parmi les candidats désigne le coupable', () => {
    const d = candidatesFrom({ facts: [{ type: 'alibiBrise', person: 'mbaye' }], profiles, suspects });
    expect(d.culprits).toEqual(['mbaye']);
    expect(d.liars).toEqual(['mbaye']);
  });
  it('identifie l’arme ensanglantée compatible avec la blessure', () => {
    const d = candidatesFrom({ facts: [
      { type: 'blessure', wound: 'contondant' },
      { type: 'arme', weapon: 'fiole', bloody: false },
      { type: 'arme', weapon: 'chandelier', bloody: true },
    ], profiles, suspects });
    expect(d.weapon).toBe('chandelier');
  });
  it('isSolved exige coupable, arme et mobile', () => {
    const base = [
      { type: 'trait' as const, trait: 'shoe' as const, value: 'petite' as const },
      { type: 'blessure' as const, wound: 'poison' as const },
      { type: 'arme' as const, weapon: 'fiole' as const, bloody: true },
    ];
    expect(isSolved(candidatesFrom({ facts: base, profiles, suspects }))).toBeNull();
    const solved = isSolved(candidatesFrom({ facts: [...base, { type: 'mobile', person: 'delorme', motive: 'dette' }], profiles, suspects }));
    expect(solved).toEqual({ culprit: 'delorme', weapon: 'fiole', motive: 'dette' });
  });
});
