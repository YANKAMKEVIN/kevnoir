import { useState } from 'preact/hooks';
import { audio } from '../../audio/audio';
import { codeToSeed, dailySeed, seedToCode } from '../../core/rng';
import type { Difficulty } from '../../core/types';
import { DIFFICULTY } from '../../engine/rules';
import { todayKey } from '../../save/save';
import { art, artSrcSet } from '../assets';
import { Rain } from '../components/Rain';
import { useEscape, useRefocus } from '../focus';
import { useReducedMotion } from '../motion';
import { store, useStore } from '../store';

const DIFFS: Difficulty[] = ['inspecteur', 'commissaire', 'legende'];

export function TitleScreen() {
  const save = useStore((s) => s.save);
  const reduced = useReducedMotion();
  const [panel, setPanel] = useState<'menu' | 'nouvelle' | 'code'>('menu');
  const [daily, setDaily] = useState(false);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  /** Dossier rouvert par son code : le grade se choisit ensuite, comme pour une nouvelle affaire. */
  const [codeSeed, setCodeSeed] = useState<number | null>(null);
  const content = useRefocus<HTMLDivElement>(panel);
  const doneToday = save.stats.daily[todayKey()] !== undefined;

  const click = (fn: () => void) => () => { audio.unlock(); audio.play('click'); fn(); };
  const start = (difficulty: Difficulty) => {
    audio.unlock();
    audio.play('paper');
    store.startCase(codeSeed !== null ? { seed: codeSeed, difficulty } : { difficulty, daily });
  };
  const back = () => { setCodeSeed(null); setPanel('menu'); };
  // Échap dans un sous-panneau (grade, code du dossier) : retour au menu, comme « ← Retour ».
  useEscape(back, panel !== 'menu');
  const choose = (isDaily: boolean) => { setDaily(isDaily); setCodeSeed(null); setPanel('nouvelle'); };

  return (
    <div class="title-screen grain">
      <img class="title-art" src={art('titre')} srcSet={artSrcSet('titre')} sizes="100vw" alt="" />
      <div class="title-shade" />
      <Rain density={1.2} reduced={reduced} />
      <div class="title-content" ref={content} tabIndex={-1}>
        <div class="logo">
          <span class="logo-kicker">Les nuits de Vellune</span>
          <h1 class="logo-word">Kevnoir</h1>
          <span class="logo-rule" aria-hidden="true"><i /><b /><i /></span>
          <p class="logo-tag">Chaque nuit, un nouveau crime. Une seule vérité.</p>
        </div>

        {panel === 'menu' && (
          <nav class="title-menu" aria-label="Menu principal">
            {save.current && (
              <button class="deco-btn is-primary" onClick={click(() => store.resume())}>
                <span>Reprendre l’enquête</span><small>Affaire {seedToCode(save.current.seed)}</small>
              </button>
            )}
            <button class="deco-btn" onClick={click(() => choose(true))} disabled={doneToday}>
              <span>Affaire du jour</span><small>{doneToday ? 'Résolue aujourd’hui' : `N° ${seedToCode(dailySeed(new Date()))}`}</small>
            </button>
            <button class={`deco-btn ${save.current ? '' : 'is-primary'}`} onClick={click(() => choose(false))}>
              <span>Nouvelle affaire</span><small>Un crime inédit</small>
            </button>
            <button class="deco-btn" onClick={click(() => setPanel('code'))}>
              <span>Rouvrir un dossier</span><small>Par son code</small>
            </button>
            <div class="title-row">
              <button class="link-btn" onClick={click(() => store.go('archives'))}>Archives</button>
              <span aria-hidden="true">◆</span>
              <button class="link-btn" onClick={click(() => store.go('reglages'))}>Réglages</button>
            </div>
          </nav>
        )}

        {panel === 'nouvelle' && (
          <div class="title-menu" role="group" aria-label="Choisir la difficulté">
            <p class="panel-title">{codeSeed !== null ? `Dossier ${seedToCode(codeSeed)}` : daily ? 'Affaire du jour' : 'Votre grade'}</p>
            {save.current && (
              <p class="panel-warn" role="note">L’affaire en cours ({seedToCode(save.current.seed)}) sera abandonnée.</p>
            )}
            {DIFFS.map((d) => (
              <button key={d} class={`deco-btn ${d === 'commissaire' ? 'is-primary' : ''}`} onClick={() => start(d)} data-difficulty={d}>
                <span>{DIFFICULTY[d].label}</span><small>{DIFFICULTY[d].blurb}</small>
              </button>
            ))}
            <button class="link-btn" onClick={click(back)}>← Retour</button>
          </div>
        )}

        {panel === 'code' && (
          <form class="title-menu" onSubmit={(e) => {
            e.preventDefault();
            const seed = codeToSeed(code);
            if (seed === null) { setCodeError('Code invalide. Format : ABC-DEF'); audio.play('bad'); return; }
            // Le grade change le temps et les pistes de l'affaire : on le demande, pour retrouver
            // exactement le dossier partagé (« affaire K7Q-2MX (Légende) »).
            audio.unlock();
            audio.play('click');
            setDaily(false);
            setCodeSeed(seed);
            setPanel('nouvelle');
          }}>
            <p class="panel-title">Code du dossier</p>
            <input class="code-input" value={code} maxLength={7} placeholder="K7Q-2MX" autoCapitalize="characters" spellcheck={false}
              onInput={(e) => { setCode((e.target as HTMLInputElement).value.toUpperCase()); setCodeError(''); }} aria-label="Code du dossier" />
            {codeError && <p class="form-error">{codeError}</p>}
            <button class="deco-btn is-primary" type="submit"><span>Ouvrir le dossier</span></button>
            <button class="link-btn" type="button" onClick={click(back)}>← Retour</button>
          </form>
        )}
      </div>
      <footer class="title-foot">
        <span>{save.stats.solved} affaire{save.stats.solved > 1 ? 's' : ''} résolue{save.stats.solved > 1 ? 's' : ''}</span>
        {save.stats.bestStreak > 1 && <span>Série record : {save.stats.bestStreak}</span>}
        <span>v{__APP_VERSION__}</span>
      </footer>
    </div>
  );
}
