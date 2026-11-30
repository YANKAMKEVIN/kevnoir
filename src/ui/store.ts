import { useEffect, useState } from 'preact/hooks';
import { dailySeed, randomSeed } from '../core/rng';
import type { Difficulty } from '../core/types';
import { apply, newGame, replay, type GameAction, type GameEvent, type GameState } from '../engine/game';
import { computeScore } from '../engine/scoring';
import {
  browserStore, defaultSave, loadSave, recordResult, todayKey, writeSave,
  type KeyValueStore, type LoadOutcome, type SaveData,
} from '../save/save';

export type Screen = 'titre' | 'briefing' | 'enquete' | 'verdict' | 'archives' | 'reglages';
export type Tab = 'ville' | 'scene' | 'suspects' | 'interrogatoire' | 'tableau' | 'carnet' | 'accuser';

export interface Toast { id: number; tone: 'info' | 'good' | 'bad' | 'clue'; title: string; text?: string }

export interface UiState {
  screen: Screen;
  tab: Tab;
  focusPerson: string | null;
  game: GameState | null;
  save: SaveData;
  loadOutcome: LoadOutcome;
  toasts: Toast[];
  lastEvent: GameEvent | null;
  /** Pour l'affaire du jour */
  daily: boolean;
}

type Listener = () => void;

export class Store {
  private state: UiState;
  private listeners = new Set<Listener>();
  private kv: KeyValueStore;
  private toastId = 0;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  /** Vrai tant que la dernière écriture a échoué (stockage plein ou bloqué) : on ne prévient qu'une fois. */
  private saveFailing = false;

  constructor(kv: KeyValueStore = browserStore()) {
    this.kv = kv;
    const { data, outcome } = loadSave(kv);
    this.state = {
      screen: 'titre', tab: 'ville', focusPerson: null, game: null, save: data, loadOutcome: outcome,
      toasts: [], lastEvent: null, daily: false,
    };
  }

  get(): UiState { return this.state; }

  /** La dernière tentative d'écriture a-t-elle échoué ? */
  get saveFailed(): boolean { return this.saveFailing; }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private set(patch: Partial<UiState>): void {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn();
  }

  // --- Sauvegarde
  private persist(immediate = false): void {
    const run = () => {
      this.saveTimer = null;
      const ok = writeSave(this.kv, this.state.save);
      if (!ok && !this.saveFailing) {
        this.toast(this.state.loadOutcome === 'future'
          ? { tone: 'bad', title: 'Sauvegarde protégée', text: 'Une version plus récente du jeu a enregistré votre progression : rechargez la page pour la retrouver.' }
          : { tone: 'bad', title: 'Sauvegarde impossible', text: 'Le stockage du navigateur est plein ou bloqué. La partie continue, mais ne sera pas conservée.' });
      }
      this.saveFailing = !ok;
    };
    if (this.saveTimer) clearTimeout(this.saveTimer);
    if (immediate) run();
    else this.saveTimer = setTimeout(run, 250);
  }

  flush(): void { this.persist(true); }

  updateSave(fn: (s: SaveData) => SaveData): void {
    this.set({ save: fn(this.state.save) });
    this.persist();
  }

  // --- Navigation
  go(screen: Screen): void { this.set({ screen, toasts: [] }); }
  tab(tab: Tab, focusPerson: string | null = this.state.focusPerson): void { this.set({ tab, focusPerson }); }

  toast(t: Omit<Toast, 'id'>): void {
    const toast = { ...t, id: ++this.toastId };
    this.set({ toasts: [...this.state.toasts.slice(-1), toast] });
    setTimeout(() => this.set({ toasts: this.state.toasts.filter((x) => x.id !== toast.id) }), 3200);
  }

  // --- Partie
  startCase(opts: { seed?: number; difficulty: Difficulty; daily?: boolean }): void {
    const daily = !!opts.daily;
    const seed = opts.seed ?? (daily ? dailySeed(new Date()) : randomSeed());
    const relaxed = this.state.save.settings.relaxed;
    const game = newGame(seed, opts.difficulty, relaxed);
    this.set({ game, screen: 'briefing', tab: 'ville', focusPerson: null, daily, lastEvent: null });
    this.updateSave((s) => ({ ...s, current: { seed, difficulty: opts.difficulty, relaxed, daily, log: [], startedAt: new Date().toISOString() } }));
  }

  resume(): boolean {
    const c = this.state.save.current;
    if (!c) return false;
    try {
      const game = replay(c.seed, c.difficulty, c.relaxed, c.log);
      this.set({ game, screen: game.status === 'verdict' ? 'verdict' : 'enquete', tab: game.location ? 'scene' : 'ville', daily: c.daily });
      return true;
    } catch {
      this.updateSave((s) => ({ ...s, current: null }));
      return false;
    }
  }

  abandon(): void {
    this.updateSave((s) => ({ ...s, current: null }));
    this.set({ game: null, screen: 'titre' });
  }

  dispatch(action: GameAction): GameEvent | null {
    const g = this.state.game;
    if (!g) return null;
    const r = apply(g, action);
    if (!r.ok) {
      this.toast({ tone: 'bad', title: r.reason });
      return null;
    }
    const wasAube = g.status !== 'aube' && r.state.status === 'aube';
    this.set({ game: r.state, lastEvent: r.event });
    this.updateSave((s) => (s.current ? { ...s, current: { ...s.current, log: r.state.log } } : s));
    if (wasAube) {
      this.toast({ tone: 'bad', title: 'L’aube se lève', text: 'Plus le temps d’enquêter. Il faut accuser maintenant.' });
      this.set({ tab: 'accuser' });
    }
    if (r.event.kind === 'verdict') this.finish(r.state);
    return r.event;
  }

  private finish(g: GameState): void {
    const sc = computeScore(g);
    this.updateSave((s) => recordResult(s, {
      code: g.cf.code, difficulty: g.difficulty, score: sc.total, rank: sc.rank, solved: sc.solved,
      date: caseDay(s, this.state.daily, new Date()), daily: this.state.daily,
    }));
    this.flush();
    this.set({ screen: 'verdict', toasts: [] });
  }

  completeTutorial(): void { this.updateSave((s) => ({ ...s, tutorialDone: true })); }

  resetAll(): void {
    this.set({ save: defaultSave(), game: null, screen: 'titre' });
    this.flush();
  }
}

/**
 * Jour auquel rattacher une affaire terminée. L'affaire du jour appartient au jour où elle a été
 * ouverte : terminée après minuit, elle marquait à tort l'affaire du lendemain comme « résolue
 * aujourd'hui » (bouton désactivé sans l'avoir jouée).
 */
export function caseDay(save: SaveData, daily: boolean, now: Date): string {
  const started = save.current?.startedAt ? new Date(save.current.startedAt) : null;
  // Date absente des anciennes sauvegardes (remplacée par l'époque 0) : on garde le jour courant.
  if (daily && started && started.getTime() > 0) return todayKey(started);
  return todayKey(now);
}

export const store = new Store();

export function useStore<T>(select: (s: UiState) => T): T {
  const [val, setVal] = useState(() => select(store.get()));
  useEffect(() => {
    const update = () => setVal(() => select(store.get()));
    update();
    return store.subscribe(update);
  }, []);
  return val;
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => store.flush());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') store.flush(); });
}
