// Des fiches aux gestes : chaque recette décrite dans catalogue/gestes/ devient une liste de gestes avec les
// quantités de la famille. Ce qui est commun à plusieurs plats (éplucher, couper la viande, laver, étiqueter)
// n'apparaît qu'une fois. L'ordre des gestes se décide dans pas.ts.

import type { Contexte } from './eligibilite.ts';
import { ficheAuto } from './fiches-auto.ts';
import { compter, de, enumerer, nomCourt, partEnMots, poids, quantiteEnCuisine, rediger, trousCites, unites } from './mesures.ts';
import { TEXTURES_MIXEES } from './regles.ts';
import type {
  Appareil, Catalogue, Ingredient, Methode, PartEnfant, Rangement, RecetteRetenue, Texture,
} from './types.ts';

// ---------- Fiches (catalogue/gestes/*.yaml) ----------

export const GENRES_GESTE = ['lancer', 'raper', 'couper', 'viande', 'facon', 'suite'] as const;
/** lancer : met quelque chose à cuire. suite : répond à une cuisson finie. facon : les mains dans le plat. */
export type GenreFiche = (typeof GENRES_GESTE)[number];

export type Foyer = 'feu' | 'four' | 'vapeur' | 'micro-ondes' | 'airfryer' | 'autocuiseur';
export const APPAREIL_DU_FOYER: Record<Foyer, Appareil> = {
  feu: 'plaques', four: 'four', vapeur: 'cuiseur-vapeur', 'micro-ondes': 'micro-ondes', airfryer: 'airfryer', autocuiseur: 'autocuiseur',
};
/** Appareils qui cuisent par fournées : deux fois plus à cuire prend presque deux fois plus de temps. */
const PAR_FOURNEES = new Set<Foyer | null>(['micro-ondes', 'airfryer']);

export interface CuissonFiche {
  id: string;
  nom: string;
  /** null : rien ne chauffe, on attend (refroidissement). */
  sur: Foyer | null;
  min: number;
  /** Minutes d'attente sans dommage une fois la cuisson finie. */
  patience?: number;
  /** Ce qu'il suffit de faire tout de suite si les mains sont prises. */
  reflexe?: string;
  /** Prend la suite d'une autre cuisson, au même endroit : son reste s'ajoute. */
  prolonge?: string;
  /** Casserole occupée. Défaut : l'identifiant de la cuisson. */
  pot?: string;
  /** Ne sonne pas : personne n'attend la fin. */
  muette?: boolean;
  /** Le plat est cuit à la fin : il a deux heures pour aller au froid. */
  cuit?: boolean;
  /** Four qui chauffe à vide : à éteindre si l'on s'arrête. */
  vide?: boolean;
  /** Refroidit vite si l'on coupe le feu. */
  refroidit?: boolean;
}

export interface GesteFiche {
  id: string;
  genre: GenreFiche;
  /** Gestes de la même fiche à faire avant. */
  apres?: string[];
  /** Cuisson qui doit être finie. */
  quand?: string;
  /** Geste pour lequel ce lancement doit tomber juste (le four). */
  pour?: string;
  min?: number | { fixe: number; parKg?: Record<string, number>; parPiece?: number };
  /** Ingrédients qui arrivent épluchés : leur épluchage est un geste commun. */
  epluche?: string[];
  court?: string;
  titre?: string;
  quoi?: string;
  bon?: string;
  pourquoi?: string;
  bouton?: string;
  urgent?: string;
  reglages?: string[];
  aide?: string;
  taille?: boolean;
  lance?: CuissonFiche[];
  /** Le geste se fait d'une main, même au milieu d'un autre (couper le feu). */
  reflexe?: boolean;
  /** Casseroles vidées par ce geste. */
  libere?: string[];
  /** Viande : ce qu'on coupe et où on la met. */
  ingredient?: string;
  vers?: string;
}

export interface VarianteGestes { ustensiles: string[]; gestes: GesteFiche[] }

export interface FicheGestes {
  court: string;
  /** « les boulettes », pour « 2 pour les boulettes ». */
  pour: string;
  plat: string;
  /** Ingrédients secondaires sans lesquels les textes tiennent encore. */
  facultatifs?: string[];
  /** Ce qu'on façonne : poids d'une pièce, et nombre par plaque. Au-delà de deux plaques, la fiche ne s'applique plus. */
  pieces?: { un: string; des: string; g: number; parPlaque: number; poids: Record<string, number> };
  eau?: { de: string; fois: number };
  remplir: {
    titre?: string; sous?: string; contenant?: { un: string; des: string }; textures?: Partial<Record<Texture, string>>;
  };
  /** Par ordre de préférence : la première que la cuisine permet. */
  variantes: VarianteGestes[];
}

