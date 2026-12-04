import { DIFFICULTY } from '../../engine/rules';
import { RANK_TITLE } from '../../engine/scoring';
import { useEscape } from '../focus';
import { store, useStore } from '../store';

export function ArchivesScreen() {
  useEscape(() => store.go('titre'));
  const save = useStore((s) => s.save);
  const st = save.stats;
  const rate = st.played ? Math.round((st.solved / st.played) * 100) : 0;
  return (
    <div class="paper-screen grain">
      <div class="chemise">
      <p class="chemise-onglet" aria-hidden="true">Affaires classées · archives</p>
      <div class="chemise-fond">
      <div class="paper-panel agrafe">
        <header class="paper-head">
          <h2>Archives</h2>
          <button class="link-btn" onClick={() => store.go('titre')}>← Retour</button>
        </header>
        <div class="stat-row">
          <div><strong>{st.played}</strong><span>Affaires</span></div>
          <div><strong>{rate}%</strong><span>Résolues</span></div>
          <div><strong>{st.streak}</strong><span>Série</span></div>
          <div><strong>{st.bestScore}</strong><span>Record</span></div>
        </div>
        {st.history.length === 0
          ? <p class="muted center">Aucun dossier classé. Vellune vous attend.</p>
          : (
            <table class="history">
              <thead><tr><th>Dossier</th><th>Grade</th><th>Rang</th><th>Points</th></tr></thead>
              <tbody>
                {st.history.map((h, i) => (
                  <tr key={i} class={h.solved ? '' : 'is-fail'}>
                    <td>{h.code}{h.daily && <small> · jour</small>}<br /><small>{h.date}</small></td>
                    <td>{DIFFICULTY[h.difficulty].label}</td>
                    <td title={RANK_TITLE[h.rank]}>{h.rank === 'X' ? '✗' : h.rank}</td>
                    <td>{h.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </div>
      </div>
      </div>
    </div>
  );
}
