import { CAST } from '../data/cast';
import type { GameState } from './game';
import { DIFFICULTY } from './rules';
import type { Rank, Score } from './scoring';

/** Surtitres de la une quand le coupable est arrêté : ils changent d'une affaire à l'autre. */
export const WIN_KICKERS = [
  'Coup de filet',
  'Affaire classée',
  'Justice est faite',
  'Le masque tombe',
  'Vérité à l’aube',
  'Flair infaillible',
  'Dossier bouclé',
  'La nuit a parlé',
] as const;
export const FAIL_KICKER = 'Fausse piste';

export function verdictKicker(seed: number, score: Score): string {
  if (!score.solved) return FAIL_KICKER;
  return WIN_KICKERS[Math.abs(seed + score.total) % WIN_KICKERS.length]!;
}

const pl = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Une phrase qui nomme ce que le joueur a fait, ou ce qui lui a manqué. */
export function performanceLine(game: GameState, score: Score): string {
  const { cf, accusation } = game;
  const lies = pl(game.broken.length, 'mensonge brisé', 'mensonges brisés');
  const clues = `${Math.max(0, game.found.length - 1)} indices sur ${cf.clues.length}`;
  if (!score.solved) {
    return `${clues} trouvés, ${lies} : il manquait de quoi confondre ${CAST[cf.culprit].short}.`;
  }
  const culprit = cf.suspects.find((s) => s.id === cf.culprit);
  if (accusation && accusation.weapon !== cf.weapon) return `Le coupable est sous les verrous, mais l’arme du crime vous a échappé.`;
  if (accusation && culprit && accusation.motive !== culprit.motive) return `Le coupable est sous les verrous, mais son mobile vous a échappé.`;
  const wrong = game.confrontations.filter((c) => !c.success).length;
  if (wrong > 0) return `Coupable, arme et mobile exacts, malgré ${pl(wrong, 'confrontation hasardeuse', 'confrontations hasardeuses')}.`;
  if (game.relaxed) return `Coupable, arme et mobile exacts : ${clues}, ${lies}.`;
  const left = Math.max(0, cf.timeBudget - game.minute);
  return `Coupable, arme et mobile exacts, ${left} minutes avant l’aube.`;
}

const NEXT_RANK: Partial<Record<Rank, { rank: Rank; at: number }>> = {
  C: { rank: 'B', at: 1200 },
  B: { rank: 'A', at: 1450 },
  A: { rank: 'S', at: 1700 },
};
const NEXT_GRADE = { inspecteur: 'commissaire', commissaire: 'legende', legende: null } as const;

/** Ce qui attend le joueur : affiché en dernier sur la carte de score. */
export function nextReward(game: GameState, score: Score, streak: number): string {
  if (!score.solved) return 'Série interrompue. Un nouveau crime vous attend, au même grade.';
  const serie = streak >= 2 ? ` Série : ${streak} affaires résolues d’affilée.` : '';
  const next = NEXT_RANK[score.rank];
  if (next) return `Encore ${next.at - score.total} points pour le rang ${next.rank}.${serie}`;
  const grade = NEXT_GRADE[game.cf.difficulty];
  if (grade) return `Rang S : le grade ${DIFFICULTY[grade].label} est à votre portée.${serie}`;
  return `Rang S au grade Légende : Vellune n’a plus de secrets pour vous.${serie}`;
}