// ---------- Plan d'une session ----------

export type GenreGeste = GenreFiche | 'eplucher' | 'laver' | 'etiquettes' | 'remplir' | 'mixer' | 'fin';

export interface PartARemplir {
  enfant: number;
  prenom?: string;
  boites: number;
  g: number;
  texture: Texture;
  texte: string;
  recetteId: string;
  /** Nom court du plat, pour l'étiquette et le mixage. */
  plat: string;
}

export interface Cuisson extends Omit<CuissonFiche, 'pot' | 'patience'> {
  recetteId: string;
  patience: number;
  pot: string | null;
}

export interface Geste {
  cle: string;
  genre: GenreGeste;
  /** Recettes servies. Plusieurs pour un geste commun. */
  plats: string[];
  min: number;
  apres: string[];
  quand: string[];
  pour?: string;
  reflexe: boolean;
  lance: Cuisson[];
  libere: string[];
  court: string;
  titre: string;
  reglages: string[];
  quoi: string;
  bon: string;
  pourquoi: string;
  bouton: string;
  urgent: string;
  /** « À faire avec {enfant} » : le site met le prénom de l'aîné, s'il ne dort pas. */
  aide: string;
  taille: boolean;
  /** Remplissage et mixage : une ligne par enfant, de la part en morceaux à la part lisse. */
  parts: PartARemplir[];
  /** Nombre à dessiner : carottes, boulettes. */
  nombre?: number;
}

export interface ASortir {
  legumes: string[];
  placard: string[];
  ustensiles: string[];
  /** Ce qui reste au froid jusqu'au dernier moment. */
  auFroid: { nom: string; ou: 'frigo' | 'congelateur' }[];
}

export interface PlanPas {
  gestes: Geste[];
  /** Méthode de cuisson retenue pour chaque recette. */
  methodes: Record<string, Methode>;
  boites: number;
  frigo: number;
  congelateur: number;
  sortir: ASortir;
  /** Recettes sans fiche écrite : leurs gestes sont rédigés par le moteur (fiches-auto.ts). */
  auto: string[];
}

const ORDRE_TEXTURE: Texture[] = ['morceaux', 'morceaux-fondants', 'ecrase', 'mixe-epais', 'lisse'];
const TEXTE_TEXTURE: Record<Texture, string> = {
  morceaux: 'en morceaux', 'morceaux-fondants': 'en petits morceaux', ecrase: 'écrasé à la fourchette',
  'mixe-epais': 'mixé épais', lisse: 'mixé lisse',
};
const CHIFFRES = ['', 'Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six'];

function methodeDe(v: VarianteGestes): Methode {
  const foyers = new Set(v.gestes.flatMap((g) => (g.lance ?? []).map((c) => c.sur)));
  return foyers.has('vapeur') ? 'vapeur' : foyers.has('micro-ondes') ? 'micro-ondes' : foyers.has('four') ? 'four' : 'casserole';
}

const foyersDe = (v: VarianteGestes) =>
  [...new Set(v.gestes.flatMap((g) => (g.lance ?? []).flatMap((c) => (c.sur ? [c.sur] : []))))];

/** Variante réalisable dans cette cuisine, ou null. */
export const varianteFaisable = (fiche: FicheGestes, equipement: ReadonlySet<string>) =>
  fiche.variantes.find((v) => foyersDe(v).every((f) => equipement.has(APPAREIL_DU_FOYER[f]))) ?? null;

/** La fiche tient-elle avec les ingrédients retirés ou remplacés pour cette famille ? */
const substitutionsTenables = (fiche: FicheGestes, r: RecetteRetenue) =>
  r.substitutions.every((s) => s.vers === null && fiche.facultatifs?.includes(s.de));

/** Nombre de pièces à façonner, arrondi à des rangées de six. */
function nombreDePieces(fiche: FicheGestes, g: (id: string) => number): number {
  const p = fiche.pieces;
  if (!p) return 0;
  const n = Object.entries(p.poids).reduce((s, [i, k]) => s + k * g(i), 0) / p.g;
  return n >= 10 ? Math.round(n / 6) * 6 : Math.max(1, Math.round(n));
}

