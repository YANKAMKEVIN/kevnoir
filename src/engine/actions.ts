import type { LocationId, MotiveId, PersonId, WeaponId } from '../core/types';
import { PERSON_IDS } from '../data/cast';
import { MOTIVE_IDS, WEAPON_IDS } from '../data/items';
import { LOCATION_IDS } from '../data/locations';
import type { CardId, GameAction } from './game';

/**
 * Validation de forme d'une action venue de l'extérieur (journal sauvegardé, rejeu).
 * Le journal est relu depuis le disque : une action tronquée ou falsifiée ne doit
 * ni faire planter le rejeu, ni révéler un indice que le joueur n'a pas trouvé.
 */
const isStr = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length < 64;
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isPerson = (x: unknown): x is PersonId => PERSON_IDS.includes(x as PersonId);
const isLocation = (x: unknown): x is LocationId => LOCATION_IDS.includes(x as LocationId);

export function isCardId(x: unknown): x is CardId {
  if (!isStr(x)) return false;
  if (x.startsWith('person:')) return isPerson(x.slice(7));
  return (x.startsWith('clue:') || x.startsWith('stmt:')) && x.length > 5;
}

export function isGameAction(x: unknown): x is GameAction {
  if (!x || typeof x !== 'object') return false;
  const a = x as Record<string, unknown>;
  switch (a.t) {
    case 'travel': return a.loc === null || isLocation(a.loc);
    case 'search': return isStr(a.slot);
    case 'interrogate': return isPerson(a.person);
    case 'confront': return isStr(a.statement) && isStr(a.evidence);
    case 'pin': return isCardId(a.card) && isNum(a.x) && isNum(a.y);
    case 'unpin': return isCardId(a.card);
    case 'link':
    case 'unlink': return isCardId(a.a) && isCardId(a.b);
    case 'accuse': {
      const acc = a.accusation as Record<string, unknown> | null | undefined;
      return !!acc && typeof acc === 'object' && isPerson(acc.culprit)
        && WEAPON_IDS.includes(acc.weapon as WeaponId) && MOTIVE_IDS.includes(acc.motive as MotiveId);
    }
    default: return false;
  }
}
