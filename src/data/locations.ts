import type { HotspotSlot, LocationId } from '../core/types';

export interface Place {
  id: LocationId;
  name: string;
  short: string;
  /** Article contracté : « au salon », « à la serre ». */
  at: string;
  /** Complément : « près du salon ». */
  of: string;
  mood: string;
  slots: HotspotSlot[];
}

/** Les emplacements de fouille sont calés sur les illustrations (positions en %). */
export const PLACES: Record<LocationId, Place> = {
  salon: {
    id: 'salon', name: 'Salon de l’Hôtel Aurore', short: 'Hôtel Aurore', at: 'au salon de l’Hôtel Aurore', of: 'du salon de l’Hôtel Aurore',
    mood: 'Le feu crépite encore. Le piano attend un musicien qui ne viendra plus.',
    slots: [
      { id: 'cheminee', x: 18, y: 44, label: 'La cheminée' },
      { id: 'piano', x: 70, y: 46, label: 'Le piano à queue' },
      { id: 'bar', x: 92, y: 30, label: 'Le bar' },
      { id: 'fauteuil', x: 10, y: 70, label: 'Les fauteuils club' },
      { id: 'table', x: 30, y: 78, label: 'La table basse' },
      { id: 'telephone', x: 86, y: 75, label: 'Le guéridon au téléphone' },
    ],
  },
  bibliotheque: {
    id: 'bibliotheque', name: 'Bibliothèque du manoir Vasseur', short: 'Manoir Vasseur', at: 'à la bibliothèque du manoir Vasseur', of: 'de la bibliothèque du manoir',
    mood: 'Des milliers de livres, et pas un pour raconter ce qui s’est passé ici.',
    slots: [
      { id: 'bureau', x: 45, y: 63, label: 'Le bureau en acajou' },
      { id: 'coffre', x: 21, y: 38, label: 'Le coffre-fort' },
      { id: 'globe', x: 5, y: 48, label: 'Le globe' },
      { id: 'echelle', x: 44, y: 22, label: 'L’échelle roulante' },
      { id: 'fauteuil', x: 72, y: 57, label: 'Le fauteuil à oreilles' },
      { id: 'cheminee', x: 91, y: 46, label: 'La cheminée éteinte' },
    ],
  },
  docks: {
    id: 'docks', name: 'Docks de Vellune', short: 'Les docks', at: 'aux docks', of: 'des docks',
    mood: 'La pluie tambourine sur les tôles. Une corne de brume gémit au loin.',
    slots: [
      { id: 'caisses', x: 8, y: 62, label: 'Les caisses' },
      { id: 'outils', x: 22, y: 74, label: 'La caisse à outils' },
      { id: 'cordages', x: 16, y: 54, label: 'Les cordages' },
      { id: 'tonneaux', x: 61, y: 52, label: 'Les tonneaux' },
      { id: 'chariot', x: 70, y: 66, label: 'Le chariot' },
      { id: 'bureau', x: 84, y: 40, label: 'Le bureau du contremaître' },
    ],
  },
  cabaret: {
    id: 'cabaret', name: 'Cabaret Le Phalène', short: 'Le Phalène', at: 'au cabaret Le Phalène', of: 'du cabaret Le Phalène',
    mood: 'La fumée bleue s’attarde. Quelqu’un a laissé le micro allumé.',
    slots: [
      { id: 'scene', x: 16, y: 42, label: 'La scène' },
      { id: 'loge', x: 56, y: 40, label: 'La loge' },
      { id: 'bar', x: 82, y: 40, label: 'Le bar' },
      { id: 'table', x: 40, y: 82, label: 'La table au premier plan' },
      { id: 'desserte', x: 10, y: 82, label: 'La desserte' },
      { id: 'piano', x: 33, y: 47, label: 'Le piano' },
    ],
  },
  atelier: {
    id: 'atelier', name: 'Atelier d’horlogerie Carvalho', short: 'L’atelier', at: 'à l’atelier d’horlogerie', of: 'de l’atelier d’horlogerie',
    mood: 'Cent horloges battent ensemble, comme un cœur mécanique.',
    slots: [
      { id: 'etabli', x: 45, y: 80, label: 'L’établi' },
      { id: 'astro', x: 80, y: 25, label: 'L’horloge astronomique' },
      { id: 'tiroirs', x: 35, y: 48, label: 'Les tiroirs à casiers' },
      { id: 'vitrine', x: 95, y: 45, label: 'La vitrine de montres' },
      { id: 'escalier', x: 46, y: 32, label: 'L’escalier en colimaçon' },
      { id: 'coffret', x: 20, y: 80, label: 'Le coffret rouge' },
    ],
  },
  serre: {
    id: 'serre', name: 'Serre tropicale municipale', short: 'La serre', at: 'à la serre tropicale', of: 'de la serre tropicale',
    mood: 'L’air est moite. Les orchidées semblent vous regarder.',
    slots: [
      { id: 'bassin', x: 45, y: 70, label: 'Le bassin' },
      { id: 'rempotage', x: 12, y: 78, label: 'La table de rempotage' },
      { id: 'chariot', x: 85, y: 75, label: 'Le chariot du jardinier' },
      { id: 'orchidees', x: 63, y: 60, label: 'Les orchidées' },
      { id: 'pont', x: 45, y: 52, label: 'Le petit pont' },
      { id: 'palmiers', x: 35, y: 30, label: 'Les palmiers' },
    ],
  },
  galerie: {
    id: 'galerie', name: 'Galerie d’antiquités Cazal', short: 'La galerie', at: 'à la galerie Cazal', of: 'de la galerie Cazal',
    mood: 'Des siècles d’objets volés à leurs tombeaux. Et un de plus, ce soir.',
    slots: [
      { id: 'pupitre', x: 55, y: 50, label: 'Le pupitre' },
      { id: 'armure', x: 64, y: 30, label: 'L’armure' },
      { id: 'sarcophage', x: 79, y: 45, label: 'Le sarcophage' },
      { id: 'vitrine', x: 8, y: 72, label: 'La vitrine à bijoux' },
      { id: 'caisses', x: 75, y: 80, label: 'Les caisses de paille' },
      { id: 'vase', x: 36, y: 52, label: 'Le vase' },
    ],
  },
  gazette: {
    id: 'gazette', name: 'Rédaction de La Gazette', short: 'La Gazette', at: 'à la rédaction de La Gazette', of: 'de la rédaction de La Gazette',
    mood: 'Les machines à écrire se sont tues. Les rotatives, elles, attendent.',
    slots: [
      { id: 'machine', x: 52, y: 63, label: 'La machine à écrire' },
      { id: 'cendrier', x: 66, y: 76, label: 'Le cendrier' },
      { id: 'liege', x: 65, y: 25, label: 'Le tableau de liège' },
      { id: 'presse', x: 30, y: 30, label: 'La presse' },
      { id: 'classeurs', x: 6, y: 57, label: 'Les classeurs' },
      { id: 'fenetre', x: 88, y: 40, label: 'La fenêtre' },
    ],
  },
};

export const LOCATION_IDS = Object.keys(PLACES) as LocationId[];
