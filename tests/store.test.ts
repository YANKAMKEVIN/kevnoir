import { describe, expect, it } from 'vitest';
import { Store } from '../src/ui/store';
import { memoryStore, loadSave } from '../src/save/save';
import { nextBotAction } from '../src/engine/bot';

describe('contrôleur de partie (store)', () => {
  it('démarre, joue, sauvegarde, reprend et termine une affaire', () => {
    const kv = memoryStore();
    const st = new Store(kv);
    st.startCase({ seed: 4242, difficulty: 'commissaire' });
    expect(st.get().screen).toBe('briefing');
    for (let i = 0; i < 12; i++) {
      const a = nextBotAction(st.get().game!);
      if (!a || a.t === 'accuse') break;
      st.dispatch(a);
    }
    st.flush();
    const minute = st.get().game!.minute;
    expect(loadSave(kv).data.current?.log.length).toBeGreaterThan(0);

    // Nouvelle session : on reprend exactement au même point.
    const st2 = new Store(kv);
    expect(st2.resume()).toBe(true);
    expect(st2.get().game!.minute).toBe(minute);

    let guard = 0;
    while (st2.get().screen !== 'verdict' && guard++ < 300) {
      const a = nextBotAction(st2.get().game!);
      if (!a) break;
      st2.dispatch(a);
    }
    expect(st2.get().screen).toBe('verdict');
    const saved = loadSave(kv).data;
    expect(saved.current).toBeNull();
    expect(saved.stats.played).toBe(1);
    expect(saved.stats.history[0]?.code).toBe(st2.get().game!.cf.code);
  });

  it('une action invalide affiche un message sans casser l’état', () => {
    const st = new Store(memoryStore());
    st.startCase({ seed: 1, difficulty: 'inspecteur' });
    const before = st.get().game;
    expect(st.dispatch({ t: 'search', slot: 'x' })).toBeNull();
    expect(st.get().game).toBe(before);
    expect(st.get().toasts.length).toBe(1);
  });

  it('abandonner efface l’affaire en cours', () => {
    const kv = memoryStore();
    const st = new Store(kv);
    st.startCase({ seed: 1, difficulty: 'inspecteur' });
    st.abandon();
    st.flush();
    expect(loadSave(kv).data.current).toBeNull();
    expect(new Store(kv).resume()).toBe(false);
  });
});

describe('contrôleur : sauvegarde en échec', () => {
  it('prévient une seule fois quand le stockage refuse d’écrire, et la partie continue', () => {
    const kv = { getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: () => undefined };
    const st = new Store(kv);
    st.startCase({ seed: 7, difficulty: 'inspecteur' });
    st.flush();
    expect(st.saveFailed).toBe(true);
    expect(st.get().toasts.filter((t) => t.title === 'Sauvegarde impossible')).toHaveLength(1);
    st.dispatch({ t: 'travel', loc: st.get().game!.cf.crimeScene });
    st.flush();
    expect(st.get().toasts.filter((t) => t.title === 'Sauvegarde impossible')).toHaveLength(1);
    expect(st.get().game!.location).toBe(st.get().game!.cf.crimeScene);
  });
});
