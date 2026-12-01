import type { CaseFile, LocationId } from '../core/types';
import { PLACES } from '../data/locations';
import type { GameState } from './game';

/**
 * Premier geste de la toute première enquête : une main désigne la scène du crime, puis le recoin
 * où un indice attend. Le reste s'assombrit jusqu'à la première fouille.
 */
export interface GuideTarget { loc: LocationId; slot: string }
export type GuideStep = { kind: 'lieu'; loc: LocationId } | { kind: 'recoin'; loc: LocationId; slot: string } | null;

/** Le recoin à montrer : sur la scène du crime s'il y cache un indice, sinon le premier indice venu. */
export function guideTarget(cf: CaseFile): GuideTarget | null {
  const at = (loc: LocationId): GuideTarget | null => {
    const slot = PLACES[loc].slots.find((s) => cf.clues.some((c) => c.location === loc && c.slot === s.id));
    return slot ? { loc, slot: slot.id } : null;
  };
  const scene = at(cf.crimeScene);
  if (scene) return scene;
  for (const loc of cf.locations) {
    const t = at(loc);
    if (t) return t;
  }
  return null;
}

export function guideStep(game: GameState, tutorialDone: boolean): GuideStep {
  if (tutorialDone || game.searched.length > 0 || game.status !== 'enquete') return null;
  const t = guideTarget(game.cf);
  if (!t) return null;
  return game.location === t.loc ? { kind: 'recoin', ...t } : { kind: 'lieu', loc: t.loc };
}

/** Main fantôme (index pointé vers le haut), dessinée dans une boîte de 64 × 64. */
export const HAND_PATH =
  'M24 30V12a5 5 0 0110 0v14l12.6 3.2A6 6 0 0151 35.6L49 50a8 8 0 01-8 7H30.5a8 8 0 01-6.4-3.2L13.6 39.7a4.4 4.4 0 016.8-5.5L24 38z';
