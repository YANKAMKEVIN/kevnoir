import { useState } from 'preact/hooks';
import { audio } from '../../audio/audio';
import type { MotiveId, PersonId, WeaponId } from '../../core/types';
import { CAST } from '../../data/cast';
import { MOTIVES, MOTIVE_IDS, WEAPONS, WEAPON_IDS, WOUND_LABEL } from '../../data/items';
import { item, portrait } from '../assets';
import { Modal } from '../components/Modal';
import { store, useStore } from '../store';

export function AccuseView() {
  const game = useStore((s) => s.game);
  const [culprit, setCulprit] = useState<PersonId | null>(null);
  const [weapon, setWeapon] = useState<WeaponId | null>(null);
  const [motive, setMotive] = useState<MotiveId | null>(null);
  const [confirm, setConfirm] = useState(false);
  if (!game) return null;
  const known = new Set(game.found.flatMap((id) => game.cf.clues.find((c) => c.id === id)?.facts ?? []).filter((f) => f.type === 'arme').map((f) => (f as { weapon: WeaponId }).weapon));
  const ready = culprit && weapon && motive;

  const pick = <T,>(set: (v: T) => void, v: T) => { audio.play('click'); set(v); };

  return (
    <section class="accuse view-pad">
      <header class="view-head">
        <h2>L’accusation</h2>
        <p>{game.status === 'aube' ? 'L’aube est là. Il faut trancher maintenant.' : 'Une seule chance. Désignez le coupable, l’arme et le mobile.'}</p>
      </header>

      <h3 class="section-title"><span class="step-n">1</span> Le coupable</h3>
      <div class="accuse-suspects">
        {game.cf.suspects.map((s) => (
          <button key={s.id} class={`accuse-face ${culprit === s.id ? 'is-picked' : ''}`} onClick={() => pick(setCulprit, s.id)} data-accuse-person={s.id} aria-pressed={culprit === s.id}>
            <img src={portrait(s.id, 256)} alt="" width="256" height="256" />
            <span>{CAST[s.id].short}</span>
          </button>
        ))}
      </div>

      <h3 class="section-title"><span class="step-n">2</span> L’arme <small>(blessure : {WOUND_LABEL[game.cf.wound].toLowerCase()})</small></h3>
      <div class="accuse-items">
        {WEAPON_IDS.map((w) => (
          <button key={w} class={`accuse-item ${weapon === w ? 'is-picked' : ''} ${known.has(w) ? 'is-known' : ''}`} onClick={() => pick(setWeapon, w)} data-accuse-weapon={w} aria-pressed={weapon === w}>
            <img src={item(w)} alt="" width="96" height="96" />
            <span>{WEAPONS[w].name}</span>
          </button>
        ))}
      </div>

      <h3 class="section-title"><span class="step-n">3</span> Le mobile</h3>
      <div class="accuse-motives">
        {MOTIVE_IDS.map((m) => (
          <button key={m} class={`accuse-motive ${motive === m ? 'is-picked' : ''}`} onClick={() => pick(setMotive, m)} data-accuse-motive={m} aria-pressed={motive === m}>
            {MOTIVES[m].name}
          </button>
        ))}
      </div>

      <div class="accuse-bar">
        <p>{ready ? `${CAST[culprit].name}, avec ${WEAPONS[weapon].name.toLowerCase()}, par ${MOTIVES[motive].name.toLowerCase()}.` : 'Complétez les trois choix.'}</p>
        <button class="deco-btn is-danger" disabled={!ready} onClick={() => { audio.play('paper'); setConfirm(true); }} data-testid="accuser"><span>Accuser</span></button>
      </div>

      {confirm && ready && (
        <Modal onClose={() => setConfirm(false)} label="Confirmer l’accusation" panel="reveal-inner confirm" fallback={['[data-testid="accuser"]']}>
            <img class="confirm-face" src={portrait(culprit)} alt="" width="512" height="512" />
            <h3>Accuser {CAST[culprit].name} ?</h3>
            <p>C’est définitif. Si vous vous trompez, un innocent paiera pour ce crime.</p>
            <div class="reveal-actions">
              <button class="link-btn" onClick={() => setConfirm(false)} data-autofocus>Réfléchir encore</button>
              <button class="deco-btn is-danger" data-testid="confirmer-accusation" onClick={() => { audio.play('stamp'); store.dispatch({ t: 'accuse', accusation: { culprit, weapon, motive } }); }}><span>J’accuse</span></button>
            </div>
        </Modal>
      )}
    </section>
  );
}
