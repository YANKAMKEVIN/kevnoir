import { hashString } from '../core/rng';
import type { Difficulty } from '../core/types';
import { isGameAction } from '../engine/actions';
import type { GameAction } from '../engine/game';
import type { Rank } from '../engine/scoring';

/** Version courante du schéma de sauvegarde. Toute évolution => nouvelle migration. */
export const SAVE_VERSION = 4;
export const SAVE_KEY = 'kevnoir.save';
export const BACKUP_KEY = 'kevnoir.save.bak';
export const CORRUPT_KEY = 'kevnoir.save.corrupt';

/** Animations : selon l'appareil (préférence « réduire les animations » du système), réduites ou complètes. */
export type MotionSetting = 'auto' | 'reduites' | 'completes';
export const MOTION_SETTINGS: readonly MotionSetting[] = ['auto', 'reduites', 'completes'];

export interface Settings {
  sound: boolean;
  volume: number;
  motion: MotionSetting;
  textScale: number;
  relaxed: boolean;
}

export interface HistoryEntry {
  code: string;
  difficulty: Difficulty;
  score: number;
  rank: Rank;
  solved: boolean;
  date: string;
  daily: boolean;
}

export interface Stats {
  played: number;
  solved: number;
  streak: number;
  bestStreak: number;
  bestScore: number;
  history: HistoryEntry[];
  /** Date (AAAA-MM-JJ) -> score de l'affaire du jour. */
  daily: Record<string, number>;
}

export interface CurrentCase {
  seed: number;
  difficulty: Difficulty;
  relaxed: boolean;
  daily: boolean;
  log: GameAction[];
  startedAt: string;
}

export interface SaveData {
  settings: Settings;
  stats: Stats;
  current: CurrentCase | null;
  /** A-t-on vu le tutoriel ? */
  tutorialDone: boolean;
}

interface Envelope { v: number; savedAt: string; checksum: string; data: unknown }

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function defaultSave(): SaveData {
  return {
    settings: { sound: true, volume: 0.7, motion: 'auto', textScale: 1, relaxed: false },
    stats: { played: 0, solved: 0, streak: 0, bestStreak: 0, bestScore: 0, history: [], daily: {} },
    current: null,
    tutorialDone: false,
  };
}

function checksum(data: unknown): string {
  return hashString(JSON.stringify(data)).toString(36);
}

type Migration = (data: Record<string, unknown>) => Record<string, unknown>;

/** MIGRATIONS[n] transforme une sauvegarde de version n en version n+1. */
export const MIGRATIONS: Record<number, Migration> = {
  // v1 : { settings: { sound }, solvedCount, current }
  1: (d) => ({
    settings: { ...(d.settings as object), volume: 0.7, reducedMotion: false, textScale: 1 },
    stats: { played: Number(d.solvedCount ?? 0), solved: Number(d.solvedCount ?? 0), streak: 0, bestScore: 0, history: [] },
    current: d.current ?? null,
  }),
  // v2 -> v3 : affaires du jour, meilleure série, mode détente, tutoriel.
  2: (d) => {
    const stats = (d.stats ?? {}) as Record<string, unknown>;
    const settings = (d.settings ?? {}) as Record<string, unknown>;
    return {
      ...d,
      settings: { ...settings, relaxed: false },
      stats: { ...stats, bestStreak: Number(stats.streak ?? 0), daily: {} },
      tutorialDone: Number(stats.played ?? 0) > 0,
    };
  },
  // v3 -> v4 : « Animations réduites » (case à cocher) devient un choix à trois positions. Coché reste
  // « réduites » ; décoché (la valeur par défaut, souvent jamais touchée) suit désormais l'appareil.
  3: (d) => {
    const { reducedMotion, ...settings } = (d.settings ?? {}) as Record<string, unknown>;
    return { ...d, settings: { ...settings, motion: reducedMotion === true ? 'reduites' : 'auto' } };
  },
};

