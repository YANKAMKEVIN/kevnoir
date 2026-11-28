import type { ItemIcon, WeaponId } from '../core/types';

/** Textes des indices posés par le générateur (données pures, sans logique). */

export const HAIR_SINGULAR: Record<string, string> = { noirs: 'noir', blonds: 'blond', roux: 'roux', gris: 'gris', bruns: 'brun', blancs: 'blanc', aucun: '' };

/** Description de l'arme du crime quand on la trouve. */
export const WEAPON_FOUND: Record<WeaponId, string> = {
  coupepapier: 'Un coupe-papier en argent ciselé. Une goutte de sang a séché sur la lame.',
  chandelier: 'Un lourd chandelier de bronze, tordu par un choc. Des cheveux collés à son pied.',
  fiole: 'Une fiole vide qui sent l’amande amère. Le bouchon porte une trace de doigt.',
  cordon: 'Un cordon de soie carmin, arraché à un rideau. Ses fibres sont étirées, presque rompues.',
  revolver: 'Un petit revolver à crosse de nacre. Il manque une balle dans le barillet, et il sent encore la poudre.',
  statuette: 'Une statuette de panthère en marbre noir. Son socle ébréché porte une tache sombre.',
  aiguille: 'Une longue aiguille à chapeau ornée d’une perle. La pointe est teintée de rouge.',
  cle_molette: 'Une clé à molette graisseuse, essuyée à la hâte. Le sang reste dans les rainures.',
};

/** Objets de décor : fausses pistes neutres, sans aucun fait logique. */
export const DECOR: { icon: ItemIcon; title: string; text: string }[] = [
  { icon: 'verre', title: 'Verre oublié', text: 'Un fond de cognac et une trace de lèvres. Un client distrait, rien de plus.' },
  { icon: 'cle', title: 'Clé sans porte', text: 'Une vieille clé en laiton. Elle n’ouvre rien ici, et l’étiquette est vierge.' },
  { icon: 'telegramme', title: 'Télégramme banal', text: '« ARRIVONS JEUDI STOP PRÉVOIR PARAPLUIES STOP ». Rien à voir avec l’affaire.' },
  { icon: 'photo', title: 'Carte postale', text: 'Une photo de vacances au bord de la mer. Des inconnus souriants.' },
  { icon: 'billet', title: 'Vieux billet', text: 'Un billet de tram de la semaine dernière, détrempé.' },
  { icon: 'gant', title: 'Gant égaré', text: 'Un gant de laine trop petit pour un adulte. Un enfant l’a perdu ici il y a longtemps.' },
  { icon: 'megot', title: 'Cendrier froid', text: 'Des mégots froids depuis des jours. Rien de récent.' },
  { icon: 'carnet', title: 'Liste de courses', text: '« Café, bougies, ficelle, sardines. » Passionnant.' },
  { icon: 'boue', title: 'Traces de pluie', text: 'De l’eau de pluie et de la boue grise, celle de toutes les rues de Vellune.' },
  { icon: 'bouton', title: 'Bouton de nacre', text: 'Un petit bouton de chemise, couvert de poussière. Il est là depuis des semaines.' },
];
