import { audio } from '../../audio/audio';
import type { PersonId } from '../../core/types';
import { CAST } from '../../data/cast';
import { personMarks } from '../../engine/deductions';
import { COSTS } from '../../engine/rules';
import { portrait } from '../assets';
import { store, useStore } from '../store';

export function openSuspect(id: PersonId): void {
  const g = store.get().game;
  if (!g) return;
  if (!g.interrogated.includes(id)) {
    const ev = store.dispatch({ t: 'interrogate', person: id });
    if (!ev) return;
    audio.play('paper');
  } else audio.play('click');
  store.tab('interrogatoire', id);
}

export function SuspectsView() {
  const game = useStore((s) => s.game);
  if (!game) return null;
  return (
    <section class="suspects view-pad">
      <header class="view-head">
        <h2>Les suspects</h2>
        <p>Un premier interrogatoire coûte {COSTS.interrogate} minutes. Les suivants sont gratuits.</p>
      </header>
      <div class="suspect-grid">
        {game.cf.suspects.map((s, i) => {
          const p = CAST[s.id];
          const met = game.interrogated.includes(s.id);
          const marks = personMarks(game, s.id);
          const cracked = s.statements.filter((st) => game.broken.includes(st.id)).length;
          return (
            <button key={s.id} class={`suspect-card ${met ? 'is-met' : ''} ${marks.cleared ? 'is-cleared' : ''}`} style={{ animationDelay: `${i * 70}ms` }}
              onClick={() => openSuspect(s.id)} disabled={!met && game.status !== 'enquete'} data-person={s.id}>
              <div class="suspect-photo">
                <img src={portrait(s.id, 512)} alt="" loading="lazy" decoding="async" width="512" height="512" />
                {marks.cleared && <span class="stamp stamp-cleared">Écarté{p.gender === 'f' ? 'e' : ''}</span>}
                {!marks.cleared && cracked > 0 && <span class="badge-crack">{cracked} contradiction{cracked > 1 ? 's' : ''}</span>}
              </div>
              <div class="suspect-info">
                <h3>{p.name}</h3>
                <p class="suspect-role">{p.role}</p>
                <p class="suspect-tag">{p.tagline}</p>
                <span class="suspect-cta">{met ? 'Reprendre l’interrogatoire' : `Interroger · ${COSTS.interrogate} min`}</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
