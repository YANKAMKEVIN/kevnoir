/**
 * La une de « La Gazette de Vellune » : date, numéro d'édition et dépêches du jour.
 * Fonctions pures (aucun accès au DOM ni à l'horloge) : tout dépend de la date reçue.
 */
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'] as const;
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'] as const;

/** Premier numéro imprimé : la Gazette paraissait déjà avant l'arrivée du joueur. */
export const PREMIER_NUMERO = 412;

/** « samedi 28 novembre » (« 1er » pour le premier du mois), sans année : Vellune n'a pas d'époque datée. */
export function editionDate(d: Date): string {
  const jour = d.getDate();
  return `${JOURS[d.getDay()]!} ${jour === 1 ? '1er' : jour} ${MOIS[d.getMonth()]!}`;
}

/** Numéro d'édition sur quatre chiffres : un numéro de plus par affaire jouée. */
export function editionNumber(played: number): string {
  const n = PREMIER_NUMERO + Math.max(0, Math.floor(Number.isFinite(played) ? played : 0));
  return `N° ${String(n).padStart(4, '0')}`;
}

export const DEPECHES = [
  'Pluie sur Vellune jusqu’à l’aube',
  'Docks : un cargo rentre au port tous feux éteints',
  'Le Phalène jouera jusqu’à quatre heures',
  'Hôtel Aurore : la direction ne commente pas',
  'Le préfet promet « toute la lumière »',
  'Manoir Vasseur : les grilles restent closes',
  'Serre municipale : une orchidée rare a fleuri',
  'Galerie Cazal : un lot d’antiquités retiré de la vente',
  'L’horloger Carvalho remonte l’heure de la ville',
  'Tramways : dernier départ à minuit dix',
] as const;

/** Nombre de dépêches sur le fil de la une. */
export const DEPECHES_PAR_JOUR = 5;

/** Les dépêches du jour : même fil pour tout le monde un jour donné, décalé d'une dépêche chaque jour. */
export function depechesDuJour(d: Date): string[] {
  const jours = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
  const debut = ((jours % DEPECHES.length) + DEPECHES.length) % DEPECHES.length;
  return Array.from({ length: DEPECHES_PAR_JOUR }, (_, i) => DEPECHES[(debut + i) % DEPECHES.length]!);
}

/** Part de la nuit écoulée (0 à 1) : longueur du filet rouge du bouclage. Mode détente : pas d'échéance, filet vide. */
export function bouclage(elapsed: number, budget: number, relaxed: boolean): number {
  if (relaxed || !(budget > 0)) return 0;
  return Math.min(1, Math.max(0, elapsed / budget));
}
