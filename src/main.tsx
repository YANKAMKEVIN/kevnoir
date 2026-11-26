import '@fontsource/limelight/400.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/courier-prime/400.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/screens.css';
import './styles/game.css';
import { render } from 'preact';
import { App } from './ui/App';
import { store } from './ui/store';

const root = document.getElementById('app');
if (root) render(<App />, root);

// Accès de test (bot de parcours Playwright) : lecture de l'état et actions du moteur.
(window as unknown as { __KEVNOIR__: unknown }).__KEVNOIR__ = { store };

if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => undefined); });
}