export function migrate(version: number, data: Record<string, unknown>): Record<string, unknown> {
  let v = version;
  let d = data;
  while (v < SAVE_VERSION) {
    const m = MIGRATIONS[v];
    if (!m) throw new Error(`Pas de migration depuis la version ${v}`);
    d = m(d);
    v++;
  }
  return d;
}

const DIFFS: Difficulty[] = ['inspecteur', 'commissaire', 'legende'];
const RANKS: Rank[] = ['S', 'A', 'B', 'C', 'X'];
const num = (x: unknown, def: number, min = -Infinity, max = Infinity): number =>
  typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : def;
const bool = (x: unknown, def: boolean): boolean => (typeof x === 'boolean' ? x : def);

/** Assainit des données venues du disque : tout champ invalide reprend sa valeur par défaut. */
export function sanitize(raw: Record<string, unknown>): SaveData {
  const def = defaultSave();
  const s = (raw.settings ?? {}) as Record<string, unknown>;
  const st = (raw.stats ?? {}) as Record<string, unknown>;
  const settings: Settings = {
    sound: bool(s.sound, def.settings.sound),
    volume: num(s.volume, def.settings.volume, 0, 1),
    motion: MOTION_SETTINGS.includes(s.motion as MotionSetting) ? (s.motion as MotionSetting) : def.settings.motion,
    textScale: num(s.textScale, 1, 0.85, 1.4),
    relaxed: bool(s.relaxed, false),
  };
  const history = Array.isArray(st.history)
    ? (st.history as Record<string, unknown>[])
        .filter((h) => h && typeof h.code === 'string')
        .slice(0, 50)
        .map((h): HistoryEntry => ({
          code: String(h.code),
          difficulty: DIFFS.includes(h.difficulty as Difficulty) ? (h.difficulty as Difficulty) : 'commissaire',
          score: num(h.score, 0, 0),
          rank: RANKS.includes(h.rank as Rank) ? (h.rank as Rank) : 'C',
          solved: bool(h.solved, false),
          date: typeof h.date === 'string' ? h.date : '',
          daily: bool(h.daily, false),
        }))
    : [];
  const daily: Record<string, number> = {};
  if (st.daily && typeof st.daily === 'object') {
    for (const [k, v] of Object.entries(st.daily as Record<string, unknown>)) if (/^\d{4}-\d{2}-\d{2}$/.test(k)) daily[k] = num(v, 0, 0);
  }
  const stats: Stats = {
    played: num(st.played, 0, 0), solved: num(st.solved, 0, 0), streak: num(st.streak, 0, 0),
    bestStreak: num(st.bestStreak, 0, 0), bestScore: num(st.bestScore, 0, 0), history, daily,
  };
  let current: CurrentCase | null = null;
  const c = raw.current as Record<string, unknown> | null | undefined;
  if (c && typeof c.seed === 'number' && Array.isArray(c.log)) {
    current = {
      seed: c.seed >>> 0,
      difficulty: DIFFS.includes(c.difficulty as Difficulty) ? (c.difficulty as Difficulty) : 'commissaire',
      relaxed: bool(c.relaxed, false),
      daily: bool(c.daily, false),
      log: (c.log as unknown[]).filter(isGameAction),
      startedAt: typeof c.startedAt === 'string' ? c.startedAt : new Date(0).toISOString(),
    };
  }
  return { settings, stats, current, tutorialDone: bool(raw.tutorialDone, false) };
}

/** `future` : la sauvegarde vient d'une version plus récente du jeu (autre onglet, page pas encore mise à jour). */
export type LoadOutcome = 'ok' | 'migrated' | 'backup' | 'fresh' | 'corrupt' | 'future';

/** Texte d'une sauvegarde écrite par une version plus récente du jeu ? On ne doit ni la lire ni l'écraser. */
export function isFutureSave(text: string | null): boolean {
  if (!text) return false;
  try {
    const env = JSON.parse(text) as Partial<Envelope> | null;
    return !!env && typeof env.v === 'number' && env.v > SAVE_VERSION;
  } catch {
    return false;
  }
}

