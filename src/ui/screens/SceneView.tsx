import { useEffect, useRef, useState } from 'preact/hooks';
import { audio } from '../../audio/audio';
import type { Clue } from '../../core/types';
import { PLACES } from '../../data/locations';
import { guideStep, HAND_PATH } from '../../engine/guide';
import { COSTS } from '../../engine/rules';
import { item, scene, sceneSrcSet } from '../assets';
import { ClueCard } from '../components/ClueCard';
import { Modal } from '../components/Modal';
import { reducedMotionNow } from '../motion';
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
  const tutorialDone = useStore((s) => s.save.tutorialDone);
  const step = game ? guideStep(game, tutorialDone) : null;
  const guided = step?.kind === 'recoin' ? step.slot : null;
  const guidedRef = useRef(guided);
  guidedRef.current = guided;
  const [busy, setBusy] = useState<string | null>(null);
  const [reveal, setReveal] = useState<Reveal>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: 0, right: 0 });
  const loc = game?.location ?? null;
  const pending = loc && game ? PLACES[loc].slots.filter((s) => !game.searched.includes(`${loc}:${s.id}`)) : [];
  const pendingKey = pending.map((s) => s.id).join(',');

  // Compte les zones non fouillées hors du cadre visible (mobile : la scène défile horizontalement).
  const measure = () => {
    const el = viewport.current;
    if (!el || el.scrollWidth <= el.clientWidth + 2) { setEdges({ left: 0, right: 0 }); return; }
    const w = el.scrollWidth;
    const from = el.scrollLeft + 24, to = el.scrollLeft + el.clientWidth - 24;
    let left = 0, right = 0;
    for (const s of pending) {
      const x = (s.x / 100) * w;
      if (x < from) left++; else if (x > to) right++;
    }
    setEdges((e) => (e.left === left && e.right === right ? e : { left, right }));
  };

  useEffect(() => {
    const el = viewport.current;
    if (!el || !loc) return;
    // Cadre initial centré sur les zones à fouiller plutôt que sur le milieu de l'image.
    const slots = PLACES[loc].slots;
    // Premier geste : le cadre s'ouvre sur le recoin que la main désigne.
    const frame = () => {
      const aim = slots.find((s) => s.id === guidedRef.current);
      const mid = aim ? aim.x / 100 : slots.reduce((a, s) => a + s.x, 0) / slots.length / 100;
      el.scrollLeft = Math.max(0, Math.min(el.scrollWidth - el.clientWidth, mid * el.scrollWidth - el.clientWidth / 2));
    };
    frame();
    measure();
    // L'image de la scène arrive après le premier rendu et élargit le décor : tant que la main
    // désigne un recoin, on le garde dans le cadre.
    const ro = new ResizeObserver(() => { if (guidedRef.current) frame(); measure(); });
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc]);

  useEffect(() => { measure(); }, [pendingKey]);

  const nudge = (dir: -1 | 1) => {
    const el = viewport.current;
    if (!el) return;
    audio.play('click');
    el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: reducedMotionNow() ? 'auto' : 'smooth' });
  };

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
    const reduced = reducedMotionNow();
    setTimeout(() => {
      const ev = store.dispatch({ t: 'search', slot });
      setBusy(null);
      if (!ev) return;
      // Première fouille faite : le guidage a rempli son rôle, il ne reviendra plus.
      if (!store.get().save.tutorialDone) store.completeTutorial();
      if (ev.kind === 'found') { audio.play('clue'); setReveal({ kind: 'clue', clue: ev.clue }); }
      else { audio.play('click'); setReveal({ kind: 'empty', label, line: EMPTY_LINES[(slot.length + game.searched.length) % EMPTY_LINES.length]! }); }
    }, reduced ? 0 : 650);
  };

  return (
    <section class="scene">
      <img class="scene-backdrop" src={scene(loc, 960)} alt="" aria-hidden="true" />
      <div class="scene-viewport" ref={viewport} onScroll={measure}>
        <div class="scene-canvas">
          <img src={scene(loc)} srcSet={sceneSrcSet(loc)} sizes="(max-width: 900px) 1600px, 100vw" alt={place.name} decoding="async" />
          <div class="scene-vignette" />
          {place.slots.map((s) => {
            const key = `${loc}:${s.id}`;
            const done = game.searched.includes(key);
            const found = done ? game.cf.clues.find((c) => c.location === loc && c.slot === s.id) : undefined;
            return (
              <button key={s.id} class={`hotspot ${done ? 'is-done' : ''} ${busy === s.id ? 'is-busy' : ''} ${found ? 'has-clue' : ''} ${guided === s.id ? 'is-guide' : guided ? 'is-dim' : ''}`}
                style={{ left: `${s.x}%`, top: `${s.y}%` }} data-edge={s.x < 12 ? 'g' : s.x > 88 ? 'd' : undefined} onClick={() => !done && search(s.id, s.label)} disabled={done || blocked}
                aria-label={done ? `${s.label} (fouillé)` : `Fouiller : ${s.label}`} data-slot={s.id}>
                {found ? <img src={item(found.icon)} alt="" /> : <span class="hotspot-glint" />}
                <span class="hotspot-label">{s.label}</span>
                {guided === s.id && !busy && <svg class="guide-hand" data-testid="main-guide" viewBox="0 0 64 64" aria-hidden="true"><path d={HAND_PATH} /></svg>}
              </button>
            );
          })}
        </div>
      </div>
      {edges.left > 0 && (
        <button class="scene-edge is-left" onClick={() => nudge(-1)} aria-label={`${edges.left} zone(s) à fouiller à gauche`}>
          <span aria-hidden="true">‹</span><b>{edges.left}</b>
        </button>
      )}
      {edges.right > 0 && (
        <button class="scene-edge is-right" onClick={() => nudge(1)} aria-label={`${edges.right} zone(s) à fouiller à droite`}>
          <b>{edges.right}</b><span aria-hidden="true">›</span>
        </button>
      )}
      <div class="scene-caption">
        <button class="chip" onClick={() => { audio.play('click'); store.tab('ville'); }}>← Ville</button>
        <div>
          <h2>{place.name}</h2>
          <p>{place.mood}</p>
        </div>
        <span class="chip chip-cost">{COSTS.search} min / fouille</span>
      </div>

      {reveal && (
        <Modal onClose={() => setReveal(null)} label={reveal.kind === 'clue' ? `Indice trouvé : ${reveal.clue.title}` : reveal.label}
          fallback={['.hotspot:not([disabled])', '.scene-caption .chip']}>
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
            <button class="deco-btn is-primary" onClick={() => setReveal(null)} data-testid="fermer-revelation" data-autofocus><span>Continuer</span></button>
        </Modal>
      )}
    </section>
  );
}
