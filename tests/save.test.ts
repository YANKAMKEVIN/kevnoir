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

  it('refuse une sauvegarde d’une version future', () => {
    const kv = memoryStore();
    const data = defaultSave();
    kv.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_VERSION + 1, savedAt: '', checksum: hashString(JSON.stringify(data)).toString(36), data }));
    expect(loadSave(kv).outcome).toBe('corrupt');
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
