// Fiche de gestes rédigée par le moteur, pour une recette qui n'a pas la sienne dans catalogue/gestes/.
// Elle part des données de la recette : ingrédients et leur mise en place, cuisson retenue par le planning et sa
// consigne, étapes avant et après cuisson, signe de cuisson (« jusqu'à ce que… »). Elle suit les mêmes règles que
// les fiches écrites à la main : on épluche une fois pour tous les plats, on coupe là où ça cuira, la viande crue
// passe en dernier, ce qui cuit seul part d'abord, et chaque cuisson qui sonne a son geste.
// Une fiche écrite à la main reste prioritaire : celle-ci n'est qu'un repli, moins détaillé.

import type { Contexte } from './eligibilite.ts';
import { etapesParPhase } from './etapes.ts';
import type { CuissonFiche, FicheGestes, Foyer, GesteFiche, VarianteGestes } from './gestes.ts';
import { FAMILLES_PROTEINE_ANIMALE, miseEnPlaceDe } from './regles.ts';
import type { Ingredient, Methode, RecetteRetenue, Ustensile } from './types.ts';

export const FOYER_DE_LA_METHODE: Record<Methode, Foyer | null> = {
  casserole: 'feu', four: 'four', vapeur: 'vapeur', 'micro-ondes': 'micro-ondes', airfryer: 'airfryer', autocuiseur: 'autocuiseur',
  poele: null, 'sans-cuisson': null,
};

const DANS: Record<Methode, string> = {
  casserole: 'dans la casserole', four: 'dans le plat à four', vapeur: 'dans le panier du cuiseur', 'micro-ondes': 'dans le plat du micro-ondes',
  airfryer: 'dans le panier de l\'airfryer', autocuiseur: 'dans la cuve de l\'autocuiseur', poele: 'dans un saladier, prêts pour la poêle',
  'sans-cuisson': 'dans le saladier',
};

const AU_FOYER: Record<Foyer, string> = {
  feu: 'Sur le feu', four: 'Au four', vapeur: 'À la vapeur', 'micro-ondes': 'Au micro-ondes', airfryer: 'À l\'airfryer', autocuiseur: 'À l\'autocuiseur',
};

/** Minutes d'attente sans dommage, une fois la cuisson finie. Le feu se coupe d'une main : il est calmé tout de suite. */
const PATIENCE: Record<Foyer, number> = { feu: 5, four: 3, vapeur: 30, 'micro-ondes': 20, airfryer: 10, autocuiseur: 30 };

/** Le four froid allonge la cuisson : le minuteur compte le préchauffage. */
const PRECHAUFFAGE_MIN = 10;

const USTENSILES_DE_LA_METHODE: Record<Methode, string[]> = {
  casserole: [], four: ['Plat à four'], vapeur: ['Cuiseur vapeur'], 'micro-ondes': ['Plat à micro-ondes et son couvercle'],
  airfryer: ['Airfryer'], autocuiseur: ['Autocuiseur'], poele: ['Poêle', 'Saladier'], 'sans-cuisson': ['Saladier'],
};
const NOM_USTENSILE: Record<Ustensile, string> = {
  'moules-muffins': 'Moules à muffins', 'moule-cake': 'Moule à cake', 'plaque-patisserie': 'Plaque à pâtisserie',
  ramequins: 'Ramequins', 'bacs-glacons': 'Bacs à glaçons', 'pots-verre': 'Pots en verre', 'sacs-congelation': 'Sacs de congélation',
};

/** Ce qui ne se fait pas dans le geste de cuisson : remplir, mixer, ranger viennent après, pour toute la session. */
const APRES_LES_BOITES = /mix|portion|\bparts?\b|répart|boîte|bocal|pots?\b|congel|réfrigér|frigo|refroidi|tiédi|servir|conserv|bac à glaçons|prélever/i;

