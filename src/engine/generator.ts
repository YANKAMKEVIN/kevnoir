import { createRng, seedToCode, type Rng } from '../core/rng';
import { fill, formatHour } from '../core/text';
import type {
  Alibi, CaseFile, Clue, Difficulty, Fact, ItemIcon, LocationId, MotiveId, PersonId, Profile,
  Statement, SuspectFile, TraitKey, WeaponId,
} from '../core/types';
import { CAST, PERSON_IDS, g } from '../data/cast';
import { MOTIVES, MOTIVE_IDS, WEAPONS, WEAPON_IDS, WOUND_TEXT } from '../data/items';
import { LOCATION_IDS, PLACES } from '../data/locations';
import { DIFFICULTY } from './rules';
import { candidatesFrom, type Knowledge } from './solver';

export const SUSPECT_COUNT = 4;
export const AUTOPSY_ID = 'autopsie';

export function initials(id: PersonId): string {
  const name = CAST[id].name.replace(/^Dr\s+/, '');
  const parts = name.split(/\s+/).filter((w) => !/^(de|du|la|le)$/i.test(w));
  return parts.map((w) => w.split('-').map((x) => `${x.charAt(0)}.`).join('-')).join(' ');
}

interface Draft {
  rng: Rng;
  clues: Clue[];
  slotsUsed: Map<LocationId, Set<string>>;
  counter: number;
}

function freeSlots(d: Draft, loc: LocationId): string[] {
  const used = d.slotsUsed.get(loc) ?? new Set<string>();
  return PLACES[loc].slots.map((s) => s.id).filter((s) => !used.has(s));
}

function addClue(d: Draft, loc: LocationId, icon: ItemIcon, title: string, text: string, facts: Fact[]): Clue | null {
  const free = freeSlots(d, loc);
  if (free.length === 0) return null;
  const slot = d.rng.pick(free);
  const set = d.slotsUsed.get(loc) ?? new Set<string>();
  set.add(slot);
  d.slotsUsed.set(loc, set);
  const clue: Clue = { id: `c${++d.counter}`, icon, title, text, location: loc, slot, facts };
  d.clues.push(clue);
  return clue;
}

const HAIR_SINGULAR: Record<string, string> = { noirs: 'noir', blonds: 'blond', roux: 'roux', gris: 'gris', bruns: 'brun', blancs: 'blanc', aucun: '' };

const HALF = (rng: Rng, a: number, b: number): number => rng.int(a * 2, b * 2) / 2;

function rollProfile(rng: Rng, id: PersonId): Profile {
  return {
    hand: rng.chance(0.32) ? 'gauche' : 'droite',
    smoker: rng.chance(0.45),
    shoe: rng.pick(['petite', 'moyenne', 'grande'] as const),
    hair: CAST[id].hair,
  };
}

/** Traits utilisables comme indice : il faut qu'un objet puisse les prouver. */
function usableTraits(culprit: Profile, victimHair: string): TraitKey[] {
  const out: TraitKey[] = ['hand', 'shoe'];
  if (culprit.smoker) out.push('smoker');
  if (culprit.hair !== 'aucun' && culprit.hair !== victimHair) out.push('hair');
  return out;
}

function matching(suspects: SuspectFile[], culprit: SuspectFile, traits: TraitKey[]): SuspectFile[] {
  return suspects.filter((s) => traits.every((t) => s.profile[t] === culprit.profile[t]));
}

function subsets<T>(items: T[]): T[][] {
  const out: T[][] = [];
  for (let mask = 1; mask < 1 << items.length; mask++) {
    out.push(items.filter((_, i) => mask & (1 << i)));
  }
  return out;
}

