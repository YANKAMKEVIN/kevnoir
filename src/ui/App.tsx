import { useEffect } from 'preact/hooks';
import { audio } from '../audio/audio';
import { Toasts } from './components/Toasts';
import { useRefocus } from './focus';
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
  const root = useRefocus<HTMLDivElement>(screen);

  useEffect(() => { audio.configure(settings.sound, settings.volume); }, [settings.sound, settings.volume]);
  useEffect(() => {
    document.documentElement.style.setProperty('--text-scale', String(settings.textScale));
    document.documentElement.classList.toggle('reduced-motion', settings.reducedMotion);
  }, [settings.textScale, settings.reducedMotion]);
  useEffect(() => {
    if (outcome === 'backup') store.toast({ tone: 'info', title: 'Sauvegarde restaurée', text: 'La dernière copie saine a été rechargée.' });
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
