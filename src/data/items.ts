import type { MotiveId, WeaponId, WoundClass } from '../core/types';

export interface Weapon {
  id: WeaponId;
  name: string;
  wound: WoundClass;
}

export const WEAPONS: Record<WeaponId, Weapon> = {
  coupepapier: { id: 'coupepapier', name: 'Coupe-papier en argent', wound: 'tranchant' },
  chandelier: { id: 'chandelier', name: 'Chandelier de bronze', wound: 'contondant' },
  fiole: { id: 'fiole', name: 'Fiole de poison', wound: 'poison' },
  cordon: { id: 'cordon', name: 'Cordon de soie', wound: 'strangulation' },
  revolver: { id: 'revolver', name: 'Revolver à crosse de nacre', wound: 'balle' },
  statuette: { id: 'statuette', name: 'Statuette de panthère', wound: 'contondant' },
  aiguille: { id: 'aiguille', name: 'Aiguille à chapeau', wound: 'perforant' },
  cle_molette: { id: 'cle_molette', name: 'Clé à molette', wound: 'contondant' },
};

export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];

export const WOUND_TEXT: Record<WoundClass, string> = {
  tranchant: 'une plaie nette et profonde, portée par une lame fine',
  contondant: 'un coup violent porté à la tempe avec un objet lourd',
  poison: 'des lèvres bleuies et une odeur d’amande amère : un empoisonnement',
  strangulation: 'des marques fines autour du cou : une strangulation au lien',
  balle: 'une blessure par balle de petit calibre, tirée de près',
  perforant: 'une piqûre minuscule et profonde, à la base de la nuque',
};

export const WOUND_LABEL: Record<WoundClass, string> = {
  tranchant: 'Lame', contondant: 'Objet lourd', poison: 'Poison',
  strangulation: 'Lien', balle: 'Arme à feu', perforant: 'Pointe fine',
};

export interface Motive {
  id: MotiveId;
  name: string;
  /** Ce qu'un document révèle. {s} = suspect, {v} = victime. */
  evidence: string;
  docTitle: string;
  icon: 'lettre' | 'dette' | 'photo' | 'telegramme' | 'carnet';
  /** Déni du suspect quand on parle de la victime. */
  denial: string;
  /** Aveu quand on le confronte. */
  admission: string;
  truth: string;
}

export const MOTIVES: Record<MotiveId, Motive> = {
  heritage: {
    id: 'heritage', name: 'Héritage', icon: 'lettre', docTitle: 'Brouillon de testament',
    evidence: 'Un brouillon de testament : {v} comptait déshériter {s} dès lundi.',
    denial: '{v} ? [v:Un ami|Une amie] de longue date. Je n’attendais rien de sa fortune.',
    admission: 'Oui, {v} voulait changer son testament. J’aurais tout perdu.',
    truth: '{s} ne pouvait accepter de perdre l’héritage promis.',
  },
  chantage: {
    id: 'chantage', name: 'Chantage', icon: 'photo', docTitle: 'Photographie compromettante',
    evidence: 'Une photographie compromettante de {s}, annotée de la main de {v} : « Le prix a doublé. »',
    denial: 'Nos rapports étaient strictement cordiaux. Rien d’autre.',
    admission: '{v} me faisait chanter depuis des mois avec cette photo. J’étais à bout.',
    truth: '{s} voulait en finir avec le chantage de {v}.',
  },
  jalousie: {
    id: 'jalousie', name: 'Jalousie', icon: 'lettre', docTitle: 'Lettre d’amour',
    evidence: 'Une lettre passionnée adressée à {v}, signée par le grand amour de {s}.',
    denial: '{v} ? Je [v:le|la] connaissais à peine.',
    admission: '{v} m’avait volé la personne que j’aimais. Voilà, vous êtes content ?',
    truth: '{s} était [s:rongé|rongée] par la jalousie.',
  },
  dette: {
    id: 'dette', name: 'Dette', icon: 'dette', docTitle: 'Reconnaissance de dette',
    evidence: 'Une reconnaissance de dette : {s} devait une somme colossale à {v}, exigible demain.',
    denial: 'Je ne dois rien à personne, moi.',
    admission: 'Je lui devais tout. [v:Il|Elle] exigeait d’être [v:remboursé|remboursée] demain, et je n’avais pas un sou.',
    truth: '{s} était [s:étranglé|étranglée] par une dette envers {v}.',
  },
  vengeance: {
    id: 'vengeance', name: 'Vengeance', icon: 'telegramme', docTitle: 'Vieux télégramme',
    evidence: 'Un vieux télégramme : {v} a autrefois ruiné la famille de {s}.',
    denial: 'Le passé est le passé, inspecteur.',
    admission: '{v} a détruit ma famille il y a quinze ans. Je ne l’ai jamais oublié.',
    truth: '{s} attendait sa vengeance depuis quinze ans.',
  },
  rivalite: {
    id: 'rivalite', name: 'Rivalité', icon: 'carnet', docTitle: 'Carnet de notes',
    evidence: 'Le carnet de {v} : [v:il|elle] s’apprêtait à révéler une fraude de {s} et à ruiner sa carrière.',
    denial: 'Nous étions des confrères. Rien de plus.',
    admission: '{v} allait publier mes erreurs et briser ma carrière. Tout ce que j’ai bâti.',
    truth: '{s} voulait empêcher {v} de briser sa carrière.',
  },
};

export const MOTIVE_IDS = Object.keys(MOTIVES) as MotiveId[];
