import { useState } from 'preact/hooks';
import { audio } from '../../audio/audio';
import { store, useStore } from '../store';
import type { MotionSetting, Settings } from '../../save/save';
import { useEscape } from '../focus';
import { useSystemReduced } from '../motion';

export function SettingsScreen() {
  const settings = useStore((s) => s.save.settings);
  const [confirmReset, setConfirmReset] = useState(false);
  const system = useSystemReduced();
  // Échap : annule d'abord une confirmation d'effacement en suspens, sinon revient au titre.
  useEscape(() => (confirmReset ? setConfirmReset(false) : store.go('titre')));
  const set = (patch: Partial<Settings>) => {
    audio.unlock();
    store.updateSave((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  };
  return (
    <div class="paper-screen grain">
      <div class="chemise">
      <p class="chemise-onglet" aria-hidden="true">Service des enquêtes · réglages</p>
      <div class="chemise-fond">
      <div class="paper-panel agrafe">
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
          <span>
            <strong>Animations</strong>
            <small>Réduites : moins de mouvement, pas de pluie animée{settings.motion === 'auto' ? ` (appareil : ${system ? 'réduites' : 'complètes'})` : ''}</small>
          </span>
          <select value={settings.motion} onChange={(e) => set({ motion: (e.target as HTMLSelectElement).value as MotionSetting })}>
            <option value="auto">Selon l’appareil</option>
            <option value="reduites">Réduites</option>
            <option value="completes">Complètes</option>
          </select>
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
      </div>
    </div>
  );
}
