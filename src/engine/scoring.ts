import type { GameState } from './game';

export type Rank = 'S' | 'A' | 'B' | 'C' | 'X';

export interface ScoreLine { label: string; points: number }
export interface Score { total: number; rank: Rank; title: string; lines: ScoreLine[]; solved: boolean }

export const RANK_TITLE: Record<Rank, string> = {
  S: 'Légende de Vellune', A: 'Fin limier', B: 'Enquêteur solide', C: 'Affaire bouclée de justesse', X: 'Erreur judiciaire',
};

export function computeScore(s: GameState): Score {
  const acc = s.accusation;
  const lines: ScoreLine[] = [];
  if (!acc) return { total: 0, rank: 'X', title: RANK_TITLE.X, lines, solved: false };
  const culpritOk = acc.culprit === s.cf.culprit;
  const culprit = s.cf.suspects.find((p) => p.id === s.cf.culprit);
  if (!culpritOk) {
    lines.push({ label: 'Mauvais coupable', points: 0 });
    return { total: 0, rank: 'X', title: RANK_TITLE.X, lines, solved: false };
  }
  lines.push({ label: 'Coupable démasqué', points: 1000 });
  if (acc.weapon === s.cf.weapon) lines.push({ label: 'Arme du crime', points: 250 });
  if (culprit && acc.motive === culprit.motive) lines.push({ label: 'Mobile', points: 250 });
  if (!s.relaxed) lines.push({ label: 'Minutes avant l’aube', points: Math.max(0, s.cf.timeBudget - s.minute) });
  const good = s.board.threads.filter((t) => t.verdict !== 'aucun' && t.verdict !== 'inconnu').length;
  if (good > 0) lines.push({ label: 'Fils de déduction', points: Math.min(good, 10) * 15 });
  const wrong = s.confrontations.filter((c) => !c.success).length;
  if (wrong > 0) lines.push({ label: 'Accusations hasardeuses', points: -wrong * 40 });
  const loose = s.board.threads.filter((t) => t.verdict === 'aucun').length;
  if (loose > 0) lines.push({ label: 'Fils inutiles', points: -loose * 10 });
  const total = Math.max(0, lines.reduce((n, l) => n + l.points, 0));
  const rank: Rank = total >= 1700 ? 'S' : total >= 1450 ? 'A' : total >= 1200 ? 'B' : 'C';
  return { total, rank, title: RANK_TITLE[rank], lines, solved: true };
}
