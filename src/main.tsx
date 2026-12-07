import './styles/fonts.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/courier-prime/400.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/presse.css';
import './styles/screens.css';
import './styles/game.css';
import { render } from 'preact';
import { App } from './ui/App';
import { store } from './ui/store';
import { initNatif, isNative } from './native/natif';
import { ongletPrecedent } from './native/retour';
import { art } from './ui/assets';

const root = document.getElementById('app');
if (root) render(<App />, root);

// Accès de test (bot de parcours Playwright) : lecture de l'état et actions du moteur.
(window as unknown as { __KEVNOIR__: unknown }).__KEVNOIR__ = { store };

// Appli Android et iOS : bouton retour (comme Échap) et passage en arrière-plan.
const fenetre = (): boolean => !!document.querySelector('[role=dialog][aria-modal=true]');
/** Lien « ← Retour » d'un sous-menu du titre (grade, code d'un dossier). */
const retourSousMenu = (): HTMLButtonElement | undefined =>
  [...document.querySelectorAll<HTMLButtonElement>('.title-content .link-btn')].find((b) => b.textContent?.trim().startsWith('←'));
initNatif({
  etatRetour: () => { const s = store.get(); return { ecran: s.screen, fenetre: fenetre(), sousMenu: !!retourSousMenu(), onglet: s.tab }; },
  retour: (a) => {
    // Les fenêtres se ferment sur Échap (écouté sur le document, voir ui/focus.ts).
    if (a === 'fermer') document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    else if (a === 'sousMenu') retourSousMenu()?.click();
    else if (a === 'onglet') store.tab(ongletPrecedent(store.get().tab));
    else { store.flush(); store.go('titre'); }
  },
  // L'appli passe derrière : l'affaire est enregistrée tout de suite (le système peut la fermer).
  veille: (cachee) => { if (cachee) store.flush(); },
});

// Dans l'appli, les fichiers sont déjà embarqués : pas de service worker.
// Dans l'appli, le journal natif dit si les illustrations se décodent (vérifié sur le simulateur iOS).
if (isNative()) {
  const urls = [art('titre'), art('bureau'), art('liege')];
  void Promise.all(urls.map((u) => { const i = new Image(); i.src = u; return i.decode().then(() => 1, () => 0); }))
    .then((ok) => console.info(`KEVNOIR illustrations ${ok.reduce<number>((a, b) => a + b, 0)}/${urls.length}`));
}

if (import.meta.env.PROD && !isNative() && 'serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => undefined); });
}
