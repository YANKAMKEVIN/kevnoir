import type { ComponentChildren } from 'preact';
import { audio } from '../../audio/audio';
import { Clock } from '../components/Clock';
import { useRefocus } from '../focus';
import { bouclage } from '../presse/edition';
import { store, useStore, type Tab } from '../store';
import { AccuseView } from './AccuseView';
import { BoardView } from './BoardView';
import { CityView } from './CityView';
import { InterrogationView } from './InterrogationView';
import { NotebookView } from './NotebookView';
import { SceneView } from './SceneView';
import { SuspectsView } from './SuspectsView';

const NAV: { tab: Tab; label: string; icon: ComponentChildren; match: Tab[] }[] = [
  { tab: 'ville', label: 'Ville', match: ['ville', 'scene'], icon: <path d="M3 20V9l5-3v14M8 20V4l6 3v13M14 20V11l7-2v11M2 20h20" /> },
  { tab: 'suspects', label: 'Suspects', match: ['suspects', 'interrogatoire'], icon: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-7 8-7s8 3 8 7" /> },
  { tab: 'tableau', label: 'Tableau', match: ['tableau'], icon: <path d="M3 4h18v14H3zM7 8l4 3 3-2 4 4M12 18v3" /> },
  { tab: 'carnet', label: 'Carnet', match: ['carnet'], icon: <path d="M6 3h11a1 1 0 0 1 1 1v17l-3-2-3 2-3-2-3 2V4a1 1 0 0 1 1-1zM9 8h6M9 12h6" /> },
  { tab: 'accuser', label: 'Accuser', match: ['accuser'], icon: <path d="M4 20l7-7M9 5l10 10M14 3l7 7-3 3-7-7z" /> },
];

export function GameShell() {
  const game = useStore((s) => s.game);
  const tab = useStore((s) => s.tab);
  const focus = useStore((s) => s.focusPerson);
  const stage = useRefocus<HTMLElement>(`${tab}:${focus ?? ''}`);
  if (!game) return null;
  const { cf } = game;
  // Le dock reste en place : on emmène quand même le focus clavier vers le contenu du nouvel onglet.
  const go = (t: Tab) => { audio.play('click'); store.tab(t); stage.current?.focus({ preventScroll: true }); };

  return (
    <div class={`shell tab-${tab}`}>
      <header class="hud">
        <button class="hud-menu" onClick={() => { audio.play('click'); store.flush(); store.go('titre'); }} aria-label="Retour au menu">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
        <div class="hud-title">
          <span class="hud-kicker">Affaire {cf.code}</span>
          <strong>{cf.title}</strong>
        </div>
        <Clock startMinute={cf.startMinute} elapsed={game.minute} budget={cf.timeBudget} relaxed={game.relaxed} />
        <i class="hud-filet" style={{ '--t': bouclage(game.minute, cf.timeBudget, game.relaxed) }} aria-hidden="true" data-testid="bouclage" />
      </header>
      <main class="stage" ref={stage} tabIndex={-1}>
        {tab === 'ville' && <CityView />}
        {tab === 'scene' && <SceneView />}
        {tab === 'suspects' && <SuspectsView />}
        {tab === 'interrogatoire' && <InterrogationView />}
        {tab === 'tableau' && <BoardView />}
        {tab === 'carnet' && <NotebookView />}
        {tab === 'accuser' && <AccuseView />}
      </main>
      <nav class="dock" aria-label="Navigation de l’enquête">
        {NAV.map((n) => (
          <button key={n.tab} class={`dock-btn ${n.match.includes(tab) ? 'is-active' : ''} ${n.tab === 'accuser' ? 'is-accuse' : ''}`} onClick={() => go(n.tab)} data-nav={n.tab}>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">{n.icon}</svg>
            <span>{n.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
