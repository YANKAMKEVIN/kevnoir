import { useState } from 'preact/hooks';
import { audio } from '../../audio/audio';
import type { Clue } from '../../core/types';
import { CAST } from '../../data/cast';
import { clueById, type CardId } from '../../engine/game';
import { ClueCard } from '../components/ClueCard';
import { Modal } from '../components/Modal';
import { refocus } from '../focus';
import { store, useStore } from '../store';

export function NotebookView() {
  const game = useStore((s) => s.game);
  const [open, setOpen] = useState<Clue | null>(null);
  if (!game) return null;
  const clues = game.found.map((id) => clueById(game.cf, id)).filter((c): c is Clue => !!c);
  const onBoard = (id: CardId) => game.board.cards.some((c) => c.id === id);
  const pin = (id: CardId) => {
    store.dispatch({ t: 'pin', card: id, x: 0.3 + Math.random() * 0.4, y: 0.3 + Math.random() * 0.4 });
    audio.play('pin');
    store.toast({ tone: 'info', title: 'Épinglé au tableau' });
    // Le bouton « Épingler » disparaît : au clavier, le focus reprend au prochain bouton du carnet.
    setTimeout(() => refocus(document.querySelector<HTMLElement>('.notebook [data-pin], main.stage')), 0);
  };

  return (
    <section class="notebook view-pad">
      <header class="view-head">
        <h2>Carnet d’enquête</h2>
        <p>{clues.length} pièce{clues.length > 1 ? 's' : ''} · {game.interrogated.length}/4 suspects entendus · {game.broken.length} contradiction{game.broken.length > 1 ? 's' : ''}</p>
      </header>
      <h3 class="section-title">Pièces à conviction</h3>
      <div class="clue-grid">
        {clues.map((c) => <ClueCard key={c.id} clue={c} compact onClick={() => setOpen(c)} />)}
      </div>
      <h3 class="section-title">Déclarations</h3>
      {game.interrogated.length === 0 && <p class="muted">Personne n’a encore été interrogé.</p>}
      {game.cf.suspects.filter((s) => game.interrogated.includes(s.id)).map((s) => (
        <div key={s.id} class="note-block">
          <h4>{CAST[s.id].name}</h4>
          <ul>
            {s.statements.map((st) => {
              const id = `stmt:${st.id}` as CardId;
              return (
                <li key={st.id}>
                  <p>« {st.text} »</p>
                  {game.broken.includes(st.id) && <p class="confession-line">→ « {st.confession} »</p>}
                  {!onBoard(id) && <button class="chip" onClick={() => pin(id)} data-pin={st.id}>Épingler</button>}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {open && (
        <Modal onClose={() => setOpen(null)} label={`Pièce : ${open.title}`}>
            <ClueCard clue={open} />
            <div class="reveal-actions">
              {!onBoard(`clue:${open.id}`) && <button class="link-btn" onClick={() => { pin(`clue:${open.id}`); setOpen(null); }}>Épingler au tableau</button>}
              <button class="deco-btn is-primary" onClick={() => setOpen(null)} data-autofocus><span>Fermer</span></button>
            </div>
        </Modal>
      )}
    </section>
  );
}
