import type { Gender, Hair, LocationId, PersonId } from '../core/types';

export interface Person {
  id: PersonId;
  name: string;
  short: string;
  role: string;
  gender: Gender;
  hair: Hair;
  /** Lieu où la personne a ses habitudes (pondère les alibis). */
  haunt: LocationId;
  /** Une réplique d'accroche, pour la fiche. */
  tagline: string;
  /** Tic de langage, pour colorer les dialogues. */
  voice: { greet: string; deny: string; crack: string };
}

export const CAST: Record<PersonId, Person> = {
  vasseur: {
    id: 'vasseur', name: 'Augustin Vasseur', short: 'Vasseur', role: 'Armateur', gender: 'm', hair: 'blancs', haunt: 'docks',
    tagline: 'La moitié des navires de Vellune portent son nom.',
    voice: { greet: 'Faites vite, inspecteur. Mon temps vaut de l’or.', deny: 'Vous insinuez quoi, exactement ?', crack: 'Soit. Vous êtes plus fin que vous n’en avez l’air.' },
  },
  delorme: {
    id: 'delorme', name: 'Margaux Delorme', short: 'Delorme', role: 'Chanteuse de cabaret', gender: 'f', hair: 'noirs', haunt: 'cabaret',
    tagline: 'Sa voix fait pleurer les dockers et taire les ministres.',
    voice: { greet: 'Encore un admirateur ? Ah non… un policier.', deny: 'Mon cœur, vous vous trompez de chanson.', crack: 'D’accord, d’accord… Le rideau tombe.' },
  },
  mbaye: {
    id: 'mbaye', name: 'Dr Ezra Mbaye', short: 'Mbaye', role: 'Médecin de famille', gender: 'm', hair: 'gris', haunt: 'bibliotheque',
    tagline: 'Il connaît les secrets de toutes les bonnes familles.',
    voice: { greet: 'Asseyez-vous. Vous avez l’air épuisé.', deny: 'Le secret médical ne se négocie pas.', crack: 'Je… je vous dois la vérité, je suppose.' },
  },
  carvalho: {
    id: 'carvalho', name: 'Inès Carvalho', short: 'Carvalho', role: 'Horlogère', gender: 'f', hair: 'bruns', haunt: 'atelier',
    tagline: 'Elle répare le temps des autres, jamais le sien.',
    voice: { greet: 'Vous avez cinq minutes. Je les compte.', deny: 'Vos rouages tournent à vide.', crack: 'Bien. L’heure des comptes est venue.' },
  },
  ferrand: {
    id: 'ferrand', name: 'Lucien Ferrand', short: 'Ferrand', role: 'Journaliste', gender: 'm', hair: 'bruns', haunt: 'gazette',
    tagline: 'Il vendrait sa mère pour une manchette.',
    voice: { greet: 'Tiens, la police ! Une déclaration pour la une ?', deny: 'Pas de commentaire, chef.', crack: 'Bon. Off the record, hein ?' },
  },
  saintaubin: {
    id: 'saintaubin', name: 'Hélène de Saint-Aubin', short: 'Saint-Aubin', role: 'Héritière', gender: 'f', hair: 'blonds', haunt: 'salon',
    tagline: 'Une fortune ancienne, des dettes nouvelles.',
    voice: { greet: 'On ne m’interroge pas. On me consulte.', deny: 'Quelle vulgarité.', crack: 'Très bien… mais cela ne sortira pas d’ici.' },
  },
  moreau: {
    id: 'moreau', name: 'Kenji Moreau', short: 'Moreau', role: 'Pianiste de jazz', gender: 'm', hair: 'noirs', haunt: 'cabaret',
    tagline: 'Il joue les notes que personne n’ose chanter.',
    voice: { greet: 'Vous aimez le jazz, inspecteur ?', deny: 'Fausse note.', crack: 'La mélodie change, alors.' },
  },
  lindqvist: {
    id: 'lindqvist', name: 'Rosa Lindqvist', short: 'Lindqvist', role: 'Botaniste', gender: 'f', hair: 'roux', haunt: 'serre',
    tagline: 'Elle connaît chaque plante… et chaque poison.',
    voice: { greet: 'Attention où vous marchez, les orchidées sont fragiles.', deny: 'Vous confondez les racines et les feuilles.', crack: 'Oui… c’est vrai. Pardon.' },
  },
  cazal: {
    id: 'cazal', name: 'Victor Cazal', short: 'Cazal', role: 'Antiquaire', gender: 'm', hair: 'aucun', haunt: 'galerie',
    tagline: 'Tout a un prix. Surtout le silence.',
    voice: { greet: 'Bienvenue, bienvenue ! Un objet vous intéresse ?', deny: 'Allons, allons… pure invention.', crack: 'Adjugé. Je vous dis tout.' },
  },
  diallo: {
    id: 'diallo', name: 'Amara Diallo', short: 'Diallo', role: 'Avocate', gender: 'f', hair: 'noirs', haunt: 'gazette',
    tagline: 'Elle n’a jamais perdu un procès. Pas encore.',
    voice: { greet: 'Je vous écoute. Et je prends note.', deny: 'Objection. Aucune preuve.', crack: 'Je plaide… coupable de mensonge, du moins.' },
  },
  brissac: {
    id: 'brissac', name: 'Théo Brissac', short: 'Brissac', role: 'Chauffeur de maître', gender: 'm', hair: 'bruns', haunt: 'docks',
    tagline: 'Il conduit tout le monde. Il voit tout.',
    voice: { greet: 'J’ai rien fait, moi. Je conduis, c’est tout.', deny: 'Vous me cherchez, là ?', crack: 'Ok… ok. Je vais parler.' },
  },
  marchal: {
    id: 'marchal', name: 'Odette Marchal', short: 'Marchal', role: 'Gouvernante', gender: 'f', hair: 'gris', haunt: 'bibliotheque',
    tagline: 'Trente ans de service, trente ans de silence.',
    voice: { greet: 'Essuyez vos pieds avant d’entrer.', deny: 'Je ne permettrai pas cela.', crack: 'Monsieur l’aurait voulu ainsi… je vais tout dire.' },
  },
};

export const PERSON_IDS = Object.keys(CAST) as PersonId[];

/** Accord en genre : g(p, 'gaucher', 'gauchère'). */
export function g(person: PersonId, masc: string, fem: string): string {
  return CAST[person].gender === 'f' ? fem : masc;
}