/** Choisit un ensemble minimal de traits qui désigne seul le coupable. */
function chooseTraits(rng: Rng, suspects: SuspectFile[], culprit: SuspectFile, victimHair: string, allowGiveaway: boolean): TraitKey[] | null {
  const usable = usableTraits(culprit.profile, victimHair);
  const valid = subsets(usable).filter((set) => {
    if (set.length > 3) return false;
    if (matching(suspects, culprit, set).length !== 1) return false;
    if (!allowGiveaway && set.some((t) => matching(suspects, culprit, [t]).length < 2)) return false;
    // minimal : aucun sous-ensemble strict ne suffit
    return !subsets(set).some((sub) => sub.length < set.length && matching(suspects, culprit, sub).length === 1);
  });
  if (valid.length === 0) return null;
  return rng.pick(valid);
}

const WEAPON_FOUND: Record<WeaponId, string> = {
  coupepapier: 'Un coupe-papier en argent ciselé. Une goutte de sang a séché sur la lame.',
  chandelier: 'Un lourd chandelier de bronze, tordu par un choc. Des cheveux collés à son pied.',
  fiole: 'Une fiole vide qui sent l’amande amère. Le bouchon porte une trace de doigt.',
  cordon: 'Un cordon de soie carmin, arraché à un rideau. Ses fibres sont étirées, presque rompues.',
  revolver: 'Un petit revolver à crosse de nacre. Il manque une balle dans le barillet, et il sent encore la poudre.',
  statuette: 'Une statuette de panthère en marbre noir. Son socle ébréché porte une tache sombre.',
  aiguille: 'Une longue aiguille à chapeau ornée d’une perle. La pointe est teintée de rouge.',
  cle_molette: 'Une clé à molette graisseuse, essuyée à la hâte. Le sang reste dans les rainures.',
};