/**
 * Les gestes de la session, sans ordre. Chaque plat suit sa fiche écrite quand elle tient (cuisine, ingrédients
 * remplacés, nombre de plaques) ; sinon le moteur rédige la sienne à partir de la recette (fiches-auto.ts).
 */
export function gestesDeLaSession(recettes: RecetteRetenue[], rangement: Rangement[], ctx: Contexte): PlanPas | null {
  if (!recettes.length) return null;
  const presents = recettes.map((r) => {
    const fiche = ctx.catalogue.fiches.get(r.recette.id);
    const variante = fiche && varianteFaisable(fiche, ctx.equipement);
    const pieces = fiche ? nombreDePieces(fiche, (i) => r.ingredients.find((x) => x.id === i)?.g ?? 0) : 0;
    const tient = fiche && variante && substitutionsTenables(fiche, r) && pieces <= 2 * (fiche.pieces?.parPlaque ?? 0);
    if (tient) return { r, fiche, variante, pieces, id: r.recette.id, methode: methodeDe(variante), auto: false };
    const a = ficheAuto(r, ctx);
    return { r, fiche: a.fiche, variante: a.variante, pieces: 0, id: r.recette.id, methode: a.methode, auto: true };
  });
  const ing = (id: string) => ctx.catalogue.ingredients.get(id)!;
  const gDe = (r: RecetteRetenue, id: string) => r.ingredients.find((i) => i.id === id)?.g ?? 0;

  const gestes: Geste[] = [];
  const geste = (g: Partial<Geste> & Pick<Geste, 'cle' | 'genre' | 'plats' | 'min' | 'titre'>): Geste => ({
    apres: [], quand: [], reflexe: false, lance: [], libere: [], court: g.titre, reglages: [], quoi: '', bon: '', pourquoi: '',
    bouton: 'C\'est fait', urgent: '', aide: '', taille: false, parts: [], ...g,
  });

  // ---------- Gestes communs ----------
  const epluches = new Map<string, { id: string; pour: string; n: number; g: number }[]>();
  const viandes = new Map<string, { id: string; vers: string; g: number }[]>();
  for (const { r, fiche, variante, id } of presents) {
    for (const g of variante.gestes) {
      for (const i of g.epluche ?? []) {
        const q = gDe(r, i);
        if (q > 0) epluches.set(i, [...(epluches.get(i) ?? []), { id, pour: fiche.pour, n: unites(ing(i), q) ?? 0, g: q }]);
      }
      if (g.genre === 'viande') viandes.set(g.ingredient!, [...(viandes.get(g.ingredient!) ?? []), { id, vers: g.vers!, g: gDe(r, g.ingredient!) }]);
    }
  }
  for (const [i, parts] of epluches) {
    const n = parts.reduce((s, p) => s + p.n, 0);
    const m = ing(i).mesure;
    const total = parts.reduce((s, p) => s + p.g, 0);
    const kg = total / (ing(i).rendement ?? 1) / 1000;
    const nom = nomCourt(ing(i).nom).toLowerCase();
    // Sans mesure de cuisine, on parle en grammes : « Épluchez 750 g de courgette ».
    const titre = m ? (n > 1 ? `Épluchez les ${n} ${m.des}` : `Épluchez la ${m.un}`) : `Épluchez ${quantiteEnCuisine(ing(i), total)}`;
    gestes.push(geste({
      cle: `eplucher/${i}`, genre: 'eplucher', plats: parts.map((p) => p.id), min: Math.max(1, Math.round(1 + 4.6 * kg)), titre,
      court: m ? `Éplucher ${compter(n, m.un, m.des)}` : `Éplucher : ${nom}`, ...(m ? { nombre: n } : {}),
      quoi: parts.length > 1
        ? `D'un seul coup : ${enumerer(parts.map((p) => `${m ? p.n : poids(p.g)} pour ${p.pour}`))}.`
        : 'D\'un seul coup, avant de sortir le couteau.',
      bon: m ? `C'est la seule fois aujourd'hui que vous épluchez des ${m.des}.` : `C'est la seule fois aujourd'hui : ${nom}, c'est fait.`,
      pourquoi: parts.length > 1
        ? `Un seul épluchage pour ${CHIFFRES[parts.length]?.toLowerCase() ?? parts.length} plats. C'est l'un des gestes les plus longs : autant le faire une fois.`
        : 'Un geste long se fait d\'une traite : on ne ressort pas l\'économe.',
      aide: '{enfant} les rince',
    }));
  }
  for (const [i, parts] of viandes) {
    const total = parts.reduce((s, p) => s + p.g, 0);
    const nom = quantiteEnCuisine(ing(i), total);
    const repartir = parts.map((p, k) => {
      const part = k === parts.length - 1 ? 'le reste' : partEnMots(p.g / total) ?? poids(p.g);
      return `${part} ${p.vers}`;
    }).join(', ');
    const poisson = ing(i).famille.startsWith('poisson');
    gestes.push(geste({
      cle: `viande/${i}`, genre: 'viande', plats: parts.map((p) => p.id), min: Math.max(2, Math.round(2 + (6 * total) / 1000)),
      titre: poisson ? `${nom} en morceaux` : `${nom} en petits dés`, court: `${nomCourt(ing(i).nom)} en ${poisson ? 'morceaux' : 'dés'}`,
      quoi: parts.length > 1
        ? `Sortez ${poisson ? 'le poisson' : 'la viande'} du frigo. ${repartir.charAt(0).toUpperCase()}${repartir.slice(1)}.`
        : poisson
          ? `Sortez le poisson du frigo. Retirez la peau et les arêtes du bout des doigts, coupez-le, puis mettez-le ${parts[0]!.vers}.`
          : `Sortez la viande du frigo, coupez-la, puis mettez-la ${parts[0]!.vers}.`,
      bon: parts.length > 1 ? `${CHIFFRES[parts.length] ?? parts.length} plats servis en une seule découpe.` : 'Petits comme un ongle : ils cuiront vite.',
      pourquoi: 'La viande crue passe toujours en dernier, après tous les légumes, et une seule fois.',
    }));
  }
  if (viandes.size) {
    const poissons = [...viandes.keys()].every((i) => ing(i).famille.startsWith('poisson'));
    gestes.push(geste({
      cle: 'laver', genre: 'laver', plats: [], min: 1, apres: [...viandes.keys()].map((i) => `viande/${i}`),
      titre: `Lavez ce que ${poissons ? 'le poisson' : 'la viande'} a touché`, court: 'Laver', bouton: 'C\'est lavé',
      quoi: 'La planche, le couteau et vos mains. Eau chaude et savon.',
      bon: 'Rangez le couteau : on ne coupe plus rien de cru.',
      pourquoi: 'Après la viande crue, on lave tout de suite. Le plus long est fait.',
    }));
  }

  // ---------- Gestes propres à chaque plat ----------
  const methodes: PlanPas['methodes'] = {};
  const enPlus: { g: Geste; parts: PartARemplir[]; quand: string[]; apres: string[]; pour: string }[] = [];
  for (const { r, fiche, variante, pieces, id, methode } of presents) {
    methodes[id] = methode;
    const cle = (x: string) => `${id}/${x}`;
    const reference = r.recette.ingredients.reduce((s, l) => s + l.g, 0);
    const volume = r.ingredients.reduce((s, i) => s + i.g, 0) / (4 * reference);
    const viandesDuPlat = new Map(variante.gestes.filter((g) => g.genre === 'viande').map((g) => [g.id, g.ingredient!]));
    const lien = (x: string) => (viandesDuPlat.has(x) ? `viande/${viandesDuPlat.get(x)}` : cle(x));

    const p = fiche.pieces;
    const deuxPlaques = !!p && pieces > p.parPlaque;
    const huilee = gDe(r, 'huile-olive') > 0;

    for (const g of variante.gestes) {
      if (g.genre === 'viande') continue;
      // Au micro-ondes, deux fois plus à cuire prend presque deux fois plus de temps.
      const lance = (g.lance ?? []).map((c): Cuisson => ({
        // Un feu se coupe toujours d'une main, même si la suite n'est pas prête.
        ...(c.sur === 'feu' ? { reflexe: `Coupez le feu : ${c.nom.toLowerCase()}.` } : {}), ...c, id: cle(c.id), recetteId: id, patience: c.patience ?? Infinity,
        min: PAR_FOURNEES.has(c.sur) && volume > 1 ? Math.round(c.min * volume) : c.min,
        ...(c.prolonge ? { prolonge: cle(c.prolonge) } : {}), pot: c.sur === 'feu' ? cle(c.pot ?? c.id) : null,
      }));
      const trous = (x: string): string | null => {
        switch (x) {
          case 'min': return String(lance[0]?.min ?? '');
          case 'eau': return `${compter(unites(ing(fiche.eau!.de), gDe(r, fiche.eau!.de))! * fiche.eau!.fois, 'verre', 'verres')} d'eau`;
          case 'pieces': return compter(pieces, p!.un, p!.des);
          case 'plaque': return deuxPlaques ? `deux plaques${huilee ? ' huilées' : ''}` : `la plaque${huilee ? ' huilée' : ''}`;
          case 'alignees': return deuxPlaques ? 'Les deux plaques au four, en chaleur tournante.' : pieces % 6 === 0 && pieces > 6
            ? `${pieces / 6} rangées de 6, sans qu'elles se touchent.` : 'Espacées d\'un doigt, sans qu\'elles se touchent.';
          default: return gDe(r, x) > 0 ? quantiteEnCuisine(ing(x), gDe(r, x)) : null;
        }
      };
      const dire = (t?: string) => (t ? rediger(t, trous) : '');
      const d = g.min ?? 1;
      const min = typeof d === 'number' ? d : Math.max(1, Math.round(d.fixe + (d.parPiece ?? 0) * pieces
        + Object.entries(d.parKg ?? {}).reduce((s, [i, k]) => s + (k * gDe(r, i)) / (ing(i).rendement ?? 1) / 1000, 0)));
      const apres = [...(g.apres ?? []).map(lien), ...(g.epluche ?? []).filter((i) => gDe(r, i) > 0).map((i) => `eplucher/${i}`)];
      const enDeux = deuxPlaques && typeof d !== 'number' && !!d.parPiece;
      // Deux plaques à remplir : deux gestes, pour pouvoir se laver les mains entre les deux si quelque chose sonne.
      if (enDeux) {
        const moitie = Math.ceil(pieces / 12) * 6;
        gestes.push(geste({
          cle: cle(`${g.id}-1`), genre: g.genre, plats: [id], min: Math.ceil(min / 2), apres: [...apres], nombre: moitie,
          titre: `Roulez ${compter(moitie, p!.un, p!.des)}`, court: `Rouler ${compter(moitie, p!.un, p!.des)}`,
          quoi: `C'est la première plaque. Elles sont grosses comme une noix. Il en restera ${pieces - moitie}.`,
          bon: `${moitie / 6} rangées de 6, sans qu'elles se touchent.`, pourquoi: dire(g.pourquoi), aide: g.aide ?? '',
        }));
        apres.push(cle(`${g.id}-1`));
      }
      gestes.push(geste({
        cle: cle(g.id), genre: g.genre, plats: [id], min: enDeux ? Math.floor(min / 2) : min,
        apres,
        quand: g.quand ? [cle(g.quand)] : [], ...(g.pour ? { pour: cle(g.pour) } : {}),
        reflexe: !!g.reflexe, lance, libere: (g.libere ?? []).map(cle), taille: !!g.taille,
        court: enDeux ? `Rouler ${compter(Math.floor(pieces / 12) * 6, p!.un, p!.des)}` : dire(g.court),
        titre: enDeux ? `Les ${Math.floor(pieces / 12) * 6} dernières ${p!.des}` : dire(g.titre), reglages: (g.reglages ?? []).map(dire), quoi: dire(g.quoi), bon: dire(g.bon),
        pourquoi: dire(g.pourquoi), bouton: g.bouton ?? 'C\'est fait', urgent: g.urgent ?? '', aide: g.aide ?? '',
        ...(g.genre === 'facon' && p ? { nombre: enDeux ? Math.floor(pieces / 12) * 6 : pieces } : {}),
      }));
    }

    // ---------- Remplir ----------
    const { un, des } = fiche.remplir.contenant ?? { un: 'boîte', des: 'boîtes' };
    const pesee = r.parts.reduce((s, x) => s + x.portionG * x.repas, 0);
    const partDe = (x: PartEnfant): PartARemplir => {
      const texture = fiche.remplir.textures?.[x.texture] ?? TEXTE_TEXTURE[x.texture];
      const nb = p ? Math.max(1, Math.round((pieces * x.portionG) / pesee)) : 0;
      return {
        enfant: x.enfant, ...(x.prenom ? { prenom: x.prenom } : {}), boites: x.repas, g: Math.round(x.portionG / 5) * 5,
        texture: x.texture, texte: nb ? `${compter(nb, p!.un, p!.des)}, ${texture}` : texture, recetteId: id, plat: fiche.plat,
      };
    };
    const parts = [...r.parts].sort((a, b) => ORDRE_TEXTURE.indexOf(a.texture) - ORDRE_TEXTURE.indexOf(b.texture) || b.portionG - a.portionG).map(partDe);
    const mixees = parts.filter((x) => TEXTURES_MIXEES.has(x.texture));
    const autres = parts.filter((x) => !TEXTURES_MIXEES.has(x.texture));
    const siennes = gestes.filter((g) => g.plats.length === 1 && g.plats[0] === id).map((g) => g.cle);
    const cuites = gestes.flatMap((g) => g.lance).filter((c) => c.recetteId === id && c.cuit).map((c) => c.id);
    const n = autres.reduce((s, x) => s + x.boites, 0);
    const nom = (x: PartARemplir) => x.prenom ?? `l'enfant ${x.enfant + 1}`;
    const textures = new Set(autres.map((x) => x.texture));
    const g = geste({
      cle: cle('remplir'), genre: 'remplir', plats: [id], min: Math.max(1, Math.round(0.8 + 0.7 * n)), apres: siennes, quand: cuites,
      titre: fiche.remplir.titre ?? fiche.plat, court: `${compter(n, un, des)} : ${fiche.court}`, bouton: 'C\'est rempli', parts: autres,
      quoi: [
        fiche.remplir.sous ?? (textures.size > 1 ? 'Du plus grand au plus petit : on écrase en dernier.'
          : autres.length > 1 ? 'Du plus grand au plus petit.' : autres[0] ? `Tout pour ${nom(autres[0])}.` : ''),
        mixees.length ? `Gardez la part de ${enumerer(mixees.map(nom))} dans un bol : on la mixera à la fin.` : '',
      ].filter(Boolean).join(' '),
      libere: gestes.filter((x) => x.plats[0] === id).flatMap((x) => x.lance.flatMap((c) => c.pot ?? [])),
    });
    if (autres.length) gestes.push(g);
    // Tout est à mixer : rien à remplir avant la fin. La casserole se vide quand même tout de suite dans un bol,
    // pour libérer le feu et faire tiédir plus vite.
    const pots = [...new Set(gestes.filter((x) => x.plats[0] === id).flatMap((x) => x.lance.flatMap((c) => c.pot ?? [])))];
    const bol = !autres.length && pots.length > 0 ? geste({
      cle: cle('bol'), genre: 'remplir', plats: [id], min: 1, apres: siennes, quand: cuites,
      titre: `Versez ${fiche.pour === `« ${fiche.court} »` ? fiche.court.toLowerCase() : fiche.pour} dans un bol`, court: `${fiche.court} dans un bol`,
      quoi: 'On la mixera à la toute fin. La casserole est libre.', bon: 'Le bol tiédit plus vite que la casserole.', bouton: 'C\'est versé',
      libere: pots,
    }) : null;
    if (bol) gestes.push(bol);
    if (mixees.length) enPlus.push({ g, parts: mixees, quand: cuites, apres: autres.length ? [g.cle] : bol ? [bol.cle] : siennes, pour: fiche.pour });
  }

  // ---------- Le bruit, à la toute fin ----------
  if (enPlus.length) {
    const ordre = [...enPlus].sort((a, b) => Number(sucre(a.g)) - Number(sucre(b.g)));
    const parts = ordre.flatMap((x) => x.parts);
    const prenoms = [...new Set(parts.map((x) => x.prenom ?? `l'enfant ${x.enfant + 1}`))];
    gestes.push(geste({
      cle: 'mixer', genre: 'mixer', plats: ordre.map((x) => x.g.plats[0]!), min: Math.round(2 + 0.7 * parts.reduce((s, x) => s + x.boites, 0)),
      apres: gestes.map((g) => g.cle), quand: ordre.flatMap((x) => x.quand), parts,
      titre: `Mixez pour ${enumerer(prenoms)}`, court: `Mixer pour ${enumerer(prenoms)}`, bouton: 'C\'est mixé',
      quoi: ordre.some((x) => sucre(x.g)) && ordre.length > 1
        ? 'Le salé d\'abord, la compote ensuite. Un peu d\'eau si c\'est trop épais.' : 'Un peu d\'eau si c\'est trop épais.',
    }));
  }
  function sucre(g: Geste): boolean {
    return recettes.find((r) => r.recette.id === g.plats[0])?.type !== 'dejeuner';
  }

  // ---------- Étiqueter, ranger ----------
  const somme = (c: 'frigo' | 'congelateur') => rangement.reduce((s, x) => s + x[c], 0);
  const [frigo, congelateur] = [somme('frigo'), somme('congelateur')];
  const boites = frigo + congelateur;
  gestes.push(geste({
    cle: 'etiquettes', genre: 'etiquettes', plats: [], min: Math.max(2, Math.round(0.2 * boites)),
    titre: boites > 1 ? `Collez les ${boites} étiquettes` : 'Collez l\'étiquette', court: `Coller ${compter(boites, 'étiquette', 'étiquettes')}`,
    quoi: 'Sur les boîtes encore vides. Pas imprimées ? Un bout de ruban adhésif, le prénom et le plat.',
    bon: 'Il n\'y aura plus qu\'à remplir.',
    pourquoi: 'Une boîte vide est froide et sèche : l\'étiquette tient. Et une fois les plats cuits, vous saurez quelle boîte est à qui.',
    aide: '{enfant} les colle', bouton: 'C\'est collé',
  }));
  gestes.push(geste({
    cle: 'fin', genre: 'fin', plats: [], min: 2, apres: gestes.map((g) => g.cle), titre: compter(boites, 'boîte', 'boîtes'), court: 'Fermer et ranger',
    quoi: 'Posez les couvercles et laissez tiédir un peu.', bouton: 'C\'est rangé',
  }));

  return { gestes, methodes, boites, frigo, congelateur, sortir: aSortir(presents, gestes, boites, ctx), auto: presents.filter((p) => p.auto).map((p) => p.id) };
}

