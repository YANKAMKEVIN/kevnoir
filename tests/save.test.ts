import { describe, expect, it } from 'vitest';
import {
  BACKUP_KEY, CORRUPT_KEY, SAVE_KEY, SAVE_VERSION, defaultSave, encode, loadSave, memoryStore, migrate, recordResult,
  sanitize, writeSave, type KeyValueStore,
} from '../src/save/save';
import { hashString } from '../src/core/rng';

describe('sauvegarde versionnée', () => {
  it('aller-retour sans perte', () => {
    const kv = memoryStore();
    const data = { ...defaultSave(), tutorialDone: true, current: { seed: 99, difficulty: 'legende' as const, relaxed: false, daily: false, log: [{ t: 'travel' as const, loc: 'docks' as const }], startedAt: '2026-11-26T00:00:00.000Z' } };
    expect(writeSave(kv, data)).toBe(true);
    const { data: back, outcome } = loadSave(kv);
    expect(outcome).toBe('ok');
    expect(back).toEqual(data);
  });

  it('première ouverture : sauvegarde neuve', () => {
    expect(loadSave(memoryStore())).toEqual({ data: defaultSave(), outcome: 'fresh' });
  });

  it('une sauvegarde corrompue bascule sur la copie de secours', () => {
    const kv = memoryStore();
    writeSave(kv, { ...defaultSave(), tutorialDone: true });
    writeSave(kv, { ...defaultSave(), tutorialDone: true, stats: { ...defaultSave().stats, played: 3 } });
    kv.setItem(SAVE_KEY, kv.getItem(SAVE_KEY)!.replace('"played":3', '"played":9999'));
    const { data, outcome } = loadSave(kv);
    expect(outcome).toBe('backup');
    expect(data.tutorialDone).toBe(true);
    expect(data.stats.played).toBe(0);
    expect(kv.getItem(CORRUPT_KEY)).toContain('9999');
  });

  it('JSON illisible sans copie : nouvelle partie signalée', () => {
    const kv = memoryStore();
    kv.setItem(SAVE_KEY, '{oups');
    expect(loadSave(kv).outcome).toBe('corrupt');
  });

  it('une sauvegarde d’une version future n’est ni lue ni écrasée', () => {
    const kv = memoryStore();
    const data = defaultSave();
    const text = JSON.stringify({ v: SAVE_VERSION + 1, savedAt: '', checksum: hashString(JSON.stringify(data)).toString(36), data });
    kv.setItem(SAVE_KEY, text);
    expect(loadSave(kv)).toEqual({ data: defaultSave(), outcome: 'future' });
    // Ni mise de côté comme « corrompue », ni remplacée par une écriture de cette version.
    expect(kv.getItem(CORRUPT_KEY)).toBeNull();
    expect(writeSave(kv, { ...defaultSave(), tutorialDone: true })).toBe(false);
    expect(kv.getItem(SAVE_KEY)).toBe(text);
    expect(kv.getItem(BACKUP_KEY)).toBeNull();
  });

  it('migre v3 → v4 : « Animations réduites » cochée reste réduite, décochée suit l’appareil', () => {
    const v3 = (reducedMotion: boolean) => ({
      settings: { sound: true, volume: 0.5, reducedMotion, textScale: 1.15, relaxed: true },
      stats: { played: 2, solved: 1, streak: 1, bestStreak: 1, bestScore: 900, history: [], daily: {} },
      current: null, tutorialDone: true,
    });
    for (const [flag, motion] of [[true, 'reduites'], [false, 'auto']] as const) {
      const kv = memoryStore();
      const d = v3(flag);
      kv.setItem(SAVE_KEY, JSON.stringify({ v: 3, savedAt: '', checksum: hashString(JSON.stringify(d)).toString(36), data: d }));
      const { data, outcome } = loadSave(kv);
      expect(outcome).toBe('migrated');
      expect(data.settings).toEqual({ sound: true, volume: 0.5, motion, textScale: 1.15, relaxed: true });
      expect(data.stats.bestScore).toBe(900);
    }
  });

  it('assainit un réglage d’animations inconnu', () => {
    expect(sanitize({ settings: { motion: 'turbo' } }).settings.motion).toBe('auto');
    expect(sanitize({ settings: { motion: 'completes' } }).settings.motion).toBe('completes');
  });

  it('migre une sauvegarde v1 jusqu’à la version courante', () => {
    const v1 = { settings: { sound: false }, solvedCount: 4, current: null };
    const kv = memoryStore();
    kv.setItem(SAVE_KEY, JSON.stringify({ v: 1, savedAt: '', checksum: hashString(JSON.stringify(v1)).toString(36), data: v1 }));
    const { data, outcome } = loadSave(kv);
    expect(outcome).toBe('migrated');
    expect(data.settings.sound).toBe(false);
    expect(data.settings.relaxed).toBe(false);
    expect(data.stats.solved).toBe(4);
    expect(data.stats.daily).toEqual({});
    expect(data.tutorialDone).toBe(true);
  });

  it('migrate échoue proprement sans chemin', () => {
    expect(() => migrate(0, {})).toThrow();
  });

  it('assainit les données invalides', () => {
    const s = sanitize({ settings: { volume: 9, textScale: 'x', sound: 'oui' }, stats: { played: -3, history: [{ code: 'AAA-BBB', difficulty: 'dieu', rank: 'Z' }, null], daily: { 'pas-une-date': 4, '2026-11-26': 1200 } }, current: { seed: 'x' } });
    expect(s.settings.volume).toBe(1);
    expect(s.settings.textScale).toBe(1);
    expect(s.settings.sound).toBe(true);
    expect(s.stats.played).toBe(0);
    expect(s.stats.history).toEqual([{ code: 'AAA-BBB', difficulty: 'commissaire', score: 0, rank: 'C', solved: false, date: '', daily: false }]);
    expect(s.stats.daily).toEqual({ '2026-11-26': 1200 });
    expect(s.current).toBeNull();
  });

  it('survit à un stockage qui lève des exceptions', () => {
    const broken: KeyValueStore = { getItem: () => { throw new Error('quota'); }, setItem: () => { throw new Error('quota'); }, removeItem: () => undefined };
    expect(loadSave(broken).outcome).toBe('fresh');
    expect(writeSave(broken, defaultSave())).toBe(false);
  });

  it('garde la version précédente comme secours', () => {
    const kv = memoryStore();
    writeSave(kv, defaultSave());
    const first = kv.getItem(SAVE_KEY);
    writeSave(kv, { ...defaultSave(), tutorialDone: true });
    expect(kv.getItem(BACKUP_KEY)).toBe(first);
  });

  it('enregistre résultats, séries et affaires du jour', () => {
    let d = defaultSave();
    const entry = { code: 'AAA-BBB', difficulty: 'commissaire' as const, score: 1500, rank: 'A' as const, solved: true, date: '2026-11-26', daily: true };
    d = recordResult(d, entry);
    d = recordResult(d, { ...entry, score: 1300 });
    expect(d.stats).toMatchObject({ played: 2, solved: 2, streak: 2, bestStreak: 2, bestScore: 1500 });
    expect(d.stats.daily['2026-11-26']).toBe(1500);
    d = recordResult(d, { ...entry, solved: false, score: 0, rank: 'X', daily: false });
    expect(d.stats.streak).toBe(0);
    expect(d.stats.bestStreak).toBe(2);
    expect(d.current).toBeNull();
  });

  it('encode inclut version et somme de contrôle', () => {
    const env = JSON.parse(encode(defaultSave()));
    expect(env.v).toBe(SAVE_VERSION);
    expect(typeof env.checksum).toBe('string');
  });
});

