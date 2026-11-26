import type { Fact, PersonId, Profile } from '../core/types';
import { CAST, g } from '../data/cast';
import { WEAPONS, WOUND_LABEL } from '../data/items';
import type { CardId, GameState } from './game';
import { clueById, statementById } from './game';

export type LinkKind = 'compatible' | 'ecarte' | 'mobile' | 'alibi' | 'mensonge' | 'arme' | 'leurre' | 'inconnu' | 'aucun';

export interface LinkVerdict {
  kind: LinkKind;
  title: string;
  text: string;
}

const TRAIT_WORD: Record<keyof Profile, (p: PersonId, v: Profile[keyof Profile]) => string> = {
  hand: (p, v) => (v === 'gauche' ? g(p, 'gaucher', 'gauchère') : g(p, 'droitier', 'droitière')),
  smoker: (p, v) => (v ? g(p, 'fumeur', 'fumeuse') : g(p, 'non-fumeur', 'non-fumeuse')),
  shoe: (_p, v) => `pointure ${v as string}`,
  hair: (_p, v) => (v === 'aucun' ? 'chauve' : `cheveux ${v as string}`),
};

export function traitLabel(person: PersonId, trait: keyof Profile, value: Profile[keyof Profile]): string {
  return TRAIT_WORD[trait](person, value);
}

/** Faits portés par une carte du tableau (indice, ou déclaration et son éventuel aveu). */
export function cardFacts(s: GameState, id: CardId): Fact[] {
  if (id.startsWith('clue:')) return clueById(s.cf, id.slice(5))?.facts ?? [];
  if (id.startsWith('stmt:')) {
    const st = statementById(s.cf, id.slice(5));
    if (!st) return [];
    return s.broken.includes(st.id) ? [...st.facts, ...(st.confessionFacts ?? [])] : st.facts;
  }
  return [];
}

function personOf(id: CardId): PersonId | null {
  return id.startsWith('person:') ? (id.slice(7) as PersonId) : null;
}

/** Évalue un fil tendu entre deux cartes du tableau. */
export function evaluateLink(s: GameState, a: CardId, b: CardId): LinkVerdict {
  const pa = personOf(a);
  const pb = personOf(b);
  if (pa && pb) return { kind: 'aucun', title: 'Fil lâche', text: 'Relier deux suspects ne prouve rien. Il faut un élément entre eux.' };

  const person = pa ?? pb;
  const other = pa ? b : a;
  if (person) {
    const name = CAST[person].short;
    const facts = cardFacts(s, other);
    const suspect = s.cf.suspects.find((x) => x.id === person);
    const known = s.interrogated.includes(person);
    for (const f of facts) {
      if (f.type === 'mobile' && f.person === person) return { kind: 'mobile', title: 'Mobile', text: `${name} avait une raison d’en vouloir à la victime.` };
      if (f.type === 'alibiConfirme' && f.person === person) return { kind: 'alibi', title: 'Alibi vérifié', text: `${name} était bien là où ${g(person, 'il', 'elle')} le dit. ${g(person, 'Il', 'Elle')} ne peut pas être ${g(person, 'le', 'la')} coupable.` };
      if (f.type === 'alibiBrise' && f.person === person) return { kind: 'mensonge', title: 'Alibi brisé', text: `${name} a menti sur son emploi du temps.` };
    }
    const trait = facts.find((f): f is Extract<Fact, { type: 'trait' }> => f.type === 'trait');
    if (trait && suspect) {
      if (!known) return { kind: 'inconnu', title: 'À vérifier', text: `Vous ne savez rien encore de ${name}. Interrogez ${g(person, 'le', 'la')} d’abord.` };
      const actual = suspect.profile[trait.trait];
      const label = traitLabel(person, trait.trait, actual);
      if (actual === trait.value) return { kind: 'compatible', title: 'Ça colle', text: `${name} : ${label}. Cela correspond.` };
      return { kind: 'ecarte', title: 'Écarté', text: `${name} : ${label}. Ce n’est pas ${g(person, 'lui', 'elle')}.` };
    }
    return { kind: 'aucun', title: 'Aucun lien', text: `Cet élément ne dit rien de ${name}.` };
  }

  // Deux éléments : arme ↔ blessure
  const fa = cardFacts(s, a);
  const fb = cardFacts(s, b);
  const wound = [...fa, ...fb].find((f): f is Extract<Fact, { type: 'blessure' }> => f.type === 'blessure');
  const weapon = [...fa, ...fb].find((f): f is Extract<Fact, { type: 'arme' }> => f.type === 'arme');
  if (wound && weapon) {
    const w = WEAPONS[weapon.weapon];
    if (w.wound === wound.wound && weapon.bloody) return { kind: 'arme', title: 'L’arme du crime', text: `${w.name} : la blessure correspond (${WOUND_LABEL[wound.wound].toLowerCase()}).` };
    return { kind: 'leurre', title: 'Fausse piste', text: `${w.name} ne peut pas avoir causé cette blessure.` };
  }
  return { kind: 'aucun', title: 'Aucun lien', text: 'Ces deux éléments n’ont rien à voir l’un avec l’autre.' };
}

/** Marqueur d'un suspect sur le tableau, selon les fils posés par le joueur. */
export function personMarks(s: GameState, person: PersonId): { cleared: boolean; suspicious: number } {
  const id = `person:${person}`;
  const threads = s.board.threads.filter((t) => t.a === id || t.b === id);
  const cleared = threads.some((t) => t.verdict === 'ecarte' || t.verdict === 'alibi');
  const suspicious = threads.filter((t) => t.verdict === 'mensonge' || t.verdict === 'compatible' || t.verdict === 'mobile').length;
  return { cleared, suspicious };
}