const DECOR: { icon: ItemIcon; title: string; text: string }[] = [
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

function alibiWindow(rng: Rng, tod: number): { from: number; to: number } {
  return { from: tod - HALF(rng, 1, 2), to: tod + HALF(rng, 0.5, 1.5) };
}

export interface GenerateOptions {
  seed: number;
  difficulty?: Difficulty;
}

/** Génère une affaire complète, cohérente et soluble, à partir d'une graine. */
export function generateCase({ seed, difficulty = 'commissaire' }: GenerateOptions): CaseFile {
  for (let attempt = 0; attempt < 40; attempt++) {
    const result = tryGenerate(seed, difficulty, attempt);
    if (result) return result;
  }
  throw new Error(`Impossible de générer une affaire pour la graine ${seed}`);
}

function tryGenerate(seed: number, difficulty: Difficulty, attempt: number): CaseFile | null {
  const rules = DIFFICULTY[difficulty];
  const rng = createRng(seed).fork(`essai-${attempt}`);
  const people = rng.shuffle(PERSON_IDS);
  const victim = people[0] as PersonId;
  const suspectIds = people.slice(1, 1 + SUSPECT_COUNT) as PersonId[];
  const culpritId = rng.pick(suspectIds);

  const locs = rng.shuffle(LOCATION_IDS);
  const crimeScene = locs[0] as LocationId;
  const others = locs.slice(1);

  const weapon = rng.pick(WEAPON_IDS);
  const wound = WEAPONS[weapon].wound;
  const tod = rng.pick([21, 21.5, 22, 22.5]);
  const startMinute = Math.round((tod + 1.25) * 4) / 4 * 60;
  const motives = rng.shuffle(MOTIVE_IDS);

  // Profils + alibis
  const suspects: SuspectFile[] = suspectIds.map((id, i) => {
    const haunt = CAST[id].haunt;
    const loc = haunt !== crimeScene && rng.chance(0.55) ? haunt : rng.pick(others);
    const win = alibiWindow(rng, tod);
    const alibi: Alibi = { location: loc, from: win.from, to: win.to, witness: null, truthful: id !== culpritId };
    return { id, profile: rollProfile(rng, id), motive: motives[i] as MotiveId, alibi, statements: [] };
  });
  const culprit = suspects.find((s) => s.id === culpritId) as SuspectFile;
  const innocents = suspects.filter((s) => s.id !== culpritId);

  // Re-tirer les profils jusqu'à obtenir un ensemble de traits discriminant.
  let traits: TraitKey[] | null = null;
  for (let i = 0; i < 60 && !traits; i++) {
    traits = chooseTraits(rng, suspects, culprit, CAST[victim].hair, rules.allowSingleTraitGiveaway);
    if (!traits) suspects.forEach((s) => (s.profile = rollProfile(rng, s.id)));
  }
  if (!traits) return null;

  const d: Draft = { rng, clues: [], slotsUsed: new Map(), counter: 0 };
  const v = victim;

  // --- Scène de crime : arme, traits, montre
  const weaponAtScene = rng.chance(0.6);
  const weaponLoc = weaponAtScene ? crimeScene : rng.pick(others);
  const weaponClue = addClue(d, weaponLoc, weapon, WEAPONS[weapon].name, WEAPON_FOUND[weapon] + (weaponAtScene ? '' : ' Quelqu’un a voulu le faire disparaître ici.'), [
    { type: 'arme', weapon, bloody: true },
  ]);
  if (!weaponClue) return null;

  for (const t of traits) {
    const p = culprit.profile;
    let clue: Clue | null = null;
    if (t === 'smoker') {
      clue = addClue(d, crimeScene, 'megot', 'Mégot encore tiède', 'Un mégot écrasé près du corps, encore tiède. La victime ne fumait pas : l’assassin, si.', [{ type: 'trait', trait: 'smoker', value: true }]);
    } else if (t === 'shoe') {
      const size = p.shoe === 'petite' ? 'une petite pointure' : p.shoe === 'moyenne' ? 'une pointure moyenne' : 'une grande pointure';
      clue = addClue(d, crimeScene, 'empreinte', 'Empreinte de pas', `Une empreinte nette dans une flaque de cire et de boue, laissée par ${size}. Elle mène vers le corps.`, [{ type: 'trait', trait: 'shoe', value: p.shoe }]);
    } else if (t === 'hair') {
      clue = addClue(d, crimeScene, 'cheveu', 'Cheveu sous scellé', `Un cheveu ${HAIR_SINGULAR[p.hair]} accroché au col de ${CAST[v].short}. Ce n’est pas le sien.`, [{ type: 'trait', trait: 'hair', value: p.hair }]);
    } else if (t === 'hand') {
      // porté par le rapport d'autopsie
      continue;
    }
    if (!clue) return null;
  }

  // --- Brisures d'alibi du coupable
  const breakRoutes = rng.shuffle(['registre', 'temoin', 'objet'] as const).slice(0, rules.alibiBreaks);
  const alibiBreakers: string[] = [];
  let lyingWitness: SuspectFile | null = null;
  const culpritLoc = culprit.alibi.location;
  for (const route of breakRoutes) {
    if (route === 'registre') {
      const left = formatHour(tod - HALF(rng, 1, 1.5));
      const c = addClue(d, culpritLoc, 'carnet', 'Registre des entrées', `Le registre tenu ${PLACES[culpritLoc].at} : ${CAST[culprit.id].short} est ${g(culprit.id, 'parti', 'partie')} à ${left}, bien avant l’heure du crime.`, [{ type: 'alibiBrise', person: culprit.id }]);
      if (!c) return null;
      alibiBreakers.push(c.id);
    } else if (route === 'objet') {
      const c = addClue(d, crimeScene, 'mouchoir', 'Mouchoir brodé', `Un mouchoir de dentelle brodé des initiales « ${initials(culprit.id)} », tombé là ce soir : il est encore parfumé. Son propriétaire était sur les lieux du crime.`, [{ type: 'alibiBrise', person: culprit.id }]);
      if (!c) return null;
      alibiBreakers.push(c.id);
    } else {
      lyingWitness = rng.pick(innocents);
      lyingWitness.alibi.location = culpritLoc;
      culprit.alibi.witness = lyingWitness.id;
    }
  }

  // --- Confirmations d'alibi des innocents
  const confirmClue = new Map<PersonId, string>();
  for (const s of innocents) {
    const loc = s.alibi.location;
    const icon: ItemIcon = loc === 'cabaret' || loc === 'salon' ? 'billet' : 'carnet';
    const text = icon === 'billet'
      ? `Un ticket de vestiaire au nom de ${CAST[s.id].short}, déposé à ${formatHour(s.alibi.from)} et repris à ${formatHour(s.alibi.to)}. Impossible d’être ailleurs entre-temps.`
      : `Le registre tenu ${PLACES[loc].at} confirme la présence de ${CAST[s.id].short} de ${formatHour(s.alibi.from)} à ${formatHour(s.alibi.to)}.`;
    const c = addClue(d, loc, icon, icon === 'billet' ? 'Ticket de vestiaire' : 'Registre des entrées', text, [{ type: 'alibiConfirme', person: s.id }]);
    if (!c) return null;
    confirmClue.set(s.id, c.id);
  }

  // --- Mobiles
  const docClue = new Map<PersonId, string>();
  const herrings = rng.shuffle(innocents).slice(0, Math.min(rules.redHerringMotives, innocents.length));
  for (const s of [culprit, ...herrings]) {
    const m = MOTIVES[s.motive];
    const candidates = rng.shuffle([...others.filter((l) => freeSlots(d, l).length > 0), crimeScene]);
    let placed: Clue | null = null;
    for (const loc of candidates) {
      placed = addClue(d, loc, m.icon, m.docTitle, fill(m.evidence, { s: s.id, v }), [{ type: 'mobile', person: s.id, motive: s.motive }]);
      if (placed) break;
    }
    if (!placed) return null;
    docClue.set(s.id, placed.id);
  }

  // --- Arme leurre
  if (rules.decoyWeapon) {
    const pool = WEAPON_IDS.filter((w) => WEAPONS[w].wound !== wound);
    const decoy = rng.pick(pool);
    const loc = rng.pick(others.filter((l) => freeSlots(d, l).length > 0));
    addClue(d, loc, decoy, WEAPONS[decoy].name, `${WEAPONS[decoy].name}, parfaitement propre. Inquiétant, mais rien n’indique que cet objet ait servi ce soir.`, [{ type: 'arme', weapon: decoy, bloody: false }]);
  }

  // --- Montre de la victime (heure exacte)
  addClue(d, crimeScene, 'montre', 'Montre brisée', `La montre à gousset de ${CAST[v].short}, brisée dans sa chute. Les aiguilles se sont arrêtées à ${formatHour(tod)}.`, [{ type: 'heureDuDeces', hour: tod }]);

  // Lieux de l'affaire : scène + lieux d'alibi + lieux où des indices ont été posés.
  const used = new Set<LocationId>([crimeScene, ...suspects.map((s) => s.alibi.location), ...d.clues.map((c) => c.location)]);
  const caseLocations = LOCATION_IDS.filter((l) => used.has(l));
  if (caseLocations.length < 4) return null;

  // --- Décor (fausses pistes neutres)
  const decor = rng.shuffle(DECOR);
  let di = 0;
  for (const loc of caseLocations) {
    for (let k = 0; k < rules.decorPerLocation && di < decor.length; k++) {
      const item = decor[di++] as (typeof DECOR)[number];
      addClue(d, loc, item.icon, item.title, item.text, [{ type: 'decor' }]);
    }
  }

  // --- Déclarations
  let sid = 0;
  const st = (person: PersonId, kind: Statement['kind'], text: string, extra: Partial<Statement> = {}): Statement => ({
    id: `s${++sid}`, person, kind, text, facts: [], ...extra,
  });

  for (const s of suspects) {
    const a = s.alibi;
    const witnessLine = a.witness ? ` Demandez donc à ${CAST[a.witness].short}, [s:il|elle] vous le confirmera.` : '';
    const alibiText = fill(`J’étais ${PLACES[a.location].at}, de ${formatHour(a.from)} à ${formatHour(a.to)}.${witnessLine}`, { s: a.witness ?? s.id });
    s.statements.push(st(s.id, 'alibi', alibiText, s.id === culprit.id ? {
      breakableBy: [...alibiBreakers],
      confession: fill(`C’est vrai… je n’étais pas ${PLACES[a.location].at}. J’étais ${PLACES[crimeScene].at}. Mais quand je suis [s:arrivé|arrivée], {v} était déjà [v:mort|morte] ! Je vous le jure !`, { s: s.id, v }),
      confessionFacts: [{ type: 'alibiBrise', person: s.id }],
    } : {}));

    const m = MOTIVES[s.motive];
    const doc = docClue.get(s.id);
    s.statements.push(st(s.id, 'relation', fill(m.denial, { s: s.id, v }), doc ? {
      breakableBy: [doc], confession: fill(m.admission, { s: s.id, v }),
      confessionFacts: [{ type: 'mobile', person: s.id, motive: s.motive }],
    } : {}));
  }

  // Témoignages
  const deflectTarget = rng.pick(innocents);
  for (const s of suspects) {
    if (s.id === culprit.id) {
      const confirm = confirmClue.get(deflectTarget.id);
      s.statements.push(st(s.id, 'temoignage', fill(`Vers ${formatHour(tod)}, j’ai vu {w} rôder près ${PLACES[crimeScene].of}. [w:Il|Elle] avait l’air nerveux.`, { w: deflectTarget.id }).replace('nerveux', g(deflectTarget.id, 'nerveux', 'nerveuse')), confirm ? {
        breakableBy: [confirm], confession: fill('Bon… il faisait sombre. J’ai peut-être confondu. Je… je voulais juste qu’on vous lance sur une autre piste.', {}),
      } : {}));
    } else if (lyingWitness && s.id === lyingWitness.id) {
      const deny = st(s.id, 'temoignage', fill(`{w} ? Ah non. Je n’ai pas vu [w:ce monsieur|cette dame] ${PLACES[culpritLoc].at} de toute la soirée, et j’y étais du début à la fin.`, { w: culprit.id }), {
        facts: [{ type: 'alibiBrise', person: culprit.id }],
      });
      s.statements.push(deny);
      culprit.statements.find((x) => x.kind === 'alibi')?.breakableBy?.push(deny.id);
    } else {
      const mate = innocents.find((o) => o.id !== s.id && o.alibi.location === s.alibi.location);
      if (mate) {
        s.statements.push(st(s.id, 'temoignage', fill(`J’ai passé la soirée ${PLACES[s.alibi.location].at} avec {w}. [w:Il|Elle] n’a pas bougé, je peux en témoigner.`, { w: mate.id }), {
          facts: [{ type: 'alibiConfirme', person: mate.id }],
        }));
      } else {
        const gossip = rng.pick(suspects.filter((o) => o.id !== s.id));
        s.statements.push(st(s.id, 'temoignage', fill(rng.pick([
          'On dit que {v} a eu une violente dispute avec {w} la semaine dernière. Je n’en sais pas plus.',
          '{v} avait beaucoup d’ennemis. {w} n’était pas [w:le plus tendre|la plus tendre] avec [v:lui|elle].',
          'Je n’ai rien vu, rien entendu. Mais si j’étais vous, je regarderais du côté de {w}.',
        ]), { v, w: gossip.id })));
      }
    }
  }

  // --- Rapport d'autopsie (indice initial)
  const autopsyFacts: Fact[] = [{ type: 'blessure', wound }, { type: 'heureDuDeces', hour: tod }];
  let handLine = '';
  if (traits.includes('hand')) {
    autopsyFacts.push({ type: 'trait', trait: 'hand', value: culprit.profile.hand });
    handLine = ` L’angle du coup est formel : l’agresseur se servait de sa main ${culprit.profile.hand}.`;
  }
  const autopsy: Clue = {
    id: AUTOPSY_ID, icon: 'carnet', title: 'Rapport du légiste', location: crimeScene, slot: '',
    text: `${CAST[v].name} présente ${WOUND_TEXT[wound]}. Décès survenu vers ${formatHour(tod)}, à une demi-heure près.${handLine}`,
    facts: autopsyFacts,
  };
  d.clues.unshift(autopsy);

  const place = PLACES[crimeScene];
  const names = suspects.map((s) => CAST[s.id].name);
  const brief = [
    `${formatHour(startMinute / 60)}. Le téléphone sonne dans votre bureau. On a retrouvé ${CAST[v].name}, ${CAST[v].role.toLowerCase()}, sans vie ${place.at}.`,
    `D’après le légiste, ${WOUND_TEXT[wound]}. La mort remonte à ${formatHour(tod)} environ.`,
    `Quatre personnes avaient une raison de croiser ${CAST[v].short} ce soir : ${names.slice(0, 3).join(', ')} et ${names[3]}.`,
    'Vous avez jusqu’à l’aube. Après, la piste sera froide et le coupable, loin.',
  ];

  const cm = MOTIVES[culprit.motive];
  const truth = [
    fill(cm.truth, { s: culprit.id, v }),
    fill(`Ce soir-là, {s} prétendait être ${PLACES[culpritLoc].at}. En réalité, vers ${formatHour(tod)}, [s:il|elle] a rejoint {v} ${place.at}.`, { s: culprit.id, v }),
    fill(`L’arme : ${WEAPONS[weapon].name.toLowerCase()}. ${weaponAtScene ? `Dans la panique, [s:il|elle] l’a abandonnée sur place.` : `[s:Il|Elle] l’a cachée ${PLACES[weaponLoc].at} avant de reparaître, l’air de rien.`}`, { s: culprit.id }),
    fill('Mais on n’efface pas tout : la pluie de Vellune garde les traces, et vous les avez lues.', {}),
  ];

  const cf: CaseFile = {
    seed, code: seedToCode(seed), difficulty,
    title: `Mort ${place.at}`,
    victim: v, crimeScene, timeOfDeath: tod, wound, weapon, culprit: culprit.id, suspects,
    locations: caseLocations, clues: d.clues, brief, truth,
    timeBudget: rules.timeBudget, startMinute,
  };
  return verifyCase(cf) ? cf : null;
}

/** Toutes les informations obtenables dans l'affaire. */
export function fullKnowledge(cf: CaseFile): Knowledge {
  const facts: Fact[] = cf.clues.flatMap((c) => c.facts);
  for (const s of cf.suspects) {
    for (const stmt of s.statements) facts.push(...stmt.facts);
  }
  // Aveux : le coupable admet sa présence et son mobile une fois confondu.
  return {
    facts,
    profiles: Object.fromEntries(cf.suspects.map((s) => [s.id, s.profile])),
    suspects: cf.suspects.map((s) => s.id),
  };
}

/** Vérifie que l'affaire est soluble et sans ambiguïté par deux chemins indépendants. */
export function verifyCase(cf: CaseFile): boolean {
  const k = fullKnowledge(cf);
  const res = candidatesFrom(k);
  if (res.culprits.length !== 1 || res.culprits[0] !== cf.culprit) return false;
  // Chemin 1 : les traits seuls désignent le coupable.
  const traitsOnly = candidatesFrom({ ...k, facts: k.facts.filter((f) => f.type === 'trait') });
  if (traitsOnly.culprits.length !== 1 || traitsOnly.culprits[0] !== cf.culprit) return false;
  // Chemin 2 : les alibis seuls (confirmés + brisé).
  const alibis = candidatesFrom({ ...k, facts: k.facts.filter((f) => f.type === 'alibiConfirme' || f.type === 'alibiBrise') });
  if (alibis.culprits.length !== 1 || alibis.culprits[0] !== cf.culprit) return false;
  if (res.weapon !== cf.weapon) return false;
  const culprit = cf.suspects.find((s) => s.id === cf.culprit);
  if (!culprit || res.motives[cf.culprit] !== culprit.motive) return false;
  return true;
}