describe('stockage plein ou indisponible', () => {
  /** Stockage à quota : refuse toute écriture qui dépasserait `limit` caractères au total. */
  function quotaStore(limit: number): KeyValueStore & { m: Map<string, string> } {
    const m = new Map<string, string>();
    const size = () => [...m.values()].reduce((n, v) => n + v.length, 0);
    return {
      m,
      getItem: (k) => m.get(k) ?? null,
      setItem: (k, v) => {
        const prev = m.get(k)?.length ?? 0;
        if (size() - prev + v.length > limit) throw new DOMException('quota', 'QuotaExceededError');
        m.set(k, v);
      },
      removeItem: (k) => void m.delete(k),
    };
  }

  it('stockage plein : libère la copie de secours pour écrire la sauvegarde principale', () => {
    const small = defaultSave();
    const big = { ...defaultSave(), stats: { ...defaultSave().stats, played: 12345, history: Array.from({ length: 40 }, () => ({ code: 'AAA-BBB', difficulty: 'commissaire' as const, score: 1, rank: 'C' as const, solved: true, date: '2026-01-01', daily: false })) } };
    const a = encode(small).length;
    const b = encode(big).length;
    // Assez de place pour la grosse sauvegarde seule, pas pour elle + la copie de secours.
    const kv = quotaStore(b + Math.floor(a / 2));
    expect(writeSave(kv, small)).toBe(true);
    expect(writeSave(kv, big)).toBe(true);
    expect(kv.getItem(BACKUP_KEY)).toBeNull();
    expect(loadSave(kv).data.stats.played).toBe(12345);
  });

  it('stockage totalement plein : échec signalé, ancienne sauvegarde intacte', () => {
    const kv = quotaStore(10_000);
    writeSave(kv, defaultSave());
    const before = kv.getItem(SAVE_KEY);
    kv.setItem('autre-appli', 'x'.repeat(10_000 - kv.m.get(SAVE_KEY)!.length - (kv.m.get(BACKUP_KEY)?.length ?? 0)));
    const huge = { ...defaultSave(), stats: { ...defaultSave().stats, history: Array.from({ length: 50 }, () => ({ code: 'AAA-BBB', difficulty: 'commissaire' as const, score: 1, rank: 'C' as const, solved: true, date: '2026-01-01', daily: false })) } };
    expect(writeSave(kv, huge)).toBe(false);
    expect(kv.getItem(SAVE_KEY)).toBe(before);
    expect(loadSave(kv).outcome).toBe('ok');
  });

  it('JSON valide mais enveloppe absurde : traité comme corrompu', () => {
    for (const text of ['null', '[]', '42', '{"v":"3"}', '{"v":3,"data":null}', '{"v":3,"data":{},"checksum":"faux"}']) {
      const kv = memoryStore();
      kv.setItem(SAVE_KEY, text);
      expect(loadSave(kv), text).toEqual({ data: defaultSave(), outcome: 'corrupt' });
    }
  });

  it('localStorage absent : le navigateur retombe sur un stockage en mémoire', async () => {
    const { browserStore } = await import('../src/save/save');
    const g = globalThis as { localStorage?: unknown };
    const saved = g.localStorage;
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => { throw new Error('SecurityError'); } });
    try {
      const kv = browserStore();
      expect(writeSave(kv, defaultSave())).toBe(true);
      expect(loadSave(kv).outcome).toBe('ok');
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: saved, writable: true });
    }
  });
});
