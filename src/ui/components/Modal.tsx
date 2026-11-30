import type { ComponentChildren } from 'preact';
import { useDialog } from '../focus';

interface Props {
  onClose: () => void;
  /** Nom lu par les lecteurs d'écran. */
  label: string;
  /** Classes du fond (clic = fermer) et du panneau. */
  backdrop?: string;
  panel?: string;
  /** Où rendre le focus si l'élément d'origine a disparu (sélecteurs essayés dans l'ordre). */
  fallback?: string[];
  children: ComponentChildren;
}

/** Fenêtre modale : fond cliquable, Échap pour fermer, focus piégé puis rendu à la fermeture. */
export function Modal({ onClose, label, backdrop = 'reveal', panel = 'reveal-inner', fallback, children }: Props) {
  const ref = useDialog<HTMLDivElement>(onClose, fallback);
  return (
    <div class={backdrop} onClick={onClose}>
      <div ref={ref} class={panel} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
