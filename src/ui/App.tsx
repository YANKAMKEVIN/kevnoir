import { useEffect, useRef } from 'preact/hooks';
import { audio } from '../audio/audio';
import { Toasts } from './components/Toasts';
import { refocus } from './focus';
import { useReducedMotion } from './motion';
import { ArchivesScreen } from './screens/ArchivesScreen';
import { BriefingScreen } from './screens/BriefingScreen';
import { GameShell } from './screens/GameShell';
import { SettingsScreen } from './screens/SettingsScreen';
import { TitleScreen } from './screens/TitleScreen';
import { VerdictScreen } from './screens/VerdictScreen';
import { store, useStore } from './store';

export function App() {
  const screen = useStore((s) => s.screen);
  const settings = useStore((s) => s.save.settings);
  const outcome = useStore((s) => s.loadOutcome);
  const root = useRef<HTMLDivElement>(null);
  // Changement d'écran : si le focus est perdu, il va au contenu de l'enquête quand il y en a un
  // (sinon à l'application). Sans cela, selon l'ordre des effets, l'enquête s'ouvrait parfois avec
  // le focus sur le conteneur général au lieu de la scène.
  useEffect(() => { refocus(root.current?.querySelector<HTMLElement>('main.stage') ?? root.current); }, [screen]);
  const reduced = useReducedMotion();

  useEffect(() => { audio.configure(settings.sound, settings.volume); }, [settings.sound, settings.volume]);
  useEffect(() => {
    document.documentElement.style.setProperty('--text-scale', String(settings.textScale));
  }, [settings.textScale]);
  useEffect(() => { document.documentElement.classList.toggle('reduced-motion', reduced); }, [reduced]);
  useEffect(() => {
    if (outcome === 'backup') store.toast({ tone: 'info', title: 'Sauvegarde restaurée', text: 'La dernière copie saine a été rechargée.' });
    if (outcome === 'future') store.toast({ tone: 'bad', title: 'Version plus récente', text: 'Votre progression vient d’une version plus récente du jeu : rechargez la page pour la retrouver.' });
    if (outcome === 'corrupt') store.toast({ tone: 'bad', title: 'Sauvegarde illisible', text: 'Une nouvelle partie commence.' });
  }, []);

  return (
    <div class={`app screen-${screen}`} ref={root} tabIndex={-1} onPointerDown={() => audio.unlock()}>
      {screen === 'titre' && <TitleScreen />}
      {screen === 'briefing' && <BriefingScreen />}
      {screen === 'enquete' && <GameShell />}
      {screen === 'verdict' && <VerdictScreen />}
      {screen === 'archives' && <ArchivesScreen />}
      {screen === 'reglages' && <SettingsScreen />}
      <Toasts />
    </div>
  );
}
