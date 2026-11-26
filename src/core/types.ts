/** Types centraux du moteur d'enquête Kevnoir. Aucune dépendance à l'UI. */

export type PersonId =
  | 'vasseur' | 'delorme' | 'mbaye' | 'carvalho' | 'ferrand' | 'saintaubin'
  | 'moreau' | 'lindqvist' | 'cazal' | 'diallo' | 'brissac' | 'marchal';

export type LocationId =
  | 'salon' | 'bibliotheque' | 'docks' | 'cabaret' | 'atelier' | 'serre' | 'galerie' | 'gazette';

export type WeaponId =
  | 'coupepapier' | 'chandelier' | 'fiole' | 'cordon' | 'revolver' | 'statuette' | 'aiguille' | 'cle_molette';

export type MotiveId = 'heritage' | 'chantage' | 'jalousie' | 'dette' | 'vengeance' | 'rivalite';

export type WoundClass = 'tranchant' | 'contondant' | 'poison' | 'strangulation' | 'balle' | 'perforant';

export type Gender = 'f' | 'm';
export type Hand = 'gauche' | 'droite';
export type ShoeSize = 'petite' | 'moyenne' | 'grande';
export type Hair = 'noirs' | 'blonds' | 'roux' | 'gris' | 'bruns' | 'blancs' | 'aucun';

export type ItemIcon =
  | 'coupepapier' | 'chandelier' | 'fiole' | 'cordon' | 'revolver' | 'statuette' | 'aiguille' | 'cle_molette'
  | 'lettre' | 'dette' | 'photo' | 'billet' | 'megot' | 'empreinte' | 'bouton' | 'mouchoir' | 'montre'
  | 'carnet' | 'cle' | 'cheveu' | 'gant' | 'boue' | 'telegramme' | 'verre';

export type Difficulty = 'inspecteur' | 'commissaire' | 'legende';

/** Traits variables d'un suspect pour une affaire donnée. */
export interface Profile {
  hand: Hand;
  smoker: boolean;
  shoe: ShoeSize;
  hair: Hair;
}

export type TraitKey = keyof Profile;
export type TraitValue = Profile[TraitKey];

/** Un fait logique porté par un indice ou une déclaration. */
export type Fact =
  | { type: 'heureDuDeces'; hour: number }
  | { type: 'blessure'; wound: WoundClass }
  | { type: 'arme'; weapon: WeaponId; bloody: boolean }
  | { type: 'trait'; trait: TraitKey; value: TraitValue }
  | { type: 'mobile'; person: PersonId; motive: MotiveId }
  | { type: 'alibiConfirme'; person: PersonId }
  | { type: 'alibiBrise'; person: PersonId }
  | { type: 'decor' };

export interface HotspotSlot {
  id: string;
  /** Position en % de l'image (0–100). */
  x: number;
  y: number;
  label: string;
}

export interface Clue {
  id: string;
  icon: ItemIcon;
  title: string;
  text: string;
  location: LocationId;
  slot: string;
  facts: Fact[];
}

export interface Alibi {
  location: LocationId;
  from: number;
  to: number;
  witness: PersonId | null;
  truthful: boolean;
}

export type StatementKind = 'alibi' | 'relation' | 'temoignage' | 'aveu';

export interface Statement {
  id: string;
  person: PersonId;
  kind: StatementKind;
  text: string;
  facts: Fact[];
  /** Si présent : l'indice qui fait craquer cette déclaration, et l'aveu qui en découle. */
  breakableBy?: string[];
  confession?: string;
  /** Faits acquis une fois l'aveu obtenu. */
  confessionFacts?: Fact[];
}

export interface SuspectFile {
  id: PersonId;
  profile: Profile;
  motive: MotiveId;
  alibi: Alibi;
  statements: Statement[];
}

export interface CaseFile {
  seed: number;
  code: string;
  difficulty: Difficulty;
  title: string;
  victim: PersonId;
  crimeScene: LocationId;
  timeOfDeath: number;
  wound: WoundClass;
  weapon: WeaponId;
  culprit: PersonId;
  suspects: SuspectFile[];
  locations: LocationId[];
  clues: Clue[];
  /** Brief d'ouverture (lu dans le dossier). */
  brief: string[];
  /** Récit de la vérité, révélé au verdict. */
  truth: string[];
  /** Budget de temps en minutes avant l'aube. */
  timeBudget: number;
  /** Heure de départ (minutes depuis minuit, peut dépasser 24h*60). */
  startMinute: number;
}
