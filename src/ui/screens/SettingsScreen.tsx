import { useState } from 'preact/hooks';
import { audio } from '../../audio/audio';
import { store, useStore } from '../store';
import type { Settings } from '../../save/save';

export function SettingsScreen() {
  const settings = useStore((s) => s.save.settings);
  const [confirmReset, setConfirmReset] = useState(false);
  const set = (patch: Partial<Settings>) => {
    audio.unlock();
    store.updateSave((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  };
  return (
    <div class="paper-screen grain">
      <div class="paper-panel">
        <header class="paper-head">
          <h2>Réglages</h2>
          <button class="link-btn" onClick={() => store.go('titre')}>← Retour</button>
        </header>
        <label class="setting">
          <span><strong>Son</strong><small>Pluie, jazz et bruitages</small></span>
          <input type="checkbox" checked={settings.sound} onChange={(e) => set({ sound: (e.target as HTMLInputElement).checked })} />
        </label>
        <label class="setting">
          <span><strong>Volume</strong></span>
          <input type="range" min={0} max={1} step={0.05} value={settings.volume} onInput={(e) => set({ volume: Number((e.target as HTMLInputElement).value) })} />
        </label>
        <label class="setting">
          <span><strong>Animations réduites</strong><small>Moins de mouvement, pas de pluie animée</small></span>
          <input type="checkbox" checked={settings.reducedMotion} onChange={(e) => set({ reducedMotion: (e.target as HTMLInputElement).checked })} />
        </label>
        <label class="setting">
          <span><strong>Taille du texte</strong></span>
          <select value={String(settings.textScale)} onChange={(e) => set({ textScale: Number((e.target as HTMLSelectElement).value) })}>
            <option value="0.9">Petite</option>
            <option value="1">Normale</option>
            <option value="1.15">Grande</option>
            <option value="1.3">Très grande</option>
          </select>
        </label>
        <label class="setting">
          <span><strong>Mode détente</strong><small>Pas de limite de temps (nouvelles affaires)</small></span>
          <input type="checkbox" checked={settings.relaxed} onChange={(e) => set({ relaxed: (e.target as HTMLInputElement).checked })} />
        </label>
        <div class="setting danger">
          <span><strong>Effacer la progression</strong><small>Statistiques, archives et affaire en cours</small></span>
          {confirmReset
            ? <button class="deco-btn is-danger" onClick={() => { store.resetAll(); setConfirmReset(false); }}><span>Confirmer</span></button>
            : <button class="link-btn" onClick={() => setConfirmReset(true)}>Effacer</button>}
        </div>
      </div>
    </div>
  );
}
