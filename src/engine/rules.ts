import type { Difficulty } from '../core/types';

/** Coûts en minutes de chaque action pendant la nuit d'enquête. */
export const COSTS = {
  travel: 15,
  search: 6,
  interrogate: 12,
  confront: 5,
  wrongConfrontPenalty: 10,
} as const;

export interface DifficultyRules {
  label: string;
  blurb: string;
  timeBudget: number;
  /** Nombre de chemins pour briser l'alibi du coupable. */
  alibiBreaks: number;
  /** Nombre de suspects innocents avec un mobile apparent. */
  redHerringMotives: number;
  /** Un seul indice de trait peut-il suffire à désigner le coupable ? */
  allowSingleTraitGiveaway: boolean;
  decoyWeapon: boolean;
  decorPerLocation: number;
}

export const DIFFICULTY: Record<Difficulty, DifficultyRules> = {
  inspecteur: {
    label: 'Inspecteur', blurb: 'Plus de temps, des pistes plus franches.',
    timeBudget: 480, alibiBreaks: 2, redHerringMotives: 1, allowSingleTraitGiveaway: true, decoyWeapon: false, decorPerLocation: 1,
  },
  commissaire: {
    label: 'Commissaire', blurb: 'L’enquête telle qu’elle doit être menée.',
    timeBudget: 430, alibiBreaks: 2, redHerringMotives: 2, allowSingleTraitGiveaway: false, decoyWeapon: true, decorPerLocation: 1,
  },
  legende: {
    label: 'Légende', blurb: 'L’aube arrive vite. Chaque minute compte.',
    timeBudget: 370, alibiBreaks: 1, redHerringMotives: 3, allowSingleTraitGiveaway: false, decoyWeapon: true, decorPerLocation: 2,
  },
};

/**
 * Minute de la nuit à laquelle l'aube se lève (6 h 30 le lendemain).
 * NON UTILISÉE pour l'instant : l'aube réelle d'une partie est `startMinute + timeBudget`
 * (vers 5 h 25 en moyenne). Aligner l'une sur l'autre changerait l'équilibrage :
 * décision laissée à Kevin (voir README, « Décisions en attente »).
 */
export const DAWN_MINUTE = 30 * 60 + 30;
