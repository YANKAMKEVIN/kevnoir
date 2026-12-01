import { useState } from 'preact/hooks';
import { audio } from '../../audio/audio';
import { CAST } from '../../data/cast';
import { DIFFICULTY } from '../../engine/rules';
import { AUTOPSY_ID } from '../../engine/generator';
import { clueById } from '../../engine/game';
import { art, artSrcSet, portrait } from '../assets';
import { ClueCard } from '../components/ClueCard';
import { Rain } from '../components/Rain';
import { Typewriter } from '../components/Typewriter';
import { useRefocus } from '../focus';
import { useReducedMotion } from '../motion';
import { store, useStore } from '../store';

const HOWTO = [
  ['Fouillez', 'Rendez-vous sur les lieux et fouillez les recoins. Chaque geste coûte du temps.'],
  ['Interrogez', 'Écoutez les suspects. Observez-les : main, pointure, cheveux, cigarettes.'],
  ['Confrontez', 'Opposez un indice à un mensonge. Un suspect acculé finit par craquer.'],
  ['Reliez', 'Sur le tableau, tendez des fils rouges entre indices et suspects pour écarter les innocents.'],
  ['Accusez', 'Désignez le coupable, l’arme et le mobile avant l’aube.'],
] as const;

export function BriefingScreen() {
  const game = useStore((s) => s.game);
  const save = useStore((s) => s.save);
  const [line, setLine] = useState(0);
  const instant = useReducedMotion();
  const total = game?.cf.brief.length ?? 0;
  // En animations réduites, tout le dossier s'affiche d'un seul rendu : pas de cascade ligne par ligne
  // (qui faisait clignoter « Tout lire » et décaler la mise en page pendant plusieurs rendus).
  const shown = instant ? total : line;
  const allTyped = shown >= total;
  // « Tout lire » disparaît au profit d'« Ouvrir l'enquête » : le focus clavier passe de l'un à l'autre.
  const openBtn = useRefocus<HTMLButtonElement>(allTyped);
  if (!game) return null;
  const { cf } = game;
  const autopsy = clueById(cf, AUTOPSY_ID);

  const begin = () => {
    audio.unlock();
    audio.play('stamp');
    store.go('enquete');
    store.tab('ville');
  };

  return (
    <div class="briefing grain">
      <img class="briefing-bg" src={art('bureau')} srcSet={artSrcSet('bureau')} sizes="100vw" alt="" />
      <div class="briefing-shade" />
      <Rain density={0.5} reduced={instant} />
      <div class="dossier" role="document">
        <div class="dossier-tab">Affaire {cf.code} · {DIFFICULTY[cf.difficulty].label}</div>
        <div class="dossier-inner">
          <aside class="dossier-victim">
            <div class="photo-clip">
              <img src={portrait(cf.victim)} alt={CAST[cf.victim].name} width="512" height="512" />
              <span class="stamp stamp-dead">Décédé{CAST[cf.victim].gender === 'f' ? 'e' : ''}</span>
            </div>
            <p class="victim-name">{CAST[cf.victim].name}</p>
            <p class="victim-role">{CAST[cf.victim].role}</p>
          </aside>
          <section class="dossier-text">
            <h2>{cf.title}</h2>
            {cf.brief.map((t, i) => i <= shown && (
              <p key={i} class="brief-line">
                <Typewriter text={t} speed={16} instant={instant || i < shown} onDone={() => setLine((l) => Math.max(l, i + 1))} />
              </p>
            ))}
            {allTyped && autopsy && <div class="brief-autopsy"><ClueCard clue={autopsy} /></div>}
            {allTyped && !save.tutorialDone && (
              <ol class="howto">
                {HOWTO.map(([t, d], i) => (
                  <li key={t} style={{ animationDelay: `${i * 90}ms` }}><strong>{t}</strong><span>{d}</span></li>
                ))}
              </ol>
            )}
            <div class="dossier-actions">
              {!allTyped && <button class="link-btn" onClick={() => setLine(cf.brief.length)}>Tout lire</button>}
              {/* Toujours sous le pouce : on peut ouvrir l'enquête sans attendre la fin de la frappe. */}
              <button class="deco-btn is-primary" onClick={begin} data-testid="commencer" ref={openBtn}><span>Ouvrir l’enquête</span></button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
