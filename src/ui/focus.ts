import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';

/**
 * Gestion du focus clavier : fenêtres modales (focus d'entrée, Tab piégé, Échap, retour du focus)
 * et reprise du focus quand l'élément actif disparaît (changement d'écran ou d'onglet).
 * Sans cela, chaque clic qui remplace l'écran renvoyait le focus sur <body> : au clavier,
 * il fallait retraverser tout le menu pour atteindre le nouveau contenu.
 */

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function focusables(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.hasAttribute('inert'));
}

/** Le focus est-il perdu (sur <body>, nulle part, ou sur un élément retiré ou désactivé) ? */
export function focusLost(doc: Document = document): boolean {
  const a = doc.activeElement as HTMLElement | null;
  return !a || a === doc.body || !a.isConnected || a.hasAttribute('disabled');
}

/** Si le focus a été perdu, le place sur `el` (conteneur en tabIndex -1 ou premier bouton). */
export function refocus(el: HTMLElement | null | undefined): void {
  if (el && focusLost(el.ownerDocument)) el.focus({ preventScroll: true });
}

/** Reprend le focus sur le conteneur à chaque changement de `key` (écran, onglet, panneau). */
export function useRefocus<T extends HTMLElement>(key: unknown): RefObject<T | null> {
  const ref = useRef<T>(null);
  useEffect(() => { refocus(ref.current); }, [key]);
  return ref;
}

/**
 * Fenêtre modale accessible. À poser (via la ref rendue) sur l'élément qui porte role="dialog".
 * - à l'ouverture : focus sur l'élément [data-autofocus], sinon le premier élément focalisable ;
 * - Tab et Maj+Tab restent dans la fenêtre ;
 * - Échap appelle `onClose` ;
 * - à la fermeture : le focus revient d'où il venait ; si cet élément a disparu, sur le premier
 *   sélecteur de `fallback` qui trouve un élément (essayés dans l'ordre).
 */
export function useDialog<T extends HTMLElement>(onClose: () => void, fallback: string[] = []): RefObject<T | null> {
  const ref = useRef<T>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const doc = el.ownerDocument;
    const before = doc.activeElement as HTMLElement | null;
    const first = el.querySelector<HTMLElement>('[data-autofocus]') ?? focusables(el)[0] ?? el;
    first.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const list = focusables(el);
      const a = list[0];
      const z = list[list.length - 1];
      if (!a || !z) { e.preventDefault(); return; }
      const cur = doc.activeElement;
      if (e.shiftKey && (cur === a || !el.contains(cur))) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && (cur === z || !el.contains(cur))) { e.preventDefault(); a.focus(); }
    };
    doc.addEventListener('keydown', onKey, true);
    return () => {
      doc.removeEventListener('keydown', onKey, true);
      // Le rendu suivant peut retirer ou désactiver l'élément d'origine (recoin fouillé, mensonge
      // confronté) : on attend qu'il soit appliqué avant de choisir où rendre le focus.
      queueMicrotask(() => {
        if (!focusLost(doc) && !el.contains(doc.activeElement)) return;
        if (before && before !== doc.body && before.isConnected && !before.hasAttribute('disabled')) before.focus({ preventScroll: true });
        else {
          for (const sel of [...fallback, 'main.stage', '.app']) {
            const target = doc.querySelector<HTMLElement>(sel);
            if (target) { target.focus({ preventScroll: true }); break; }
          }
        }
      });
    };
  }, []);
  return ref;
}

/**
 * Échap = retour, pour un écran ou un panneau (menu du titre, réglages, archives). Ignoré si une fenêtre
 * l'a déjà traité (elle l'arrête avant), si la touche est maintenue (répétition) ou si `active` est faux.
 */
export function useEscape(onEscape: () => void, active = true): void {
  const cb = useRef(onEscape);
  cb.current = onEscape;
  // Branché dès l'affichage (et non après la peinture) : un Échap pressé aussitôt l'écran apparu compte.
  useLayoutEffect(() => {
    if (!active) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat || e.defaultPrevented) return;
      e.preventDefault();
      cb.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [active]);
}