/** Légumes et fruits qu'on lave et qu'on coupe sans les éplucher. */
const SANS_EPLUCHER = /^(courgette|endive|champignon|epinards|brocoli|chou|haricot-vert|tomate|poivron|petits-pois|blette|poireau|fenouil|aubergine|fraise|fruits-rouges|framboise|myrtille|cerise|raisin|abricot|prune|peche|nectarine|figue|rhubarbe|basilic|persil|menthe|ciboulette|aneth|coriandre|salade|radis|concombre)/;
/** Mots d'un nom d'ingrédient qui ne désignent pas l'animal : « filet de cabillaud » se reconnaît à « cabillaud ». */
const MOTS_VAGUES = new Set(['filet', 'filets', 'escalope', 'escalopes', 'blanc', 'blancs', 'haché', 'hachée', 'hache', 'cuisse', 'cuisses', 'steak', 'pavé', 'pavés', 'sans', 'peau', 'frais', 'fraîche', 'fraîches', 'tranche', 'tranches', 'maigre', 'émincé']);

/** Nom court d'un plat : ce qui tient sur une pastille de minuteur. */
export function nomDuPlat(nom: string): string {
  let s = nom.split(',')[0]!.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const sans = s.replace(/\s+(aux|au|à la|à l'|à l’|avec|sur)\s.*$/i, '');
  if (sans.split(' ').length >= 2 || sans.length >= 8) s = sans;
  for (const coupure of [' de ', ' et ', ' à ']) {
    if (s.length <= 26) break;
    const i = s.indexOf(coupure, 6);
    if (i > 0) s = s.slice(0, i);
  }
  while (s.length > 30 && s.includes(' ')) s = s.slice(0, s.lastIndexOf(' '));
  return s;
}

const estAnimal = (i: Ingredient) => i.categorie === 'proteine' && FAMILLES_PROTEINE_ANIMALE.has(i.famille) && i.famille !== 'oeuf';
const minuscule = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const liste = (ids: string[]) => `{liste ${ids.join(' ')}}`;

/** Le signe que c'est cuit, tiré des étapes : « jusqu'à ce que les carottes s'écrasent… » devient « Les carottes s'écrasent… ». */
export function signeDeCuisson(etapes: string[]): string | null {
  const net = (t: string) => t.replace(/[.;!]+$/, '').trim();
  for (const e of etapes) {
    const m = e.match(/jusqu['’]à ce qu(?:e\s+|['’])(.+)$/i);
    if (!m) continue;
    const t = net(m[1]!.split(/,?\s+puis\s|\s;\s/)[0]!).replace(/\bsoient\b/g, 'sont').replace(/\bsoit\b/g, 'est').replace(/\baient\b/g, 'ont').replace(/\bait\b/g, 'a');
    if (t.length >= 6) return `${majuscule(t)}.`;
  }
  for (const e of etapes) {
    const m = e.match(/jusqu['’]à\s+(.+)$/i);
    if (!m) continue;
    const t = net(m[1]!);
    if (t.length >= 6 && !/^\d/.test(t)) return `Cuit jusqu'à ${t}.`;
  }
  return null;
}

/** Réglages lisibles d'une consigne : « 180 °C », « 800 W ». */
function reglagesDe(foyer: Foyer, consigne: string): string[] {
  const degres = consigne.match(/(\d{2,3})\s?°\s?C?/)?.[1];
  const watts = consigne.match(/(\d{3,4})\s?W\b/)?.[1];
  switch (foyer) {
    case 'feu': return [/feu doux|à feu doux|frémi/i.test(consigne) ? 'Feu doux' : 'Feu moyen'];
    case 'four': return [`${degres ?? '180'} °C`];
    case 'micro-ondes': return [`${watts ?? '800'} W`];
    case 'airfryer': return [`${degres ?? '180'} °C`];
    case 'autocuiseur': return ['Couvercle verrouillé'];
    default: return [];
  }
}

export interface FicheAuto { fiche: FicheGestes; variante: VarianteGestes; methode: Methode }

/** La fiche de gestes d'une recette retenue, avec la cuisson choisie par le planning. */
export function ficheAuto(r: RecetteRetenue, ctx: Contexte): FicheAuto {
  const recette = r.recette;
  const methode = r.variante.methode;
  const foyer = FOYER_DE_LA_METHODE[methode];
  const court = nomDuPlat(recette.nom);
  const ing = (id: string) => ctx.catalogue.ingredients.get(id)!;
  const surgele = (i: Ingredient) => i.rayon === 'surgeles' || (!!i.surgeleHorsSaison && !!i.saisons && !i.saisons.includes(ctx.mois));
  const presents = r.ingredients.filter((x) => x.g > 0 && ctx.catalogue.ingredients.has(x.id)).map((x) => ({ id: x.id, i: ing(x.id), mep: miseEnPlaceDe(ing(x.id), surgele(ing(x.id))) }));

  const viandes = presents.filter((p) => p.mep && estAnimal(p.i));
  const aCouper = presents.filter((p) => p.mep && !estAnimal(p.i));
  const aEplucher = aCouper.filter((p) => /éplucher/i.test(p.mep!.consigne) && !SANS_EPLUCHER.test(p.id)).map((p) => p.id);
  const autres = presents.filter((p) => !p.mep).map((p) => p.id);

  // Durées actives, comme dans la session : base pour 4 portions, croissance sous-linéaire avec le volume.
  const reference = recette.ingredients.reduce((s, l) => s + l.g, 0) || 1;
  const volume = r.ingredients.reduce((s, x) => s + x.g, 0) / (4 * reference);
  const echelle = Math.min(2.5, Math.max(0.6, 1 + 0.5 * (volume - 1)));
  /** Un geste de mains ne dépasse pas une demi-heure : au-delà, la durée de la recette compte autre chose (attentes, cuissons). */
  const preparation = Math.min(30, Math.max(2, Math.round(recette.preparationMin * echelle)));

  const { preparation: avant, cuisson: pendant, finition: apres } = etapesParPhase(recette);
  // Ce qui parle de la viande se fait au geste de la viande, en dernier.
  // Ce qui parle de la viande se fait après elle : on la retire des phrases de découpe des légumes.
  const motsViande = [...new Set(viandes.flatMap((v) => v.i.nom.toLowerCase().split(/[\s'’-]+/).filter((m) => m.length >= 4 && !MOTS_VAGUES.has(m))))];
  const parle = (e: string) => motsViande.some((m) => new RegExp(`(?<!\\p{L})${m}`, 'iu').test(e));
  const deViande = (e: string) => {
    let t = e;
    for (const m of motsViande) {
      t = t.replace(new RegExp(`\\s+et\\s+(?:la |le |les |l['’])?${m}(?!\\p{L})[^,.;]*`, 'giu'), '')
        .replace(new RegExp(`(?:la |le |les |l['’])${m}(?!\\p{L})[^,.;]*?\\s+et\\s+`, 'giu'), '');
    }
    return t;
  };
  const sansViande = (e: string) => !parle(e);
  /** Les phrases de découpe, sans ce qui touche à la viande. */
  const decoupe = (etapes: string[]) => etapes.map(deViande).filter(sansViande);
  /** Ce qui se fait avec la viande une fois coupée (paner, mariner), sauf la découpe elle-même, déjà faite. */
  const avecLaViande = (etapes: string[]) => etapes.map(deViande).filter((e) => parle(e) && !/^(couper|émincer|détailler|parer|retirer|tailler|hacher)\b/i.test(e));
  const consigne = r.variante.consigne?.trim() || pendant.join(' ');
  const signe = signeDeCuisson([...pendant, ...apres, ...avant]);
  const cuitACoeur = signe && /cœur|coeur|opaque|rosé|rose\b/i.test(signe) ? null : viandes.some((v) => !v.i.famille.startsWith('poisson'))
    ? 'La viande est cuite à cœur : plus aucune trace rose.'
    : viandes.length ? 'Le poisson est opaque et s\'effeuille.' : null;

  const cuisson: CuissonFiche | null = foyer ? {
    id: 'cuisson', nom: court, sur: foyer, min: r.variante.cuissonMin + (foyer === 'four' ? PRECHAUFFAGE_MIN : 0),
    patience: PATIENCE[foyer], cuit: true, ...(foyer === 'feu' ? { refroidit: true } : {}),
  } : null;
  const reglages = foyer ? [...reglagesDe(foyer, consigne), '{min} min'] : [];
  const avec = autres.length ? `Avec ${liste(autres)}.` : '';
  const lancement = [
    foyer === 'four' ? `Allumez le four à ${reglages[0]}, enfournez dès qu'il est chaud.` : '',
    consigne,
  ].filter(Boolean).join(' ');

  const gestes: GesteFiche[] = [];
  const viandeIds = viandes.map((v) => `viande-${v.id}`);
  for (const v of viandes) {
    gestes.push({ id: `viande-${v.id}`, genre: 'viande', ingredient: v.id, vers: 'dans une assiette, à côté' });
  }

  // 1. Couper, là où ça cuira. La cuisson part au geste suivant, dès qu'il y a une casserole ou un appareil libre :
  // une découpe ne reste jamais bloquée derrière un four occupé, et la viande attend toujours la fin des légumes.
  if (aCouper.length) {
    const texte = decoupe(avant);
    gestes.push({
      id: 'couper', genre: 'couper', epluche: aEplucher,
      min: { fixe: 1, parKg: Object.fromEntries(aCouper.map((p) => [p.id, 6])) },
      court: `${court} : la découpe`,
      titre: `${liste(aCouper.map((p) => p.id))} à couper`,
      quoi: [texte.length ? texte.join(' ') : 'Lavez, puis coupez en morceaux réguliers.', `Au fur et à mesure, ${DANS[methode]}.`].join(' '),
      bon: 'Des morceaux de la même taille : ils cuiront ensemble.',
      pourquoi: 'On coupe directement là où ça cuira : pas de bol à laver entre les deux.',
    });
  }

  // 2. Préparer sans couteau (pâte, mélange), ou cuire à la poêle, les mains prises.
  const resteAPreparer = !aCouper.length ? decoupe(avant) : [];
  const simple = recette.preparationMin <= 5 && resteAPreparer.length <= 2;
  // Sans cuisson, un fruit seul n'a rien à mélanger : il s'écrase au remplissage.
  const rienAMelanger = methode === 'sans-cuisson' && aCouper.length > 0 && !autres.length;
  if (methode === 'poele' || (methode === 'sans-cuisson' && !rienAMelanger) || (!aCouper.length && resteAPreparer.length > 0 && !viandes.length && !simple)) {
    const poele = methode === 'poele';
    const min = poele ? Math.round(r.variante.cuissonMin * Math.max(1, volume)) + (aCouper.length ? 0 : preparation) : aCouper.length ? Math.max(1, Math.round(preparation / 2)) : preparation;
    gestes.push({
      id: 'preparer', genre: 'facon', apres: [...(aCouper.length ? ['couper'] : []), ...viandeIds], min,
      court: poele ? `${court} à la poêle` : `${court} : le mélange`,
      titre: poele ? `À la poêle : ${minuscule(court)}` : `Préparez : ${minuscule(court)}`,
      quoi: [resteAPreparer.join(' '), avec, poele ? consigne : ''].filter(Boolean).join(' ') || 'Mélangez le tout.',
      bon: poele ? signe ?? 'Doré des deux côtés.' : 'Un mélange homogène, sans grumeaux.',
      pourquoi: poele ? 'La poêle demande vos deux mains : rien d\'autre ne cuit qui puisse brûler pendant ce temps.' : 'Tout est réuni avant d\'allumer quoi que ce soit.',
    });
  }

  // 3. Lancer la cuisson, après la découpe, la viande et le mélange : ce qui cuit seul part dès que tout est prêt.
  const melange = gestes.some((g) => g.id === 'preparer');
  if (cuisson && methode !== 'poele') {
    gestes.push({
      id: 'lancer', genre: 'lancer', min: viandes.length ? 2 : 1,
      apres: [...(aCouper.length ? ['couper'] : []), ...viandeIds, ...(melange ? ['preparer'] : [])],
      court: `Lancer ${minuscule(court)}`,
      titre: `${AU_FOYER[foyer!]} : ${minuscule(court)}`,
      reglages,
      quoi: [viandes.length ? (viandes.every((v) => v.i.famille.startsWith('poisson')) ? 'Le poisson est prêt dans son assiette : ajoutez-le comme le dit la consigne.' : 'La viande est prête dans son assiette : ajoutez-la comme le dit la consigne.') : '',
        ...avecLaViande(avant),
        !aCouper.length && !melange ? resteAPreparer.join(' ') : '', melange ? '' : avec, lancement].filter(Boolean).join(' '),
      bon: foyer === 'vapeur' ? 'Le cuiseur est lancé : il s\'arrêtera seul.' : 'C\'est parti : le minuteur tourne pour vous.',
      pourquoi: 'Ce qui cuit seul part d\'abord : pendant ce temps, vous préparez la suite.',
      bouton: 'C\'est lancé',
      lance: [cuisson],
    });
  }

  // 4. Ça sonne : on arrête la cuisson. Le cuiseur vapeur s'arrête seul, on servira au remplissage.
  if (cuisson && foyer !== 'vapeur') {
    const finir = apres.filter((e) => !APRES_LES_BOITES.test(e));
    const QUOI: Record<Foyer, string> = {
      feu: 'Couvercle posé, laissez la casserole sur la plaque éteinte : on remplira les boîtes plus tard.',
      four: 'Avec des maniques, posez le plat sur une planche.',
      'micro-ondes': 'Soulevez le couvercle loin de vous : la vapeur brûle.',
      airfryer: 'Sortez le panier et posez-le sur une planche.',
      autocuiseur: 'Laissez retomber la pression avant d\'ouvrir.',
      vapeur: '',
    };
    gestes.push({
      id: 'cuit', genre: 'suite', quand: 'cuisson', min: 1, reflexe: foyer === 'feu',
      court: `${court} cuit`,
      titre: `${court} : c'est cuit`,
      urgent: { feu: 'Coupez le feu', four: 'Sortez-le du four', 'micro-ondes': 'Le micro-ondes a fini', airfryer: 'L\'airfryer a fini', autocuiseur: 'L\'autocuiseur a fini', vapeur: '' }[foyer!],
      quoi: [QUOI[foyer!], ...finir].join(' '),
      bon: [signe ?? 'Tendre sous la pointe d\'un couteau.', cuitACoeur].filter(Boolean).join(' '),
      pourquoi: foyer === 'four' ? 'Un plat oublié au four se dessèche : on le sort dès que ça sonne.'
        : foyer === 'feu' ? 'Hors du feu, rien n\'attache ni ne déborde. Il tiédit avant d\'aller dans les boîtes.'
          : 'Ça peut attendre un peu : on s\'en occupe dès que vous avez les mains libres.',
      bouton: foyer === 'feu' ? 'C\'est coupé' : foyer === 'autocuiseur' ? 'C\'est ouvert' : 'C\'est sorti',
    });
  }

  const ustensiles = [...USTENSILES_DE_LA_METHODE[methode], ...(recette.ustensiles ?? []).map((g) => NOM_USTENSILE[g[0]!]).filter(Boolean)];
  const variante: VarianteGestes = { ustensiles, gestes };
  return {
    fiche: { court, pour: `« ${court} »`, plat: recette.nom.split(',')[0]!.trim(), remplir: {}, variantes: [variante] },
    variante,
    methode,
  };
}
