import { useEffect, useRef, useState } from 'preact/hooks';
import { audio } from '../../audio/audio';
import type { PersonId } from '../../core/types';
import { CAST } from '../../data/cast';
import { clueById, statementById, type BoardCard, type CardId, type GameState, type Thread } from '../../engine/game';
import { personMarks, type LinkKind } from '../../engine/deductions';
import { art, item, portrait } from '../assets';
import { useBoardZoom, ZOOM_MAX, ZOOM_MIN, ZOOM_STEP } from '../boardZoom';
import { ClueCard } from '../components/ClueCard';
import { store, useStore } from '../store';

const VERDICT_TAG: Record<LinkKind, string> = {
  compatible: 'Ça colle', ecarte: 'Écarté', mobile: 'Mobile', alibi: 'Alibi', mensonge: 'Mensonge',
  arme: 'Arme', leurre: 'Leurre', inconnu: '?', aucun: 'Rien',
};
const GOOD: LinkKind[] = ['compatible', 'mobile', 'mensonge', 'arme'];
const CLEAR: LinkKind[] = ['ecarte', 'alibi', 'leurre'];

const MIN_W = 1180;
const MIN_H = 820;

function cardLabel(g: GameState, id: CardId): { title: string; sub: string; img: string | null; kind: 'clue' | 'person' | 'stmt' } {
  if (id.startsWith('person:')) {
    const p = CAST[id.slice(7) as PersonId];
    return { title: p.short, sub: p.role, img: portrait(p.id, 256), kind: 'person' };
  }
  if (id.startsWith('clue:')) {
    const c = clueById(g.cf, id.slice(5));
    return { title: c?.title ?? '?', sub: '', img: c ? item(c.icon) : null, kind: 'clue' };
  }
  const st = statementById(g.cf, id.slice(5));
  return { title: st ? CAST[st.person].short : '?', sub: st?.confession ?? st?.text ?? '', img: null, kind: 'stmt' };
}

