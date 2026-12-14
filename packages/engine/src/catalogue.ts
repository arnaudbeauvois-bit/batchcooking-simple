// Construction d'un catalogue à partir de données déjà chargées (JSON précompilé, côté navigateur).

import type { Catalogue, Ingredient, Recette } from './types.ts';

export interface DonneesCatalogue {
  ingredients: Record<string, Omit<Ingredient, 'id'>>;
  recettes: Recette[];
}

export function catalogueDepuisDonnees(
  ingredients: DonneesCatalogue['ingredients'],
  recettes: Recette[],
): Catalogue {
  const map = new Map<string, Ingredient>();
  for (const [id, ing] of Object.entries(ingredients)) map.set(id, { id, ...ing });
  return { ingredients: map, recettes };
}

/** Données sérialisables (JSON) d'un catalogue. */
export function donneesDuCatalogue(catalogue: Catalogue): DonneesCatalogue {
  const ingredients: DonneesCatalogue['ingredients'] = {};
  for (const { id, ...reste } of catalogue.ingredients.values()) ingredients[id] = reste;
  return { ingredients, recettes: catalogue.recettes };
}
