// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'preact';
import { useState } from 'preact/hooks';
import { act } from 'preact/test-utils';
import { Modal } from '../src/ui/components/Modal';
import { focusLost, focusables, refocus } from '../src/ui/focus';

/** Accessibilité clavier : fenêtres modales (focus, Tab piégé, Échap) et reprise du focus. */
const roots: HTMLElement[] = [];
function mount(): HTMLElement {
  const root = document.createElement('div');
  document.body.appendChild(root);
  roots.push(root);
  return root;
}
const flush = () => new Promise<void>((r) => queueMicrotask(r));
const press = (key: string, shiftKey = false) => document.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }));
const active = () => document.activeElement as HTMLElement | null;

afterEach(() => {
  for (const r of roots.splice(0)) { render(null, r); r.remove(); }
});

function Harness({ onClose, autofocus = true }: { onClose?: () => void; autofocus?: boolean }) {
  const [open, setOpen] = useState(false);
  const close = () => { onClose?.(); setOpen(false); };
  return (
    <div>
      <button id="opener" onClick={() => setOpen(true)}>Ouvrir</button>
      <button id="behind">Derrière</button>
      {open && (
        <Modal onClose={close} label="Essai">
          <button id="a">Un</button>
          <button id="b" disabled>Désactivé</button>
          <button id="c" data-autofocus={autofocus ? true : undefined}>Deux</button>
          <button id="d">Trois</button>
        </Modal>
      )}
    </div>
  );
}

async function openHarness(props: Parameters<typeof Harness>[0] = {}) {
  const root = mount();
  act(() => render(<Harness {...props} />, root));
  const opener = root.querySelector<HTMLButtonElement>('#opener')!;
  opener.focus();
  act(() => opener.click());
  return { root, opener };
}

describe('fenêtre modale', () => {
  it('porte role="dialog", aria-modal et un nom accessible', async () => {
    const { root } = await openHarness();
    const dlg = root.querySelector('[role="dialog"]')!;
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    expect(dlg.getAttribute('aria-label')).toBe('Essai');
  });

  it('donne le focus au bouton [data-autofocus], sinon au premier bouton actif', async () => {
    await openHarness();
    expect(active()?.id).toBe('c');
    for (const r of roots.splice(0)) { render(null, r); r.remove(); }
    await openHarness({ autofocus: false });
    expect(active()?.id).toBe('a');
  });

  it('garde Tab et Maj+Tab dans la fenêtre (le bouton désactivé est sauté)', async () => {
    await openHarness();
    document.getElementById('d')!.focus();
    press('Tab');
    expect(active()?.id).toBe('a');
    press('Tab', true);
    expect(active()?.id).toBe('d');
    // Focus égaré hors de la fenêtre : Tab le ramène dedans.
    document.getElementById('behind')!.focus();
    press('Tab');
    expect(active()?.id).toBe('a');
  });

  it('se ferme avec Échap et rend le focus au bouton qui l’a ouverte', async () => {
    const onClose = vi.fn();
    const { root, opener } = await openHarness({ onClose });
    act(() => { press('Escape'); });
    await flush();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(root.querySelector('[role="dialog"]')).toBeNull();
    expect(active()).toBe(opener);
  });

  it('se ferme d’un clic sur le fond, pas d’un clic dans le panneau', async () => {
    const onClose = vi.fn();
    const { root } = await openHarness({ onClose });
    act(() => root.querySelector<HTMLElement>('[role="dialog"]')!.click());
    expect(onClose).not.toHaveBeenCalled();
    act(() => root.querySelector<HTMLElement>('.reveal')!.click());
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('si le bouton d’origine a disparu, le focus va au premier repli disponible', async () => {
    const root = mount();
    function Gone() {
      const [open, setOpen] = useState(true);
      return (
        <div>
          {!open && <button id="next">Suivant</button>}
          {open && (
            <Modal onClose={() => setOpen(false)} label="x" fallback={['#absent', '#next']}>
              <button id="ok">OK</button>
            </Modal>
          )}
        </div>
      );
    }
    act(() => render(<Gone />, root));
    expect(active()?.id).toBe('ok');
    act(() => { press('Escape'); });
    await flush();
    expect(active()?.id).toBe('next');
  });
});

describe('reprise du focus', () => {
  it('focusLost : vrai sur <body> ou sur un élément désactivé, faux sur un bouton actif', () => {
    const root = mount();
    root.innerHTML = '<button id="x">x</button><div id="box" tabindex="-1"></div>';
    (document.activeElement as HTMLElement | null)?.blur();
    expect(focusLost()).toBe(true);
    const x = document.getElementById('x') as HTMLButtonElement;
    x.focus();
    expect(focusLost()).toBe(false);
    x.disabled = true;
    expect(focusLost()).toBe(true);
  });

  it('refocus ne vole pas le focus d’un élément encore actif', () => {
    const root = mount();
    root.innerHTML = '<button id="x">x</button><div id="box" tabindex="-1"></div>';
    const box = document.getElementById('box')!;
    document.getElementById('x')!.focus();
    refocus(box);
    expect(active()?.id).toBe('x');
    (document.activeElement as HTMLElement).blur();
    refocus(box);
    expect(active()?.id).toBe('box');
  });

  it('focusables ignore les éléments désactivés et tabindex="-1"', () => {
    const root = mount();
    root.innerHTML = '<button>a</button><button disabled>b</button><div tabindex="-1">c</div><div tabindex="0">d</div><input />';
    expect(focusables(root).map((e) => e.tagName + (e.textContent ?? ''))).toEqual(['BUTTONa', 'DIVd', 'INPUT']);
  });
});
