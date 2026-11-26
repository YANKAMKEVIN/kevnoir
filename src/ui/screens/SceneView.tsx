import { useEffect, useRef, useState } from 'preact/hooks';
import { audio } from '../../audio/audio';
import type { Clue } from '../../core/types';
import { PLACES } from '../../data/locations';
import { COSTS } from '../../engine/rules';
import { item, scene, sceneSrcSet } from '../assets';
import { ClueCard } from '../components/ClueCard';
import { store, useStore } from '../store';

const EMPTY_LINES = [
  'Rien. De la poussière et des souvenirs.',
  'Vous fouillez longuement. Rien d’utile.',
  'Une odeur de pluie, et c’est tout.',
  'Personne n’a touché à ça depuis des semaines.',
  'Fausse piste. Le temps file.',
];

type Reveal = { kind: 'clue'; clue: Clue } | { kind: 'empty'; label: string; line: string } | null;

export function SceneView() {
  const game = useStore((s) => s.game);
  const [busy, setBusy] = useState<string | null>(null);
  const [reveal, setReveal] = useState<Reveal>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const loc = game?.location ?? null;

  useEffect(() => {
    const el = viewport.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, [loc]);

  if (!game) return null;
  if (!loc) {
    return (
      <section class="view-pad empty-state">
        <p>Vous êtes à votre bureau. Choisissez un lieu dans la ville.</p>
        <button class="deco-btn" onClick={() => store.tab('ville')}><span>Voir la ville</span></button>
      </section>
    );
  }
  const place = PLACES[loc];
  const blocked = game.status !== 'enquete';

  const search = (slot: string, label: string) => {
    if (busy || blocked) return;
    audio.play('paper');
    setBusy(slot);
    const reduced = store.get().save.settings.reducedMotion;
    setTimeout(() => {
      const ev = store.dispatch({ t: 'search', slot });
      setBusy(null);
      if (!ev) return;
      if (ev.kind === 'found') { audio.play('clue'); setReveal({ kind: 'clue', clue: ev.clue }); }
      else { audio.play('click'); setReveal({ kind: 'empty', label, line: EMPTY_LINES[(slot.length + game.searched.length) % EMPTY_LINES.length]! }); }
    }, reduced ? 0 : 650);
  };

  return (
    <section class="scene">
      <div class="scene-viewport" ref={viewport}>
        <div class="scene-canvas">
          <img src={scene(loc)} srcSet={sceneSrcSet(loc)} sizes="(max-width: 900px) 1600px, 100vw" alt={place.name} decoding="async" />
          <div class="scene-vignette" />
          {place.slots.map((s) => {
            const key = `${loc}:${s.id}`;
            const done = game.searched.includes(key);
            const found = done ? game.cf.clues.find((c) => c.location === loc && c.slot === s.id) : undefined;
            return (
              <button key={s.id} class={`hotspot ${done ? 'is-done' : ''} ${busy === s.id ? 'is-busy' : ''} ${found ? 'has-clue' : ''}`}
                style={{ left: `${s.x}%`, top: `${s.y}%` }} onClick={() => !done && search(s.id, s.label)} disabled={done || blocked}
                aria-label={done ? `${s.label} (fouillé)` : `Fouiller : ${s.label}`} data-slot={s.id}>
                {found ? <img src={item(found.icon)} alt="" /> : <span class="hotspot-glint" />}
                <span class="hotspot-label">{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div class="scene-caption">
        <button class="chip" onClick={() => { audio.play('click'); store.tab('ville'); }}>← Ville</button>
        <div>
          <h2>{place.name}</h2>
          <p>{place.mood}</p>
        </div>
        <span class="chip chip-cost">{COSTS.search} min / fouille</span>
      </div>

      {reveal && (
        <div class="reveal" role="dialog" aria-modal="true" onClick={() => setReveal(null)}>
          <div class="reveal-inner" onClick={(e) => e.stopPropagation()}>
            {reveal.kind === 'clue' ? (
              <>
                <p class="reveal-kicker">Indice trouvé · épinglé au tableau</p>
                <ClueCard clue={reveal.clue} fresh />
              </>
            ) : (
              <div class="reveal-empty">
                <p class="reveal-kicker">{reveal.label}</p>
                <p>{reveal.line}</p>
              </div>
            )}
            <button class="deco-btn is-primary" onClick={() => setReveal(null)} data-testid="fermer-revelation"><span>Continuer</span></button>
          </div>
        </div>
      )}
    </section>
  );
}
