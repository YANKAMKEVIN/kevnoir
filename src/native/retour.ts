/** Bouton retour d'Android (et glisser du bord gauche sur iOS) : ce qu'il fait selon l'écran (logique pure, testée). */
export type ActionRetour = 'quitter' | 'fermer' | 'sousMenu' | 'onglet' | 'titre';
export type Onglet = 'ville' | 'scene' | 'suspects' | 'interrogatoire' | 'tableau' | 'carnet' | 'accuser';

export interface EtatRetour {
  /** Écran affiché : 'titre', 'briefing', 'enquete', 'verdict', 'archives' ou 'reglages'. */
  ecran: string;
  /** Une fenêtre (indice trouvé, pièce du carnet, confrontation, accusation…) est ouverte. */
  fenetre: boolean;
  /** Sur le titre, un sous-menu (grade, code d'un dossier) est ouvert. */
  sousMenu: boolean;
  /** Onglet de l'enquête. */
  onglet: Onglet;
}

/** Onglet où ramène le retour pendant l'enquête : l'interrogatoire revient aux suspects, le reste à la ville. */
export function ongletPrecedent(o: Onglet): Onglet {
  return o === 'interrogatoire' ? 'suspects' : 'ville';
}

/**
 * Une fenêtre ouverte se ferme comme avec Échap. Pendant l'enquête, le retour remonte d'un onglet
 * (interrogatoire → suspects → ville) ; depuis la ville (ou la scène qu'on y visite), il ramène au
 * titre, l'affaire enregistrée, comme le bouton menu. Les autres écrans reviennent au titre. Sur le
 * titre, un sous-menu revient au menu principal (son lien « ← Retour ») ; seul le menu principal
 * ferme l'appli.
 */
export function actionRetour(e: EtatRetour): ActionRetour {
  if (e.fenetre) return 'fermer';
  if (e.ecran === 'titre') return e.sousMenu ? 'sousMenu' : 'quitter';
  if (e.ecran === 'enquete' && e.onglet !== 'ville' && e.onglet !== 'scene') return 'onglet';
  return 'titre';
}