function decode(text: string | null): { data: SaveData; migrated: boolean } | null {
  if (!text) return null;
  try {
    const env = JSON.parse(text) as Envelope;
    if (!env || typeof env.v !== 'number' || env.v > SAVE_VERSION || typeof env.data !== 'object' || env.data === null) return null;
    if (env.checksum !== checksum(env.data)) return null;
    const migrated = env.v < SAVE_VERSION;
    const data = sanitize(migrate(env.v, env.data as Record<string, unknown>));
    return { data, migrated };
  } catch {
    return null;
  }
}

export function encode(data: SaveData, now = new Date()): string {
  const env: Envelope = { v: SAVE_VERSION, savedAt: now.toISOString(), checksum: checksum(data), data };
  return JSON.stringify(env);
}

export function loadSave(store: KeyValueStore): { data: SaveData; outcome: LoadOutcome } {
  let primaryText: string | null = null;
  try {
    primaryText = store.getItem(SAVE_KEY);
  } catch {
    return { data: defaultSave(), outcome: 'fresh' };
  }
  // Version plus récente : on joue sur une partie neuve sans y toucher (writeSave refusera de l'écraser).
  if (isFutureSave(primaryText)) return { data: defaultSave(), outcome: 'future' };
  const primary = decode(primaryText);
  if (primary) return { data: primary.data, outcome: primary.migrated ? 'migrated' : 'ok' };
  const backup = decode(safeGet(store, BACKUP_KEY));
  if (primaryText) safeSet(store, CORRUPT_KEY, primaryText);
  if (backup) return { data: backup.data, outcome: 'backup' };
  return { data: defaultSave(), outcome: primaryText ? 'corrupt' : 'fresh' };
}

export function writeSave(store: KeyValueStore, data: SaveData): boolean {
  const text = encode(data);
  const previous = safeGet(store, SAVE_KEY);
  // Jamais d'écrasement d'une sauvegarde plus récente : la progression faite dans la nouvelle version passe avant.
  if (isFutureSave(previous)) return false;
  if (previous && decode(previous)) safeSet(store, BACKUP_KEY, previous);
  if (safeSet(store, SAVE_KEY, text)) return true;
  // Stockage plein : on sacrifie la copie de secours et l'archive corrompue, puis on réessaie.
  // La sauvegarde principale (même ancienne) n'est jamais supprimée avant d'avoir été remplacée.
  safeRemove(store, BACKUP_KEY);
  safeRemove(store, CORRUPT_KEY);
  return safeSet(store, SAVE_KEY, text);
}

function safeGet(store: KeyValueStore, key: string): string | null {
  try { return store.getItem(key); } catch { return null; }
}
function safeSet(store: KeyValueStore, key: string, value: string): boolean {
  try { store.setItem(key, value); return true; } catch { return false; }
}
function safeRemove(store: KeyValueStore, key: string): void {
  try { store.removeItem(key); } catch { /* stockage indisponible : rien à libérer */ }
}

export function memoryStore(): KeyValueStore & { dump(): Record<string, string> } {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    dump: () => Object.fromEntries(m),
  };
}

export function browserStore(): KeyValueStore {
  try {
    const ls = globalThis.localStorage;
    const probe = '__kevnoir_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    return memoryStore();
  }
}

export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Enregistre la fin d'une affaire dans les statistiques. */
export function recordResult(data: SaveData, entry: HistoryEntry): SaveData {
  const st = data.stats;
  const streak = entry.solved ? st.streak + 1 : 0;
  const daily = entry.daily && entry.solved ? { ...st.daily, [entry.date]: Math.max(st.daily[entry.date] ?? 0, entry.score) } : st.daily;
  return {
    ...data,
    current: null,
    stats: {
      played: st.played + 1,
      solved: st.solved + (entry.solved ? 1 : 0),
      streak,
      bestStreak: Math.max(st.bestStreak, streak),
      bestScore: Math.max(st.bestScore, entry.score),
      history: [entry, ...st.history].slice(0, 50),
      daily,
    },
  };
}
