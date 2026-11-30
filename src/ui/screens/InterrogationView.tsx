import { useState } from 'preact/hooks';
import { audio } from '../../audio/audio';
import type { PersonId, Statement } from '../../core/types';
import { CAST } from '../../data/cast';
import { clueById, heardStatements } from '../../engine/game';
import { traitLabel } from '../../engine/deductions';
import { COSTS } from '../../engine/rules';
import { item, portrait } from '../assets';
import { Modal } from '../components/Modal';
import { store, useStore } from '../store';
import { openSuspect } from './SuspectsView';

const KIND_LABEL: Record<Statement['kind'], string> = { alibi: 'Alibi', relation: 'La victime', temoignage: 'Témoignage', aveu: 'Aveu' };

export function InterrogationView() {
  const game = useStore((s) => s.game);
  const focus = useStore((s) => s.focusPerson) as PersonId | null;
  const [confronting, setConfronting] = useState<Statement | null>(null);
  const [shake, setShake] = useState(0);
  if (!game || !focus) return null;
  const suspect = game.cf.suspects.find((s) => s.id === focus);
  if (!suspect) return null;
  const p = CAST[focus];
  const ids = game.cf.suspects.map((s) => s.id);
  const idx = ids.indexOf(focus);
  const blocked = game.status !== 'enquete';

  const evidence = [
    ...game.found.map((id) => clueById(game.cf, id)).filter((c) => !!c).map((c) => ({ id: c!.id, title: c!.title, icon: c!.icon as string, who: '' })),
    ...heardStatements(game).filter((st) => st.person !== focus).map((st) => ({ id: st.id, title: `« ${st.text.slice(0, 60)}… »`, icon: '', who: CAST[st.person].short })),
  ];

  const confront = (evidenceId: string) => {
    if (!confronting) return;
    const ev = store.dispatch({ t: 'confront', statement: confronting.id, evidence: evidenceId });
    setConfronting(null);
    if (!ev) return;
    if (ev.kind === 'cracked') {
      audio.play('stamp');
      setTimeout(() => audio.play('good'), 250);
      setShake((n) => n + 1);
      store.toast({ tone: 'good', title: 'Contradiction !', text: `${p.short} craque.` });
    } else {
      audio.play('bad');
      store.toast({ tone: 'bad', title: 'Objection rejetée', text: `${p.voice.deny} (−${COSTS.confront + COSTS.wrongConfrontPenalty} min)` });
    }
  };

  const traits: [string, string][] = [
    ['Main', traitLabel(focus, 'hand', suspect.profile.hand)],
    ['Pointure', suspect.profile.shoe],
    ['Cheveux', suspect.profile.hair === 'aucun' ? 'chauve' : suspect.profile.hair],
    ['Tabac', traitLabel(focus, 'smoker', suspect.profile.smoker)],
  ];

  return (
    <section class="interro">
      <div class="interro-portrait" key={`${focus}-${shake}`}>
        <img class={shake ? 'is-shaken' : ''} src={portrait(focus)} alt={p.name} width="512" height="512" />
        <div class="interro-plate">
          <h2>{p.name}</h2>
          <p>{p.role}</p>
        </div>
        <button class="interro-nav prev" onClick={() => openSuspect(ids[(idx + ids.length - 1) % ids.length]!)} aria-label="Suspect précédent">‹</button>
        <button class="interro-nav next" onClick={() => openSuspect(ids[(idx + 1) % ids.length]!)} aria-label="Suspect suivant">›</button>
      </div>
      <div class="interro-talk">
        <p class="greet">« {p.voice.greet} »</p>
        <div class="observations" aria-label="Observations">
          {traits.map(([k, v]) => <span key={k} class="obs"><small>{k}</small>{v}</span>)}
        </div>
        <ol class="statements">
          {suspect.statements.map((st, i) => {
            const broken = game.broken.includes(st.id);
            return (
              <li key={st.id} class={`statement ${broken ? 'is-broken' : ''}`} style={{ animationDelay: `${i * 120}ms` }} data-statement={st.id}>
                <span class="statement-kind">{KIND_LABEL[st.kind]}</span>
                <p class="statement-text">« {st.text} »</p>
                {broken ? (
                  <div class="confession">
                    <span class="stamp stamp-contra">Contradiction</span>
                    <p>« {st.confession} »</p>
                  </div>
                ) : (
                  <button class="chip chip-confront" onClick={() => { audio.play('click'); setConfronting(st); }} disabled={blocked}>Confronter</button>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {confronting && (
        <Modal onClose={() => setConfronting(null)} label="Choisir un élément à opposer" backdrop="sheet-backdrop" panel="sheet"
          fallback={['.chip-confront:not([disabled])', '.interro-nav.next']}>
            <div class="sheet-grip" />
            <h3>Que lui opposez-vous ?</h3>
            <p class="sheet-sub">« {confronting.text} »</p>
            <div class="evidence-list">
              {evidence.map((e) => (
                <button key={e.id} class="evidence" onClick={() => confront(e.id)} data-evidence={e.id}>
                  {e.icon ? <img src={item(e.icon as never)} alt="" width="48" height="48" /> : <span class="evidence-quote">{e.who}</span>}
                  <span>{e.title}</span>
                </button>
              ))}
            </div>
            <p class="sheet-foot">Une mauvaise confrontation coûte {COSTS.confront + COSTS.wrongConfrontPenalty} minutes.</p>
        </Modal>
      )}
    </section>
  );
}
