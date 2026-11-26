import type { CardId, GameAction, GameState } from './game';
import { apply, deduce, heardStatements } from './game';
import { isSolved } from './solver';
import { cardFacts } from './deductions';
import { PLACES } from '../data/locations';
import type { LocationId } from '../core/types';

/**
 * Enquêteur automatique : n'utilise QUE les informations découvertes en jeu
 * (jamais la solution). Sert à prouver que chaque affaire est soluble à temps.
 */
export interface BotRun { state: GameState; actions: GameAction[]; solvedBeforeDawn: boolean }

export function nextBotAction(s: GameState): GameAction | null {
  if (s.status === 'verdict') return null;
  const solved = isSolved(deduce(s));
  if (solved) return { t: 'accuse', accusation: solved };
  if (s.status === 'aube') {
    // Accusation au mieux de ce qu'on sait.
    const d = deduce(s);
    const culprit = d.liars.find((l) => d.culprits.includes(l)) ?? d.culprits[0] ?? s.cf.suspects[0]!.id;
    return { t: 'accuse', accusation: { culprit, weapon: d.weapon ?? 'coupepapier', motive: d.motives[culprit] ?? 'heritage' } };
  }

  // 1. Scène de crime d'abord, fouillée entièrement.
  const scene = s.cf.crimeScene;
  if (!s.visited.includes(scene)) return { t: 'travel', loc: scene };
  const unsearched = (loc: LocationId) => PLACES[loc].slots.map((x) => x.id).filter((slot) => !s.searched.includes(`${loc}:${slot}`));
  if (s.location === scene && unsearched(scene).length) return { t: 'search', slot: unsearched(scene)[0]! };

  // 2. Interroger tout le monde.
  const todo = s.cf.suspects.find((p) => !s.interrogated.includes(p.id));
  if (todo) return { t: 'interrogate', person: todo.id };

  // 3. Confronter dès qu'un élément connu contredit une déclaration (raisonnement sur les faits vus).
  const evidence: CardId[] = [...s.found.map((id) => `clue:${id}` as CardId), ...heardStatements(s).map((x) => `stmt:${x.id}` as CardId)];
  for (const st of heardStatements(s)) {
    if (s.broken.includes(st.id) || s.confrontations.some((c) => c.statement === st.id)) continue;
    const wanted = st.kind === 'alibi' ? 'alibiBrise' : st.kind === 'relation' ? 'mobile' : null;
    if (!wanted) continue;
    const hit = evidence.find((e) => e !== `stmt:${st.id}` && cardFacts(s, e).some((f) => f.type === wanted && f.person === st.person));
    if (hit) return { t: 'confront', statement: st.id, evidence: hit.slice(5) };
  }

  // 4. Fouiller les autres lieux de l'affaire, lieux d'alibi en priorité.
  const alibiLocs = s.cf.suspects.map((p) => p.alibi.location);
  const order = [...new Set([...alibiLocs, ...s.cf.locations])].filter((l) => l !== scene);
  if (s.location && s.location !== scene && unsearched(s.location).length) return { t: 'search', slot: unsearched(s.location)[0]! };
  const nextLoc = order.find((l) => unsearched(l).length > 0);
  if (nextLoc) return { t: 'travel', loc: nextLoc };
  return null;
}

/** Pose aussi des fils de déduction comme le ferait un joueur. */
function boardThreads(s: GameState): GameAction[] {
  const actions: GameAction[] = [];
  const persons = s.board.cards.filter((c) => c.id.startsWith('person:')).map((c) => c.id);
  const clues = s.board.cards.filter((c) => !c.id.startsWith('person:')).map((c) => c.id);
  for (const p of persons) for (const c of clues) actions.push({ t: 'link', a: c as CardId, b: p as CardId });
  return actions;
}

export function runBot(start: GameState, opts: { threads?: boolean; maxSteps?: number } = {}): BotRun {
  let s = start;
  const actions: GameAction[] = [];
  let solvedBeforeDawn = false;
  for (let i = 0; i < (opts.maxSteps ?? 400); i++) {
    let a = nextBotAction(s);
    if (!a) break;
    if (a.t === 'accuse') {
      solvedBeforeDawn = s.status === 'enquete';
      if (opts.threads) {
        for (const l of boardThreads(s)) {
          const r = apply(s, l);
          if (r.ok) { s = r.state; actions.push(l); }
        }
        a = nextBotAction(s) ?? a;
      }
    }
    const r = apply(s, a);
    if (!r.ok) break;
    s = r.state;
    actions.push(a);
  }
  return { state: s, actions, solvedBeforeDawn };
}
