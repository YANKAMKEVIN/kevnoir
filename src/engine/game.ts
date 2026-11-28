import type { CaseFile, Clue, Difficulty, Fact, LocationId, MotiveId, PersonId, Statement, WeaponId } from '../core/types';
import { AUTOPSY_ID, generateCase } from './generator';
import { COSTS } from './rules';
import { candidatesFrom, type Deduction, type Knowledge } from './solver';
import { evaluateLink, type LinkVerdict } from './deductions';
import { isGameAction } from './actions';

export type CardId = `clue:${string}` | `person:${PersonId}` | `stmt:${string}`;

export interface BoardCard { id: CardId; x: number; y: number }
export interface Thread { a: CardId; b: CardId; verdict: LinkVerdict['kind'] }

export interface Accusation { culprit: PersonId; weapon: WeaponId; motive: MotiveId }

export type Status = 'enquete' | 'aube' | 'verdict';

/** Action rejouable : l'état complet se reconstruit depuis la graine et ce journal. */
export type GameAction =
  | { t: 'travel'; loc: LocationId | null }
  | { t: 'search'; slot: string }
  | { t: 'interrogate'; person: PersonId }
  | { t: 'confront'; statement: string; evidence: string }
  | { t: 'pin'; card: CardId; x: number; y: number }
  | { t: 'unpin'; card: CardId }
  | { t: 'link'; a: CardId; b: CardId }
  | { t: 'unlink'; a: CardId; b: CardId }
  | { t: 'accuse'; accusation: Accusation };

export interface GameState {
  seed: number;
  difficulty: Difficulty;
  relaxed: boolean;
  cf: CaseFile;
  minute: number;
  location: LocationId | null;
  visited: LocationId[];
  searched: string[];
  found: string[];
  interrogated: PersonId[];
  broken: string[];
  confrontations: { statement: string; evidence: string; success: boolean }[];
  board: { cards: BoardCard[]; threads: Thread[] };
  accusation: Accusation | null;
  status: Status;
  log: GameAction[];
}

export type ActionResult =
  | { ok: true; state: GameState; event: GameEvent }
  | { ok: false; state: GameState; reason: string };

export type GameEvent =
  | { kind: 'arrive'; loc: LocationId | null }
  | { kind: 'found'; clue: Clue }
  | { kind: 'empty'; slot: string }
  | { kind: 'interrogated'; person: PersonId }
  | { kind: 'cracked'; statement: Statement }
  | { kind: 'resisted'; statement: Statement }
  | { kind: 'board' }
  | { kind: 'link'; verdict: LinkVerdict }
  | { kind: 'verdict' };

export function newGame(seed: number, difficulty: Difficulty, relaxed = false): GameState {
  const cf = generateCase({ seed, difficulty });
  return {
    seed, difficulty, relaxed, cf,
    minute: 0, location: null, visited: [], searched: [], found: [AUTOPSY_ID], interrogated: [], broken: [],
    confrontations: [],
    board: { cards: [{ id: `clue:${AUTOPSY_ID}`, x: 0.12, y: 0.2 }], threads: [] },
    accusation: null, status: 'enquete', log: [],
  };
}

export function timeLeft(s: GameState): number {
  return s.relaxed ? Infinity : Math.max(0, s.cf.timeBudget - s.minute);
}

export function clueById(cf: CaseFile, id: string): Clue | undefined {
  return cf.clues.find((c) => c.id === id);
}

export function statementById(cf: CaseFile, id: string): Statement | undefined {
  for (const s of cf.suspects) {
    const st = s.statements.find((x) => x.id === id);
    if (st) return st;
  }
  return undefined;
}

/** Déclarations entendues (toutes celles des suspects interrogés). */
export function heardStatements(s: GameState): Statement[] {
  return s.cf.suspects.filter((p) => s.interrogated.includes(p.id)).flatMap((p) => p.statements);
}

export function knowledge(s: GameState): Knowledge {
  const facts: Fact[] = [];
  for (const id of s.found) facts.push(...(clueById(s.cf, id)?.facts ?? []));
  for (const st of heardStatements(s)) {
    facts.push(...st.facts);
    if (s.broken.includes(st.id)) facts.push(...(st.confessionFacts ?? []));
  }
  const profiles: Knowledge['profiles'] = {};
  for (const p of s.cf.suspects) if (s.interrogated.includes(p.id)) profiles[p.id] = p.profile;
  return { facts, profiles, suspects: s.cf.suspects.map((p) => p.id) };
}

