// Construction d'un catalogue à partir de données déjà chargées (JSON précompilé, côté navigateur).

import type { FicheGestes } from './gestes.ts';
import type { Catalogue, Ingredient, Recette } from './types.ts';

export interface DonneesCatalogue {
  ingredients: Record<string, Omit<Ingredient, 'id'>>;
  recettes: Recette[];
  /** Fiches de la cuisine pas à pas, par recette. */
  gestes?: Record<string, FicheGestes>;
}

export function catalogueDepuisDonnees(
  ingredients: DonneesCatalogue['ingredients'],
  recettes: Recette[],
  gestes: Record<string, FicheGestes> = {},
): Catalogue {
  const map = new Map<string, Ingredient>();
  for (const [id, ing] of Object.entries(ingredients)) map.set(id, { id, ...ing });
  return { ingredients: map, recettes, fiches: new Map(Object.entries(gestes)) };
}

/** Données sérialisables (JSON) d'un catalogue. */
export function donneesDuCatalogue(catalogue: Catalogue): DonneesCatalogue {
  const ingredients: DonneesCatalogue['ingredients'] = {};
  for (const { id, ...reste } of catalogue.ingredients.values()) ingredients[id] = reste;
  return { ingredients, recettes: catalogue.recettes, gestes: Object.fromEntries(catalogue.fiches) };
}
