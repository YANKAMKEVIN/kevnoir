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
      { id: 'cheminee', x: 22, y: 48, label: 'La cheminée' },
      { id: 'bar', x: 80, y: 52, label: 'Le bar' },
      { id: 'piano', x: 55, y: 55, label: 'Le piano' },
      { id: 'fauteuil', x: 35, y: 72, label: 'Le fauteuil club' },
      { id: 'rideaux', x: 90, y: 30, label: 'Les rideaux' },
      { id: 'tapis', x: 60, y: 86, label: 'Le tapis' },
    ],
  },
  bibliotheque: {
    id: 'bibliotheque', name: 'Bibliothèque du manoir Vasseur', short: 'Manoir Vasseur', at: 'à la bibliothèque du manoir Vasseur', of: 'de la bibliothèque du manoir',
    mood: 'Des milliers de livres, et pas un pour raconter ce qui s’est passé ici.',
    slots: [
      { id: 'bureau', x: 50, y: 64, label: 'Le bureau en acajou' },
      { id: 'coffre', x: 78, y: 40, label: 'Le coffre-fort' },
      { id: 'globe', x: 24, y: 62, label: 'Le globe' },
      { id: 'echelle', x: 12, y: 36, label: 'L’échelle roulante' },
      { id: 'fauteuil', x: 72, y: 72, label: 'Le fauteuil à oreilles' },
      { id: 'cheminee', x: 38, y: 44, label: 'La cheminée éteinte' },
    ],
  },
  docks: {
    id: 'docks', name: 'Docks de Vellune', short: 'Les docks', at: 'aux docks', of: 'des docks',
    mood: 'La pluie tambourine sur les tôles. Une corne de brume gémit au loin.',
    slots: [
      { id: 'caisses', x: 18, y: 60, label: 'Les caisses' },
      { id: 'cordages', x: 44, y: 78, label: 'Les cordages' },
      { id: 'bureau', x: 74, y: 44, label: 'Le bureau du contremaître' },
      { id: 'tonneaux', x: 86, y: 70, label: 'Les tonneaux' },
      { id: 'lanterne', x: 36, y: 30, label: 'La lanterne' },
      { id: 'quai', x: 58, y: 88, label: 'Le bord du quai' },
    ],
  },
  cabaret: {
    id: 'cabaret', name: 'Cabaret Le Phalène', short: 'Le Phalène', at: 'au cabaret Le Phalène', of: 'du cabaret Le Phalène',
    mood: 'La fumée bleue s’attarde. Quelqu’un a laissé le micro allumé.',
    slots: [
      { id: 'scene', x: 50, y: 46, label: 'La scène' },
      { id: 'loge', x: 84, y: 44, label: 'La loge' },
      { id: 'bar', x: 14, y: 50, label: 'Le bar à miroirs' },
      { id: 'table', x: 34, y: 72, label: 'Une table ronde' },
      { id: 'rideau', x: 64, y: 28, label: 'Le rideau de velours' },
      { id: 'damier', x: 62, y: 88, label: 'Le sol en damier' },
    ],
  },
  atelier: {
    id: 'atelier', name: 'Atelier d’horlogerie Carvalho', short: 'L’atelier', at: 'à l’atelier d’horlogerie', of: 'de l’atelier d’horlogerie',
    mood: 'Cent horloges battent ensemble, comme un cœur mécanique.',
    slots: [
      { id: 'etabli', x: 46, y: 66, label: 'L’établi' },
      { id: 'astro', x: 72, y: 36, label: 'L’horloge astronomique' },
      { id: 'tiroirs', x: 16, y: 58, label: 'Les tiroirs à casiers' },
      { id: 'vitrine', x: 86, y: 62, label: 'La vitrine' },
      { id: 'escalier', x: 28, y: 32, label: 'L’escalier en colimaçon' },
      { id: 'comtoise', x: 60, y: 22, label: 'Les comtoises' },
    ],
  },
  serre: {
    id: 'serre', name: 'Serre tropicale municipale', short: 'La serre', at: 'à la serre tropicale', of: 'de la serre tropicale',
    mood: 'L’air est moite. Les orchidées semblent vous regarder.',
    slots: [
      { id: 'bassin', x: 52, y: 78, label: 'Le bassin' },
      { id: 'rempotage', x: 20, y: 64, label: 'La table de rempotage' },
      { id: 'chariot', x: 80, y: 70, label: 'Le chariot' },
      { id: 'palmiers', x: 70, y: 36, label: 'Les palmiers' },
      { id: 'orchidees', x: 34, y: 42, label: 'Les orchidées' },
      { id: 'verriere', x: 54, y: 16, label: 'La verrière' },
    ],
  },
  galerie: {
    id: 'galerie', name: 'Galerie d’antiquités Cazal', short: 'La galerie', at: 'à la galerie Cazal', of: 'de la galerie Cazal',
    mood: 'Des siècles d’objets volés à leurs tombeaux. Et un de plus, ce soir.',
    slots: [
      { id: 'pupitre', x: 50, y: 62, label: 'Le pupitre' },
      { id: 'armure', x: 16, y: 46, label: 'L’armure' },
      { id: 'sarcophage', x: 82, y: 52, label: 'Le sarcophage' },
      { id: 'vitrine', x: 32, y: 66, label: 'La vitrine à bijoux' },
      { id: 'caisses', x: 70, y: 82, label: 'Les caisses de paille' },
      { id: 'vase', x: 62, y: 40, label: 'Le vase' },
    ],
  },
  gazette: {
    id: 'gazette', name: 'Rédaction de La Gazette', short: 'La Gazette', at: 'à la rédaction de La Gazette', of: 'de la rédaction de La Gazette',
    mood: 'Les machines à écrire se sont tues. Les rotatives, elles, attendent.',
    slots: [
      { id: 'bureau', x: 40, y: 64, label: 'Un bureau encombré' },
      { id: 'liege', x: 18, y: 36, label: 'Le tableau de liège' },
      { id: 'presse', x: 76, y: 44, label: 'La presse' },
      { id: 'machine', x: 58, y: 58, label: 'La machine à écrire' },
      { id: 'cendrier', x: 26, y: 76, label: 'Le cendrier' },
      { id: 'fenetre', x: 88, y: 30, label: 'La fenêtre' },
    ],
  },
};

export const LOCATION_IDS = Object.keys(PLACES) as LocationId[];