export function deduce(s: GameState): Deduction {
  return candidatesFrom(knowledge(s));
}

function spend(s: GameState, minutes: number): GameState {
  const minute = s.minute + minutes;
  const status: Status = !s.relaxed && minute >= s.cf.timeBudget ? 'aube' : s.status;
  return { ...s, minute, status };
}

function ensureCard(s: GameState, id: CardId): GameState {
  if (s.board.cards.some((c) => c.id === id)) return s;
  // Placement automatique en grille souple, légèrement aléatoire mais déterministe.
  const n = s.board.cards.length;
  const col = n % 5;
  const row = Math.floor(n / 5) % 4;
  const jitter = ((n * 37) % 11) / 200;
  const card: BoardCard = { id, x: 0.12 + col * 0.19 + jitter, y: 0.2 + row * 0.22 + jitter };
  return { ...s, board: { ...s.board, cards: [...s.board.cards, card] } };
}

const fail = (state: GameState, reason: string): ActionResult => ({ ok: false, state, reason });

/** Une carte ne peut aller au tableau que si le joueur l'a réellement obtenue. */
export function isCardKnown(s: GameState, id: CardId): boolean {
  if (id.startsWith('clue:')) return s.found.includes(id.slice(5));
  if (id.startsWith('person:')) return s.interrogated.includes(id.slice(7) as PersonId);
  return heardStatements(s).some((st) => st.id === id.slice(5));
}

/**
 * Réévalue les fils déjà tendus quand le joueur apprend quelque chose
 * (un profil après interrogatoire, un aveu) : un fil « À vérifier » devient « Ça colle » ou « Écarté ».
 */
function refreshThreads(s: GameState): GameState {
  let changed = false;
  const threads = s.board.threads.map((t) => {
    const verdict = evaluateLink(s, t.a, t.b).kind;
    if (verdict === t.verdict) return t;
    changed = true;
    return { ...t, verdict };
  });
  return changed ? { ...s, board: { ...s.board, threads } } : s;
}

