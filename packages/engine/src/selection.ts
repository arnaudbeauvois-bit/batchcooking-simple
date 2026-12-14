// Choix des recettes : couvrir chaque enfant, partager les recettes entre enfants,
// recouper les ingrédients et varier les protéines et légumes.

import { COMPOSANTES_DEJEUNER, conservationPour, POISSON_MAX_PAR_SEMAINE } from './regles.ts';
import {
  type Contexte, type ProfilEnfant, composantesDe, horsSaison, raisonInadaptee, resoudreIngredients, servitPour,
} from './eligibilite.ts';
import type { Recette, TypeRepas } from './types.ts';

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

const contientPoisson = (recette: Recette, ctx: Contexte) =>
  recette.ingredients.some((l) => ctx.catalogue.ingredients.get(l.id)?.famille.startsWith('poisson'));

export const POIDS = {
  partage: 10,
  recoupement: 5,
  nouvelIngredient: -2,
  proteineRepetee: -3,
  legumeRepete: -2,
  evitement: -8,
  feculentRecommande: 2,
  surgeleHorsSaison: -2,
  /** Recette non congelable qui serait mangée au-delà de sa durée au frigo. */
  perime: -40,
  /** Poisson au-delà de deux repas par semaine. */
  poissonEnTrop: -60,
  typeSecondaire: -4,
  hasard: 2,
};

/**
 * Sélection gloutonne des recettes d'un type. Chaque enfant doit recevoir `parEnfant` recettes
 * différentes (ou moins si le catalogue n'en propose pas assez).
 */
export function selectionnerType(
  type: TypeRepas,
  parEnfant: number,
  nbRepas: number,
  profils: ProfilEnfant[],
  ctx: Contexte,
  dejaRetenues: Affectation[],
  hasard: Aleatoire,
): { affectations: Affectation[]; manques: { enfant: number; obtenu: number }[] } {
  // Une recette déjà retenue pour un autre type de repas n'est pas proposée une seconde fois.
  const possibles = candidats(type, profils, ctx, new Set(dejaRetenues.map((a) => a.recette)));
  const besoin = profils.map((_, i) => Math.min(parEnfant, [...possibles.values()].filter((e) => e.includes(i)).length));
  const obtenu = profils.map(() => 0);
  const affectations: Affectation[] = [];

  const ingredientsRetenus = new Set<string>();
  const proteines = new Map<string, number>();
  const legumes = new Map<string, number>();
  const retenir = (a: Affectation) => {
    for (const l of a.recette.ingredients) {
      if (!ctx.catalogue.ingredients.get(l.id)?.placard) ingredientsRetenus.add(l.id);
    }
    if (a.type === type) {
      const p = familleDominante(a.recette, ctx, 'proteine');
      const g = familleDominante(a.recette, ctx, 'legume') ?? familleDominante(a.recette, ctx, 'fruit');
      if (p) proteines.set(p, (proteines.get(p) ?? 0) + 1);
      if (g) legumes.set(g, (legumes.get(g) ?? 0) + 1);
    }
  };
  dejaRetenues.forEach(retenir);

  // Les recettes non congelables sont mangées en premier (jours 1, 2…) : on n'en retient
  // pas plus que leur durée au frigo ne le permet, et aucune si les repas se répètent.
  let nonCongelables = 0;
  const poissons = profils.map(() => 0);
  const poissonMax = POISSON_MAX_PAR_SEMAINE * Math.ceil(nbRepas / 7);
  const restantes = new Set(possibles.keys());
  while (obtenu.some((n, i) => n < besoin[i]!)) {
    let meilleure: { recette: Recette; enfants: number[]; score: number } | null = null;
    for (const recette of restantes) {
      const enfants = possibles.get(recette)!.filter((i) => obtenu[i]! < besoin[i]!);
      if (!enfants.length) continue;
      // La recette doit rester faisable pour tout le groupe servi (ingrédients résolus ensemble).
      const groupe = enfants.map((i) => profils[i]!);
      const resolution = resoudreIngredients(recette, groupe, ctx);
      if (!resolution) continue;

      let score = POIDS.partage * enfants.length;
      for (const { ingredient } of resolution.lignes) {
        if (ingredient.placard) continue;
        score += ingredientsRetenus.has(ingredient.id) ? POIDS.recoupement : POIDS.nouvelIngredient;
        if (horsSaison(ingredient, ctx.mois)) score += POIDS.surgeleHorsSaison;
        for (const p of groupe) if (p.evitements.has(ingredient.id)) score += POIDS.evitement;
      }
      const p = familleDominante(recette, ctx, 'proteine');
      const g = familleDominante(recette, ctx, 'legume') ?? familleDominante(recette, ctx, 'fruit');
      // Répéter une fois coûte peu, deux fois beaucoup : on partage les ingrédients sans lasser l'enfant.
      if (p) score += POIDS.proteineRepetee * (proteines.get(p) ?? 0) ** 2;
      if (g) score += POIDS.legumeRepete * (legumes.get(g) ?? 0) ** 2;
      if (type === 'dejeuner') {
        const composantes = composantesDe(resolution.lignes);
        for (const enfant of groupe) {
          for (const c of COMPOSANTES_DEJEUNER[enfant.tranche].recommandees) {
            if (composantes.has(c)) score += POIDS.feculentRecommande;
          }
        }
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
    if (!meilleure) break;
    restantes.delete(meilleure.recette);
    if (meilleure.recette.conservation.congelMois === 0) nonCongelables++;
    const affectation: Affectation = { recette: meilleure.recette, type, enfants: meilleure.enfants };
    affectations.push(affectation);
    for (const i of meilleure.enfants) {
      obtenu[i]! += 1;
      if (contientPoisson(meilleure.recette, ctx)) poissons[i]! += 1;
    }
    retenir(affectation);
  }

  const manques = profils.flatMap((_, i) => (obtenu[i]! < parEnfant ? [{ enfant: i, obtenu: obtenu[i]! }] : []));
  return { affectations, manques };
}