export function BoardView() {
  const game = useStore((s) => s.game);
  const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: MIN_W, h: MIN_H });
  const [selected, setSelected] = useState<CardId | null>(null);
  const [detail, setDetail] = useState<CardId | null>(null);
  const [drag, setDrag] = useState<{ id: CardId; x: number; y: number } | null>(null);
  const [threadMenu, setThreadMenu] = useState<Thread | null>(null);
  const dragInfo = useRef<{ id: CardId; sx: number; sy: number; ox: number; oy: number; x: number; y: number; moved: boolean } | null>(null);
  const moveFrame = useRef(0);
  // Un second doigt se pose : le geste devient un pincement, sans fil ni déplacement de carte.
  const { zoom, zoomAt, isPinching } = useBoardZoom(wrap, () => {
    dragInfo.current = null;
    cancelAnimationFrame(moveFrame.current);
    moveFrame.current = 0;
    setDrag(null);
  });

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: Math.max(MIN_W, el.clientWidth), h: Math.max(MIN_H, el.clientHeight) }));
    ro.observe(el);
    return () => { ro.disconnect(); cancelAnimationFrame(moveFrame.current); };
  }, []);

  if (!game) return null;
  const cards: BoardCard[] = game.board.cards.map((c) => (drag && drag.id === c.id ? { ...c, x: drag.x, y: drag.y } : c));
  const pos = (id: CardId) => {
    const c = cards.find((k) => k.id === id);
    return c ? { x: c.x * size.w, y: c.y * size.h } : null;
  };

  const tapCard = (id: CardId) => {
    if (!selected) { audio.play('pin'); setSelected(id); return; }
    if (selected === id) { setSelected(null); return; }
    const ev = store.dispatch({ t: 'link', a: selected, b: id });
    setSelected(null);
    if (ev?.kind === 'link') {
      audio.play('thread');
      const v = ev.verdict;
      store.toast({ tone: GOOD.includes(v.kind) ? 'good' : CLEAR.includes(v.kind) ? 'info' : 'bad', title: v.title, text: v.text });
    }
  };

  const onDown = (e: PointerEvent, c: BoardCard) => {
    if (isPinching()) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragInfo.current = { id: c.id, sx: e.clientX, sy: e.clientY, ox: c.x, oy: c.y, x: c.x, y: c.y, moved: false };
  };
  const onMove = (e: PointerEvent) => {
    const d = dragInfo.current;
    if (!d) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 7) return;
    d.moved = true;
    d.x = d.ox + dx / (size.w * zoom);
    d.y = d.oy + dy / (size.h * zoom);
    // Un seul rendu par image, même si le doigt envoie 120 événements par seconde.
    if (!moveFrame.current) {
      moveFrame.current = requestAnimationFrame(() => {
        moveFrame.current = 0;
        const cur = dragInfo.current;
        if (cur?.moved) setDrag({ id: cur.id, x: cur.x, y: cur.y });
      });
    }
  };
  const endDrag = () => {
    cancelAnimationFrame(moveFrame.current);
    moveFrame.current = 0;
    setDrag(null);
  };
  const onUp = () => {
    const d = dragInfo.current;
    dragInfo.current = null;
    if (!d) return;
    if (!d.moved) { tapCard(d.id); return; }
    store.dispatch({ t: 'pin', card: d.id, x: d.x, y: d.y });
    audio.play('pin');
    endDrag();
  };
  // Geste interrompu par le système (appel, notification, défilement) : ni fil ni déplacement.
  const onCancel = () => {
    dragInfo.current = null;
    endDrag();
  };

  // Calculé une fois par rendu (et non par carte) : le rendu se répète à chaque image pendant un glisser.
  const clearedSet = new Set(game.cf.suspects.filter((s) => personMarks(game, s.id).cleared).map((s) => s.id));
  const remaining = game.cf.suspects.length - clearedSet.size;

  return (
    <section class="board-wrap">
      <div class="board-scroll" ref={wrap}>
        <div class="board-sizer" style={{ width: `${size.w * zoom}px`, height: `${size.h * zoom}px` }}>
        <div class="board" data-zoom={zoom} style={{ width: `${size.w}px`, height: `${size.h}px`, backgroundImage: `url(${art('liege')})`, transform: zoom === 1 ? undefined : `scale(${zoom})` }}>
          <svg class="threads" width={size.w} height={size.h} aria-hidden="true">
            <defs>
              <filter id="yarn-shadow" x="-10%" y="-10%" width="120%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="2" flood-opacity="0.5" /></filter>
            </defs>
            {game.board.threads.map((t) => {
              const a = pos(t.a);
              const b = pos(t.b);
              if (!a || !b) return null;
              const mx = (a.x + b.x) / 2;
              const my = (a.y + b.y) / 2 + Math.min(80, Math.hypot(b.x - a.x, b.y - a.y) * 0.14);
              return (
                <g key={`${t.a}-${t.b}`} class={`thread v-${t.verdict}`}>
                  <path d={`M${a.x},${a.y} Q${mx},${my} ${b.x},${b.y}`} filter="url(#yarn-shadow)" />
                </g>
              );
            })}
          </svg>
          {game.board.threads.map((t) => {
            const a = pos(t.a);
            const b = pos(t.b);
            if (!a || !b) return null;
            const x = (a.x + b.x) / 2;
            const y = (a.y + b.y) / 2 + Math.min(80, Math.hypot(b.x - a.x, b.y - a.y) * 0.14) / 2;
            return (
              <button key={`tag-${t.a}-${t.b}`} class={`thread-tag v-${t.verdict}`} style={{ left: `${x}px`, top: `${y}px` }} onClick={() => setThreadMenu(t)}>
                {VERDICT_TAG[t.verdict]}
              </button>
            );
          })}
          {cards.map((c, i) => {
            const info = cardLabel(game, c.id);
            const pid = c.id.startsWith('person:') ? (c.id.slice(7) as PersonId) : null;
            const cleared = pid ? clearedSet.has(pid) : false;
            const tilt = ((i * 53) % 9) - 4;
            return (
              <div key={c.id} class={`pin-card kind-${info.kind} ${selected === c.id ? 'is-selected' : ''} ${selected && selected !== c.id ? 'is-target' : ''} ${drag?.id === c.id ? 'is-dragging' : ''} ${cleared ? 'is-cleared' : ''}`}
                style={{ left: `${c.x * size.w}px`, top: `${c.y * size.h}px`, '--tilt': `${tilt}deg` }}
                onPointerDown={(e) => onDown(e as PointerEvent, c)} onPointerMove={(e) => onMove(e as PointerEvent)} onPointerUp={onUp} onPointerCancel={onCancel}
                role="button" tabIndex={0} aria-label={info.title} data-card={c.id}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapCard(c.id); } }}>
                <span class="pushpin" aria-hidden="true" />
                {info.img && <img src={info.img} alt="" draggable={false} />}
                {info.kind === 'stmt' && <p class="note-text">« {info.sub.slice(0, 90)}{info.sub.length > 90 ? '…' : ''} »</p>}
                <strong>{info.title}</strong>
                {info.kind === 'person' && <small>{info.sub}</small>}
                {cleared && <span class="stamp stamp-cleared small">Écarté</span>}
                <button class="pin-info" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); setDetail(c.id); }} aria-label={`Détails : ${info.title}`}>i</button>
              </div>
            );
          })}
        </div>
        </div>
      </div>

      <div class="board-hud">
        {selected
          ? <p><strong>Fil tendu depuis « {cardLabel(game, selected).title} ».</strong> Touchez une autre carte pour les relier.</p>
          : <p>Touchez deux cartes pour tendre un fil. Faites-les glisser pour ranger le tableau, pincez pour zoomer. <span class="board-count">Suspects non écartés : {remaining}/4</span></p>}
        {selected && <button class="chip" onClick={() => setSelected(null)}>Annuler</button>}
        <div class="board-zoom" role="group" aria-label="Zoom du tableau (ou pincez à deux doigts)">
          <button class="chip" onClick={() => zoomAt(zoom / ZOOM_STEP)} disabled={zoom <= ZOOM_MIN} aria-label="Dézoomer">−</button>
          <button class="chip board-zoom-level" onClick={() => zoomAt(1)} aria-label="Taille réelle" title="Taille réelle">{Math.round(zoom * 100)} %</button>
          <button class="chip" onClick={() => zoomAt(zoom * ZOOM_STEP)} disabled={zoom >= ZOOM_MAX} aria-label="Zoomer">+</button>
        </div>
      </div>

      {detail && (
        <div class="reveal" role="dialog" aria-modal="true" onClick={() => setDetail(null)}>
          <div class="reveal-inner" onClick={(e) => e.stopPropagation()}>
            <CardDetail game={game} id={detail} />
            <div class="reveal-actions">
              <button class="link-btn" onClick={() => { store.dispatch({ t: 'unpin', card: detail }); setDetail(null); }}>Retirer du tableau</button>
              <button class="deco-btn is-primary" onClick={() => setDetail(null)}><span>Fermer</span></button>
            </div>
          </div>
        </div>
      )}

      {threadMenu && (
        <div class="reveal" role="dialog" aria-modal="true" onClick={() => setThreadMenu(null)}>
          <div class="reveal-inner thread-menu" onClick={(e) => e.stopPropagation()}>
            <p class="reveal-kicker">Fil : {cardLabel(game, threadMenu.a).title} ↔ {cardLabel(game, threadMenu.b).title}</p>
            <h3 class={`verdict-title v-${threadMenu.verdict}`}>{VERDICT_TAG[threadMenu.verdict]}</h3>
            <div class="reveal-actions">
              <button class="link-btn" onClick={() => { store.dispatch({ t: 'unlink', a: threadMenu.a, b: threadMenu.b }); audio.play('paper'); setThreadMenu(null); }}>Couper le fil</button>
              <button class="deco-btn is-primary" onClick={() => setThreadMenu(null)}><span>Garder</span></button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function CardDetail({ game, id }: { game: GameState; id: CardId }) {
  if (id.startsWith('clue:')) {
    const c = clueById(game.cf, id.slice(5));
    return c ? <ClueCard clue={c} /> : null;
  }
  if (id.startsWith('person:')) {
    const p = CAST[id.slice(7) as PersonId];
    return (
      <div class="detail-person">
        <img src={portrait(p.id)} alt="" width="512" height="512" />
        <h3>{p.name}</h3>
        <p>{p.role} — {p.tagline}</p>
      </div>
    );
  }
  const st = statementById(game.cf, id.slice(5));
  if (!st) return null;
  return (
    <div class="detail-note">
      <p class="reveal-kicker">{CAST[st.person].name}</p>
      <p class="quote">« {st.text} »</p>
      {game.broken.includes(st.id) && <p class="quote confession-line">« {st.confession} »</p>}
    </div>
  );
}