function aSortir(
  plats: { r: RecetteRetenue; variante: VarianteGestes; id: string }[], gestes: Geste[], boites: number, ctx: Contexte,
): ASortir {
  const ings = new Map<string, { i: Ingredient; n: number; g: number }>();
  for (const { r } of plats) {
    for (const { id, g } of r.ingredients) {
      if (g <= 0) continue;
      const i = ctx.catalogue.ingredients.get(id)!;
      const x = ings.get(id) ?? { i, n: 0, g: 0 };
      ings.set(id, { i, n: x.n + (unites(i, g) ?? 0), g: x.g + g });
    }
  }
  const liste = [...ings.values()];
  const a = (genre: Geste['genre']) => gestes.some((g) => g.genre === genre);
  return {
    legumes: liste.filter(({ i }) => i.rayon === 'fruits-legumes').map(({ i, n, g }) => quantiteEnCuisine(i, g, n || null)),
    placard: liste.filter(({ i }) => i.rayon === 'epicerie').map(({ i }) => nomCourt(i.nom)),
    ustensiles: [...new Set([
      ...plats.flatMap((p) => p.variante.ustensiles),
      ...(a('couper') || a('viande') ? ['Planche, couteau'] : []), ...(a('eplucher') ? ['Économe'] : []),
      ...(a('mixer') ? ['Mixeur'] : []), compter(boites, 'boîte', 'boîtes'),
    ])],
    auFroid: liste.filter(({ i }) => ['boucherie-poisson', 'cremerie', 'surgeles'].includes(i.rayon)).map(({ i }) => ({
      nom: nomCourt(i.nom).toLowerCase(), ou: i.rayon === 'surgeles' ? 'congelateur' as const : 'frigo' as const,
    })),
  };
}