export function apply(s0: GameState, action: GameAction): ActionResult {
  if (!isGameAction(action)) return fail(s0, 'Action illisible.');
  const s = { ...s0, log: [...s0.log, action] };
  if (s0.status === 'verdict') return fail(s0, 'L’affaire est close.');
  const timed = action.t === 'travel' || action.t === 'search' || action.t === 'interrogate' || action.t === 'confront';
  if (timed && s0.status === 'aube') return fail(s0, 'L’aube s’est levée. Il est temps d’accuser.');

  switch (action.t) {
    case 'travel': {
      if (action.loc === s0.location) return fail(s0, 'Vous y êtes déjà.');
      if (action.loc && !s0.cf.locations.includes(action.loc)) return fail(s0, 'Ce lieu n’a rien à voir avec l’affaire.');
      const cost = action.loc ? COSTS.travel : 0;
      const visited = action.loc && !s0.visited.includes(action.loc) ? [...s0.visited, action.loc] : s0.visited;
      return { ok: true, state: spend({ ...s, location: action.loc, visited }, cost), event: { kind: 'arrive', loc: action.loc } };
    }
    case 'search': {
      if (!s0.location) return fail(s0, 'Rendez-vous d’abord sur place.');
      const key = `${s0.location}:${action.slot}`;
      if (s0.searched.includes(key)) return fail(s0, 'Déjà fouillé.');
      const clue = s0.cf.clues.find((c) => c.location === s0.location && c.slot === action.slot);
      let next = spend({ ...s, searched: [...s0.searched, key] }, COSTS.search);
      if (!clue) return { ok: true, state: next, event: { kind: 'empty', slot: action.slot } };
      next = ensureCard({ ...next, found: [...next.found, clue.id] }, `clue:${clue.id}`);
      return { ok: true, state: next, event: { kind: 'found', clue } };
    }
    case 'interrogate': {
      if (!s0.cf.suspects.some((p) => p.id === action.person)) return fail(s0, 'Personne inconnue.');
      if (s0.interrogated.includes(action.person)) return { ok: true, state: s0, event: { kind: 'interrogated', person: action.person } };
      let next = spend({ ...s, interrogated: [...s0.interrogated, action.person] }, COSTS.interrogate);
      next = refreshThreads(ensureCard(next, `person:${action.person}`));
      return { ok: true, state: next, event: { kind: 'interrogated', person: action.person } };
    }
    case 'confront': {
      const st = statementById(s0.cf, action.statement);
      if (!st || !s0.interrogated.includes(st.person)) return fail(s0, 'Déclaration inconnue.');
      if (s0.broken.includes(st.id)) return fail(s0, 'Ce point est déjà éclairci.');
      const evidenceKnown = s0.found.includes(action.evidence) || (heardStatements(s0).some((x) => x.id === action.evidence) && action.evidence !== st.id);
      if (!evidenceKnown) return fail(s0, 'Vous ne disposez pas de cet élément.');
      const success = !!st.breakableBy?.includes(action.evidence);
      const conf = [...s0.confrontations, { statement: st.id, evidence: action.evidence, success }];
      if (success) {
        let next = spend({ ...s, broken: [...s0.broken, st.id], confrontations: conf }, COSTS.confront);
        next = refreshThreads(ensureCard(next, `stmt:${st.id}`));
        return { ok: true, state: next, event: { kind: 'cracked', statement: st } };
      }
      const next = spend({ ...s, confrontations: conf }, COSTS.confront + COSTS.wrongConfrontPenalty);
      return { ok: true, state: next, event: { kind: 'resisted', statement: st } };
    }
    case 'pin': {
      const exists = s0.board.cards.some((c) => c.id === action.card);
      if (!exists && !isCardKnown(s0, action.card)) return fail(s0, 'Vous ne disposez pas de cet élément.');
      const x = Math.min(0.96, Math.max(0.04, action.x));
      const y = Math.min(0.94, Math.max(0.06, action.y));
      const cards = exists
        ? s0.board.cards.map((c) => (c.id === action.card ? { ...c, x, y } : c))
        : [...s0.board.cards, { id: action.card, x, y }];
      return { ok: true, state: { ...s, board: { ...s0.board, cards } }, event: { kind: 'board' } };
    }
    case 'unpin': {
      const cards = s0.board.cards.filter((c) => c.id !== action.card);
      const threads = s0.board.threads.filter((t) => t.a !== action.card && t.b !== action.card);
      return { ok: true, state: { ...s, board: { cards, threads } }, event: { kind: 'board' } };
    }
    case 'link': {
      if (action.a === action.b) return fail(s0, 'Un fil a besoin de deux bouts.');
      const onBoard = (id: CardId) => s0.board.cards.some((c) => c.id === id);
      if (!onBoard(action.a) || !onBoard(action.b)) return fail(s0, 'Épinglez d’abord ces éléments au tableau.');
      const has = s0.board.threads.some((t) => (t.a === action.a && t.b === action.b) || (t.a === action.b && t.b === action.a));
      if (has) return fail(s0, 'Ces deux éléments sont déjà reliés.');
      const verdict = evaluateLink(s0, action.a, action.b);
      const threads = [...s0.board.threads, { a: action.a, b: action.b, verdict: verdict.kind }];
      return { ok: true, state: { ...s, board: { ...s0.board, threads } }, event: { kind: 'link', verdict } };
    }
    case 'unlink': {
      const threads = s0.board.threads.filter((t) => !((t.a === action.a && t.b === action.b) || (t.a === action.b && t.b === action.a)));
      return { ok: true, state: { ...s, board: { ...s0.board, threads } }, event: { kind: 'board' } };
    }
    case 'accuse': {
      if (!s0.cf.suspects.some((p) => p.id === action.accusation.culprit)) return fail(s0, 'Cette personne n’est pas suspecte.');
      return { ok: true, state: { ...s, accusation: action.accusation, status: 'verdict' }, event: { kind: 'verdict' } };
    }
  }
}

/** Rejoue un journal d'actions ; les actions devenues invalides sont ignorées (robustesse). */
export function replay(seed: number, difficulty: Difficulty, relaxed: boolean, log: GameAction[]): GameState {
  let s = newGame(seed, difficulty, relaxed);
  for (const a of log) {
    const r = apply(s, a);
    if (r.ok) s = r.state;
  }
  return s;
}
