import { useState } from 'preact/hooks';
import { audio } from '../../audio/audio';
import { codeToSeed, seedToCode } from '../../core/rng';
import type { Difficulty } from '../../core/types';
import { DIFFICULTY } from '../../engine/rules';
import { todayKey } from '../../save/save';
import { art, artSrcSet } from '../assets';
import { Rain } from '../components/Rain';
import { useEscape, useRefocus } from '../focus';
import { useReducedMotion } from '../motion';
import { Depeche } from '../presse/Depeche';
import { depechesDuJour } from '../presse/edition';
import { Manchette } from '../presse/Manchette';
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
  /** Tout premier lancement : rien de joué, rien en cours. */
  const first = save.stats.played === 0 && !save.current && !save.tutorialDone;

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

  const today = new Date();

  return (
    <div class={`title-screen une grain ${panel === 'menu' ? '' : 'is-panel'}`}>
      <Manchette date={today} played={save.stats.played} />
      <Depeche lines={depechesDuJour(today)} />
      <div class="title-content" ref={content} tabIndex={-1}>
        <figure class="une-photo">
          <img class="title-art" src={art('titre')} srcSet={artSrcSet('titre')} sizes="(max-width: 760px) 100vw, 60vw" alt="" />
          <Rain density={1.2} reduced={reduced} />
          <figcaption>Vellune, cette nuit. La pluie n’a rien vu, comme d’habitude.</figcaption>
        </figure>
        <div class="une-titre">
          <p class="une-surtitre">Faits divers</p>
          <h2 class="une-manchette">Chaque nuit, un nouveau crime</h2>
          <p class="logo-tag">Une seule vérité, et l’aube pour seule limite.</p>
        </div>

        {panel === 'menu' && (
          <nav class="title-menu" aria-label="Menu principal">
            {/* Un seul gros bandeau jaune, sous le pouce : rouvrir le dossier en cours, ou en ouvrir un (le tout premier démarre sans détour). */}
            {save.current ? (
              <button class="deco-btn is-primary is-hero" onClick={click(() => store.resume())} data-testid="principal">
                <span>Rouvrir le dossier</span><small>Reprendre l’enquête · affaire {seedToCode(save.current.seed)}</small>
              </button>
            ) : first ? (
              <button class="deco-btn is-primary is-hero" onClick={() => start('inspecteur')} data-testid="principal">
                <span>Ouvrir le dossier</span><small>Première enquête · grade Inspecteur</small>
              </button>
            ) : (
              <button class="deco-btn is-primary is-hero" onClick={click(() => choose(false))} data-testid="principal">
                <span>Ouvrir un dossier</span><small>Nouvelle affaire · un crime inédit</small>
              </button>
            )}
            <div class="title-rest">
              {/* Sommaire de la une : chaque entrée renvoie à sa rubrique. */}
              <div class="title-more">
                {(save.current || first) && (
                  <button class="rubrique" onClick={click(() => choose(false))}><small>Un crime inédit</small><span>Nouvelle affaire</span></button>
                )}
                <button class="rubrique" onClick={click(() => choose(true))} disabled={doneToday}>
                  <small>Le feuilleton</small><span>Affaire du jour{doneToday ? ' ✓' : ''}</span>
                </button>
                <button class="rubrique" onClick={click(() => setPanel('code'))}><small>Par son code</small><span>Rouvrir un dossier</span></button>
              </div>
              <div class="title-row">
                <button class="link-btn" onClick={click(() => store.go('archives'))}>Archives</button>
                <span aria-hidden="true">·</span>
                <button class="link-btn" onClick={click(() => store.go('reglages'))}>Réglages</button>
              </div>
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
