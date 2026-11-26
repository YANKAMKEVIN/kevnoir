import { useState } from 'preact/hooks';
import { audio } from '../../audio/audio';
import { CAST, g } from '../../data/cast';
import { MOTIVES, WEAPONS } from '../../data/items';
import { DIFFICULTY } from '../../engine/rules';
import { computeScore } from '../../engine/scoring';
import { portrait } from '../assets';
import { store, useStore } from '../store';

export function VerdictScreen() {
  const game = useStore((s) => s.game);
  const [copied, setCopied] = useState(false);
  if (!game || !game.accusation) return null;
  const { cf, accusation } = game;
  const score = computeScore(game);
  const culprit = cf.suspects.find((s) => s.id === cf.culprit)!;
  const ok = score.solved;
  const headline = ok
    ? `${CAST[cf.culprit].name.toUpperCase()} ${g(cf.culprit, 'ARRÊTÉ', 'ARRÊTÉE')} !`
    : `ERREUR JUDICIAIRE : ${CAST[accusation.culprit].short.toUpperCase()} ÉTAIT ${g(accusation.culprit, 'INNOCENT', 'INNOCENTE')}`;
  const share = async () => {
    try {
      await navigator.clipboard.writeText(`Kevnoir — affaire ${cf.code} (${DIFFICULTY[cf.difficulty].label}) : ${score.total} pts, rang ${score.rank}. Saurez-vous faire mieux ?`);
      setCopied(true);
    } catch { setCopied(false); }
  };

  return (
    <div class="verdict grain">
      <article class={`gazette ${ok ? 'is-win' : 'is-fail'}`}>
        <header class="gazette-head">
          <span>Édition de l’aube</span>
          <h1>La Gazette de Vellune</h1>
          <span>Affaire {cf.code}</span>
        </header>
        <h2 class="gazette-headline">{headline}</h2>
        <div class="gazette-body">
          <figure class="gazette-photo">
            <img src={portrait(cf.culprit)} alt={CAST[cf.culprit].name} width="512" height="512" />
            <figcaption>{CAST[cf.culprit].name}, {CAST[cf.culprit].role.toLowerCase()}. {ok ? 'Menotté au petit matin.' : 'Toujours en fuite.'}</figcaption>
          </figure>
          <div class="gazette-text">
            <p class="lede">{cf.title}. {ok ? 'La police a démasqué le meurtrier de ' : 'La police s’est trompée sur le meurtre de '}{CAST[cf.victim].name}.</p>
            {cf.truth.map((t, i) => <p key={i}>{t}</p>)}
            <p class="gazette-facts">
              <span>Arme : <strong>{WEAPONS[cf.weapon].name}</strong> {accusation.weapon === cf.weapon ? '✓' : '✗'}</span>
              <span>Mobile : <strong>{MOTIVES[culprit.motive].name}</strong> {accusation.motive === culprit.motive ? '✓' : '✗'}</span>
            </p>
          </div>
        </div>
        <aside class="scorecard">
          <div class={`rank rank-${score.rank}`} aria-label={`Rang ${score.rank}`}>{score.rank === 'X' ? '✗' : score.rank}</div>
          <p class="rank-title">{score.title}</p>
          <ul>
            {score.lines.map((l) => <li key={l.label}><span>{l.label}</span><strong>{l.points > 0 ? '+' : ''}{l.points}</strong></li>)}
          </ul>
          <p class="score-total">{score.total} <small>points</small></p>
        </aside>
      </article>
      <div class="verdict-actions">
        <button class="deco-btn is-primary" onClick={() => { audio.play('paper'); store.startCase({ difficulty: cf.difficulty }); }}><span>Nouvelle affaire</span></button>
        <button class="deco-btn" onClick={share}><span>{copied ? 'Copié !' : 'Partager le score'}</span></button>
        <button class="link-btn" onClick={() => store.go('titre')}>Menu principal</button>
      </div>
    </div>
  );
}
