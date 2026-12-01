import { useEffect, useRef } from 'preact/hooks';
import { audio } from '../../audio/audio';
import { PLACES } from '../../data/locations';
import { guideStep, HAND_PATH } from '../../engine/guide';
import { COSTS } from '../../engine/rules';
import { scene } from '../assets';
import { store, useStore } from '../store';

export function CityView() {
  const game = useStore((s) => s.game);
  const tutorialDone = useStore((s) => s.save.tutorialDone);
  const step = game ? guideStep(game, tutorialDone) : null;
  const target = step?.kind === 'lieu' ? step.loc : null;
  const cards = useRef<HTMLDivElement>(null);
  // La carte que la main désigne doit être à l'écran sans défiler.
  useEffect(() => {
    if (target) cards.current?.querySelector('.is-guide')?.scrollIntoView({ block: 'center' });
  }, [target]);
  if (!game) return null;
  const { cf } = game;
  const blocked = game.status !== 'enquete';

  const visit = (loc: (typeof cf.locations)[number]) => {
    if (game.location === loc) { store.tab('scene'); return; }
    const ev = store.dispatch({ t: 'travel', loc });
    if (ev) { audio.play('step'); store.tab('scene'); }
  };

  return (
    <section class="city view-pad">
      <header class="view-head">
        <h2>Vellune, cette nuit</h2>
        <p>Choisissez où mener l’enquête. Chaque trajet coûte {COSTS.travel} minutes.</p>
      </header>
      <div class="postcards" ref={cards}>
        {cf.locations.map((loc, i) => {
          const p = PLACES[loc];
          const searched = game.searched.filter((k) => k.startsWith(`${loc}:`)).length;
          const isScene = loc === cf.crimeScene;
          const here = game.location === loc;
          return (
            <button key={loc} class={`postcard ${here ? 'is-here' : ''} ${isScene ? 'is-crime' : ''} ${target === loc ? 'is-guide' : target ? 'is-dim' : ''}`} style={{ animationDelay: `${i * 60}ms` }}
              onClick={() => visit(loc)} disabled={blocked && !here} data-loc={loc}>
              <div class="postcard-img"><img src={scene(loc, 960)} alt="" loading="lazy" decoding="async" width="960" height="540" /></div>
              {isScene && <span class="ribbon">Scène du crime</span>}
              {target === loc && <svg class="guide-hand" data-testid="main-guide" viewBox="0 0 64 64" aria-hidden="true"><path d={HAND_PATH} /></svg>}
              <div class="postcard-body">
                <h3>{p.short}</h3>
                <p>{p.name}</p>
                <div class="postcard-meta">
                  <span class="dots" aria-label={`${searched} recoins fouillés sur ${p.slots.length}`}>
                    {p.slots.map((s, k) => <i key={s.id} class={k < searched ? 'on' : ''} />)}
                  </span>
                  <span>{here ? 'Vous y êtes' : `${COSTS.travel} min`}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
