// Choix des recettes : couvrir chaque enfant, partager les recettes entre enfants,
// recouper les ingrédients et varier les protéines et légumes.

import { COMPOSANTES_DEJEUNER, conservationPour, POISSON_MAX_PAR_SEMAINE } from './regles.ts';
import {
  type Contexte, type ProfilEnfant, composantesDe, genreDe, horsSaison, raisonInadaptee, resoudreIngredients, servitPour,
} from './eligibilite.ts';
import type { Genre, PlaceMenu, Recette, TypeRepas } from './types.ts';

export interface Affectation {
  recette: Recette;
  type: TypeRepas;
  /** Positions (dans le tableau de profils) des enfants servis par cette recette. */
  enfants: number[];
}

export type Aleatoire = () => number;

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export function aleatoire(graine: number): Aleatoire {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pour chaque recette utilisable pour ce type, les positions des enfants à qui elle convient. */
export function candidats(
  type: TypeRepas, profils: ProfilEnfant[], ctx: Contexte, exclues: ReadonlySet<Recette> = new Set(),
): Map<Recette, number[]> {
  const resultat = new Map<Recette, number[]>();
  for (const recette of ctx.catalogue.recettes) {
    if (!servitPour(recette, type) || exclues.has(recette) || ctx.recettesExclues?.has(recette.id)) continue;
    const enfants = profils.flatMap((p, i) => (raisonInadaptee(recette, p, ctx) === null ? [i] : []));
    if (enfants.length) resultat.set(recette, enfants);
  }
  return resultat;
}

function familleDominante(recette: Recette, ctx: Contexte, categorie: string): string | undefined {
  for (const l of recette.ingredients) {
    const ing = ctx.catalogue.ingredients.get(l.id);
    if (ing?.categorie === categorie && !l.secondaire) return ing.famille;
  }
  return undefined;
}

/**
 * Ce qui lasse quand il revient : la famille du légume dominant d'un déjeuner,
 * le fruit dominant d'un dessert ou d'un goûter (quatre desserts à la pomme, même sous quatre formes).
 */
function vegetalDominant(recette: Recette, ctx: Contexte, type: TypeRepas): string | undefined {
  if (type === 'dejeuner') return familleDominante(recette, ctx, 'legume') ?? familleDominante(recette, ctx, 'fruit');
  const fruit = recette.ingredients.find((l) => !l.secondaire && ctx.catalogue.ingredients.get(l.id)?.categorie === 'fruit');
  return fruit?.id ?? familleDominante(recette, ctx, 'legume');
}

const contientPoisson = (recette: Recette, ctx: Contexte) =>
  recette.ingredients.some((l) => ctx.catalogue.ingredients.get(l.id)?.famille.startsWith('poisson'));

/**
 * Forme d'un dessert ou d'un goûter : avec une céréale (gâteau, crumble, porridge, riz au lait),
 * avec un laitage (yaourt, fromage blanc, crème) ou fruits seuls (compote, purée, fruits rôtis).
 */
export function formeDe(recette: Recette, ctx: Contexte): 'cereale' | 'laitage' | 'fruits' {
  const categories = new Set(
    recette.ingredients.filter((l) => !l.secondaire).map((l) => ctx.catalogue.ingredients.get(l.id)?.categorie),
  );
  return categories.has('feculent') ? 'cereale' : categories.has('laitage') ? 'laitage' : 'fruits';
}

/**
 * Deux desserts de même forme faits des mêmes fruits et légumes sont presque le même plat
 * (« compote pomme-pruneau » et sa version « à la cannelle ») : épices et sucrants n'y changent rien.
 */
export function empreinte(recette: Recette, ctx: Contexte): string {
  const vegetaux = recette.ingredients.filter((l) => {
    const categorie = ctx.catalogue.ingredients.get(l.id)?.categorie;
    return categorie === 'fruit' || categorie === 'legume';
  });
  return `${formeDe(recette, ctx)}:${[...new Set(vegetaux.map((l) => l.id))].sort().join('+')}`;
}

export const POIDS = {
  partage: 10,
  recoupement: 5,
  nouvelIngredient: -2,
  proteineRepetee: -3,
  legumeRepete: -2,
  /** Même fruit principal dans un autre dessert : une fois passe, trois fois lasse. */
  fruitRepete: -4,
  evitement: -8,
  feculentRecommande: 2,
  surgeleHorsSaison: -2,
  /** Un dessert se fait avec les fruits du moment : l'abricot surgelé en décembre reste l'exception. */
  dessertHorsSaison: -6,
  /** Recette non congelable qui serait mangée au-delà de sa durée au frigo. */
  perime: -40,
  /** Poisson au-delà de deux repas par semaine. */
  poissonEnTrop: -60,
  typeSecondaire: -4,
  /** Dessert ou goûter de la même forme qu'un autre (trois compotes sur quatre desserts). */
  formeRepetee: -4,
  /** Dessert ou goûter presque identique à un autre du menu. */
  quasiDoublon: -40,
  hasard: 2,
};

/**
 * Sélection gloutonne des recettes d'un type. Chaque enfant doit recevoir `parEnfant` recettes
 * différentes (ou moins si le catalogue n'en propose pas assez).
 * Avec un `menu`, les plats déjà choisis restent en place et seules les places à pourvoir sont remplies.
 */
export function selectionnerType(
  type: TypeRepas,
  parEnfant: number,
  nbRepas: number,
  profils: ProfilEnfant[],
  ctx: Contexte,
  dejaRetenues: Affectation[],
  hasard: Aleatoire,
  menu?: PlaceMenu[],
): { affectations: Affectation[]; manques: { enfant: number; obtenu: number }[]; genresIntrouvables: Genre[] } {
  // Une recette déjà retenue pour un autre type de repas n'est pas proposée une seconde fois,
  // ni une recette que le menu prévoit plus loin.
  const prevues = new Set(menu?.map((p) => p.id));
  const possibles = candidats(type, profils, ctx, new Set(dejaRetenues.map((a) => a.recette)));
  const obtenu = profils.map(() => 0);
  const affectations: Affectation[] = [];

  const ingredientsRetenus = new Set<string>();
  const proteines = new Map<string, number>();
  const legumes = new Map<string, number>();
  const formes = new Map<string, number>();
  const empreintes = new Set<string>();
  const poissons = profils.map(() => 0);
  // Les recettes non congelables sont mangées en premier (jours 1, 2…) : on n'en retient
  // pas plus que leur durée au frigo ne le permet, et aucune si les repas se répètent.
  let nonCongelables = 0;
  const retenir = (a: Affectation) => {
    for (const l of a.recette.ingredients) {
      if (!ctx.catalogue.ingredients.get(l.id)?.placard) ingredientsRetenus.add(l.id);
    }
    if (a.type === type) {
      const p = familleDominante(a.recette, ctx, 'proteine');
      const g = vegetalDominant(a.recette, ctx, type);
      if (p) proteines.set(p, (proteines.get(p) ?? 0) + 1);
      if (g) legumes.set(g, (legumes.get(g) ?? 0) + 1);
      if (type !== 'dejeuner') {
        const f = formeDe(a.recette, ctx);
        formes.set(f, (formes.get(f) ?? 0) + 1);
      }
    }
    // Un goûter presque identique à un dessert du menu lasse autant qu'un second dessert.
    if (a.type !== 'dejeuner') empreintes.add(empreinte(a.recette, ctx));
  };
  dejaRetenues.forEach(retenir);

  const restantes = new Set([...possibles.keys()].filter((r) => !prevues.has(r.id)));
  const ajouter = (recette: Recette, enfants: number[]): Affectation => {
    restantes.delete(recette);
    if (recette.conservation.congelMois === 0) nonCongelables++;
    const affectation: Affectation = { recette, type, enfants };
    for (const i of enfants) {
      obtenu[i]! += 1;
      if (contientPoisson(recette, ctx)) poissons[i]! += 1;
    }
    retenir(affectation);
    return affectation;
  };

  const poissonMax = POISSON_MAX_PAR_SEMAINE * Math.ceil(nbRepas / 7);
  /** Meilleure recette restante pour ces enfants, éventuellement d'un genre donné. */
  const choisir = (besoinDe: (i: number) => boolean, besoin: number[], genre?: Genre) => {
    let meilleure: { recette: Recette; enfants: number[]; score: number } | null = null;
    for (const recette of restantes) {
      if (genre && genreDe(recette, ctx.catalogue) !== genre) continue;
      const enfants = possibles.get(recette)!.filter(besoinDe);
      if (!enfants.length) continue;
      // La recette doit rester faisable pour tout le groupe servi (ingrédients résolus ensemble).
      const groupe = enfants.map((i) => profils[i]!);
      const resolution = resoudreIngredients(recette, groupe, ctx);
      if (!resolution) continue;

      let score = POIDS.partage * enfants.length;
      for (const { ingredient } of resolution.lignes) {
        if (ingredient.placard) continue;
        score += ingredientsRetenus.has(ingredient.id) ? POIDS.recoupement : POIDS.nouvelIngredient;
        if (horsSaison(ingredient, ctx.mois)) score += type === 'dejeuner' ? POIDS.surgeleHorsSaison : POIDS.dessertHorsSaison;
        for (const p of groupe) if (p.evitements.has(ingredient.id)) score += POIDS.evitement;
      }
      const p = familleDominante(recette, ctx, 'proteine');
      const g = vegetalDominant(recette, ctx, type);
      // Répéter une fois coûte peu, deux fois beaucoup : on partage les ingrédients sans lasser l'enfant.
      if (p) score += POIDS.proteineRepetee * (proteines.get(p) ?? 0) ** 2;
      if (g) score += (type === 'dejeuner' ? POIDS.legumeRepete : POIDS.fruitRepete) * (legumes.get(g) ?? 0) ** 2;
      if (type === 'dejeuner') {
        const composantes = composantesDe(resolution.lignes);
        for (const enfant of groupe) {
          for (const c of COMPOSANTES_DEJEUNER[enfant.tranche].recommandees) {
            if (composantes.has(c)) score += POIDS.feculentRecommande;
          }
        }
      } else {
        score += POIDS.formeRepetee * (formes.get(formeDe(recette, ctx)) ?? 0) ** 2;
        if (empreintes.has(empreinte(recette, ctx))) score += POIDS.quasiDoublon;
      }
      if (recette.type !== type) score += POIDS.typeSecondaire;
      const frigoJours = Math.min(...groupe.map((x) => conservationPour(recette, x.ageMois).frigoJours));
      if (recette.conservation.congelMois === 0
        && (nbRepas > parEnfant || nonCongelables + 1 > frigoJours)) score += POIDS.perime;
      if (type === 'dejeuner' && contientPoisson(recette, ctx)
        && enfants.some((i) => (poissons[i]! + 1) * Math.ceil(nbRepas / Math.max(besoin[i]!, 1)) > poissonMax)) {
        score += POIDS.poissonEnTrop;
      }
      score += POIDS.hasard * hasard();
      if (!meilleure || score > meilleure.score) meilleure = { recette, enfants, score };
    }
    return meilleure;
  };

  const genresIntrouvables: Genre[] = [];
  if (menu) {
    // Chaque place garde son rang, pour que les autres plats ne changent ni d'ordre ni de couleur.
    const places: Affectation[][] = menu.map(() => []);
    const aPourvoir: { rang: number; enfants: number[]; genre?: Genre }[] = [];
    menu.forEach((place, rang) => {
      const voulus = profils.flatMap((p, i) => (place.enfants.includes(p.index) ? [i] : []));
      const recette = place.id ? [...possibles.keys()].find((r) => r.id === place.id) : undefined;
      const servis = recette ? voulus.filter((i) => possibles.get(recette)!.includes(i)) : [];
      if (recette && servis.length) places[rang]!.push(ajouter(recette, servis));
      const reste = voulus.filter((i) => !servis.includes(i));
      if (reste.length) aPourvoir.push({ rang, enfants: reste, genre: place.genre });
    });
    const besoin = profils.map((p) => menu.filter((x) => x.enfants.includes(p.index)).length);
    for (const { rang, enfants, genre } of aPourvoir) {
      let reste = enfants;
      while (reste.length) {
        let choix = choisir((i) => reste.includes(i), besoin, genre);
        if (!choix && genre) {
          genresIntrouvables.push(genre);
          choix = choisir((i) => reste.includes(i), besoin);
        }
        if (!choix) break;
        places[rang]!.push(ajouter(choix.recette, choix.enfants));
        reste = reste.filter((i) => !choix.enfants.includes(i));
      }
    }
    affectations.push(...places.flat());
  } else {
    const besoin = profils.map((_, i) => Math.min(parEnfant, [...possibles.values()].filter((e) => e.includes(i)).length));
    while (obtenu.some((n, i) => n < besoin[i]!)) {
      const choix = choisir((i) => obtenu[i]! < besoin[i]!, besoin);
      if (!choix) break;
      affectations.push(ajouter(choix.recette, choix.enfants));
    }
  }

  const manques = profils.flatMap((_, i) => (obtenu[i]! < parEnfant ? [{ enfant: i, obtenu: obtenu[i]! }] : []));
  return { affectations, manques, genresIntrouvables };
}