// ---------- Validation des fiches ----------

const TROUS_CALCULES = new Set(['min', 'eau', 'pieces', 'plaque', 'alignees']);

export function validerFiches(catalogue: Catalogue): string[] {
  const erreurs: string[] = [];
  for (const [id, fiche] of catalogue.fiches) {
    const recette = catalogue.recettes.find((r) => r.id === id);
    if (!recette) { erreurs.push(`fiche de gestes « ${id} » : recette inconnue`); continue; }
    const siens = new Set(recette.ingredients.map((l) => l.id));
    const facultatifs = new Set(fiche.facultatifs ?? []);
    if (!fiche.court || !fiche.pour || !fiche.plat || !fiche.remplir) erreurs.push(`fiche « ${id} » : court, pour, plat et remplir sont obligatoires`);
    for (const f of facultatifs) {
      if (!recette.ingredients.find((l) => l.id === f)?.secondaire) erreurs.push(`fiche « ${id} » : « ${f} » est facultatif mais pas secondaire dans la recette`);
    }
    fiche.variantes.forEach((v, k) => {
      const ou = `fiche « ${id} », variante ${k + 1}`;
      const ids = new Set(v.gestes.map((g) => g.id));
      const cuissons = new Map(v.gestes.flatMap((g) => g.lance ?? []).map((c) => [c.id, c]));
      const cites = new Set<string>();
      if (ids.size !== v.gestes.length) erreurs.push(`${ou} : deux gestes ont le même identifiant`);
      if (!recette.cuissons.some((c) => c.methode === methodeDe(v))) erreurs.push(`${ou} : la recette ne propose pas la cuisson « ${methodeDe(v)} »`);
      for (const g of v.gestes) {
        const la = `${ou}, geste « ${g.id} »`;
        if (!GENRES_GESTE.includes(g.genre)) erreurs.push(`${la} : genre inconnu « ${g.genre} »`);
        for (const x of [...(g.apres ?? []), ...(g.pour ? [g.pour] : [])]) if (!ids.has(x)) erreurs.push(`${la} : geste inconnu « ${x} »`);
        if (g.quand && !cuissons.has(g.quand)) erreurs.push(`${la} : cuisson inconnue « ${g.quand} »`);
        if (g.genre === 'suite' && !g.quand) erreurs.push(`${la} : une suite attend une cuisson (quand)`);
        for (const c of g.lance ?? []) {
          if (c.prolonge && !cuissons.has(c.prolonge)) erreurs.push(`${la} : cuisson prolongée inconnue « ${c.prolonge} »`);
          if (!c.muette && c.patience === undefined) erreurs.push(`${la} : patience manquante pour « ${c.id} »`);
          const suivie = c.sur === 'vapeur' || v.gestes.some((x) => x.quand === c.id);
          if (!c.muette && !suivie) erreurs.push(`${la} : personne ne s'occupe de « ${c.id} » quand elle est finie`);
        }
        if (g.genre === 'viande') {
          if (!g.ingredient || !siens.has(g.ingredient) || !g.vers) erreurs.push(`${la} : ingredient et vers sont obligatoires`);
          else cites.add(g.ingredient);
          continue;
        }
        if (!g.court || !g.titre || !g.quoi || !g.bon || !g.pourquoi) erreurs.push(`${la} : court, titre, quoi, bon et pourquoi sont obligatoires`);
        // On coupe là où ça cuira : le geste dit dans quoi.
        if (g.genre === 'couper' && !/\bdans\b/i.test(g.quoi ?? '')) erreurs.push(`${la} : dire dans quoi tombent les morceaux`);
        for (const t of [g.court, g.titre, g.quoi, g.bon, g.pourquoi, ...(g.reglages ?? [])]) {
          for (const x of trousCites(t ?? '')) {
            if (TROUS_CALCULES.has(x)) continue;
            if (!siens.has(x)) erreurs.push(`${la} : « ${x} » n'est pas un ingrédient de la recette`);
            cites.add(x);
          }
          for (const x of trousCites((t ?? '').replace(/\[[^\]]*\]/g, '').replace(/\{liste [^}]+\}/g, ''))) {
            if (facultatifs.has(x)) erreurs.push(`${la} : « ${x} » est facultatif, mettre ce passage entre crochets`);
          }
        }
        for (const x of g.epluche ?? []) {
          if (!siens.has(x)) erreurs.push(`${la} : « ${x} » n'est pas un ingrédient de la recette`);
          if (!catalogue.ingredients.get(x)?.mesure) erreurs.push(`${la} : « ${x} » n'a pas de mesure dans ingredients.yaml`);
        }
      }
      for (const x of siens) if (!cites.has(x)) erreurs.push(`${ou} : « ${x} » n'est cité dans aucun geste`);
    });
  }
  return erreurs;
}

export { de, enumerer };
