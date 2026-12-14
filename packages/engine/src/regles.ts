// Règles nutritionnelles et techniques.
// Source principale : « Pas à pas, votre enfant mange comme un grand », Santé publique France (2021),
// désigné ci-dessous par « guide SPF ». Les valeurs « ESTIMATION » ne viennent pas d'une source officielle.
// ⚠️ Aucun professionnel de santé n'a relu ces règles ni les recettes.

import type {
  Appareil, Equipement, Exclusions, Ingredient, Methode, MiseEnPlace, OutilMixage, Recette, Regime, Texture, Tranche, TypeRepas,
} from './types.ts';

/** Âge minimum de la diversification, en mois. */
export const AGE_MIN_DIVERSIFICATION = 4;

export function trancheDeLAge(ageMois: number): Tranche | null {
  if (ageMois < 4) return null;
  if (ageMois < 6) return 'm4-6';
  if (ageMois < 8) return 'm6-8';
  if (ageMois < 12) return 'm8-12';
  if (ageMois < 24) return 'm12-24';
  if (ageMois < 36) return 'm24-36';
  return 'm36+';
}

export const TEXTURE_PAR_DEFAUT: Record<Tranche, Texture> = {
  'm4-6': 'lisse',
  'm6-8': 'mixe-epais',
  'm8-12': 'ecrase',
  'm12-24': 'morceaux-fondants',
  'm24-36': 'morceaux',
  'm36+': 'morceaux',
};

/** Multiplicateur de portion par rapport à la référence 12-24 mois. ESTIMATION : le guide SPF ne fixe pas de quantité. */
export const FACTEUR_PORTION: Record<Tranche, number> = {
  'm4-6': 0.5,
  'm6-8': 0.7,
  'm8-12': 0.9,
  'm12-24': 1,
  'm24-36': 1.2,
  'm36+': 1.4,
};

/**
 * Viande, poisson ou œuf : grammes par jour, soit 10 g par année d'âge en cours (repère PNNS repris
 * par l'AFPA) : 10 g avant 1 an, 20 g avant 2 ans, 30 g avant 3 ans.
 */
export const PROTEINE_ANIMALE_G: Record<Tranche, number> = {
  'm4-6': 10,
  'm6-8': 10,
  'm8-12': 10,
  'm12-24': 20,
  'm24-36': 30,
  'm36+': 40,
};

/** Avant cet âge, la part du déjeuner atteint déjà le repère du jour : pas d'œuf au dessert ni au goûter. */
export const AGE_MIN_OEUF_HORS_DEJEUNER = 12;

/** Poisson : deux fois par semaine, pas plus (PNNS). */
export const POISSON_MAX_PAR_SEMAINE = 2;

/**
 * Conservation des préparations maison avant 3 ans : 24 h au réfrigérateur et 2 mois au congélateur
 * au maximum. Le guide SPF donne ces limites pour les purées ; on les applique à tous les plats.
 */
export function conservationPour(recette: Recette, ageMois: number): Recette['conservation'] {
  const { frigoJours, congelMois } = recette.conservation;
  if (ageMois >= 36) return { frigoJours: Math.min(frigoJours, 3), congelMois: Math.min(congelMois, 3) };
  return { frigoJours: Math.min(frigoJours, 1), congelMois: Math.min(congelMois, 2) };
}

/** Familles dont la quantité suit PROTEINE_ANIMALE_G plutôt que le facteur de portion. */
export const FAMILLES_PROTEINE_ANIMALE = new Set([
  'volaille', 'boeuf', 'veau', 'porc', 'agneau', 'poisson-blanc', 'poisson-gras', 'oeuf',
]);

/** Huile crue à ajouter au service des déjeuners jusqu'à 3 ans (guide SPF) : une cuillère à café. */
export const MATIERE_GRASSE_AJOUTEE_G: Partial<Record<Tranche, number>> = {
  'm4-6': 5,
  'm6-8': 5,
  'm8-12': 5,
  'm12-24': 5,
  'm24-36': 5,
};
export const INGREDIENT_MATIERE_GRASSE = 'huile-colza';

/** Composantes exigées pour qu'un déjeuner soit équilibré, par tranche. */
export const COMPOSANTES_DEJEUNER: Record<Tranche, { requises: ('legume' | 'proteine' | 'feculent')[]; recommandees: ('feculent')[] }> = {
  'm4-6': { requises: ['legume'], recommandees: [] },
  'm6-8': { requises: ['legume', 'proteine'], recommandees: ['feculent'] },
  'm8-12': { requises: ['legume', 'proteine'], recommandees: ['feculent'] },
  'm12-24': { requises: ['legume', 'proteine'], recommandees: ['feculent'] },
  'm24-36': { requises: ['legume', 'proteine'], recommandees: ['feculent'] },
  'm36+': { requises: ['legume', 'proteine'], recommandees: ['feculent'] },
};

/** Textures qui exigent un outil de mixage. */
export const TEXTURES_MIXEES = new Set<Texture>(['lisse', 'mixe-epais']);
export const OUTILS_MIXAGE_FIN: ReadonlySet<Equipement> = new Set<Equipement>([
  'mixeur-plongeant', 'blender', 'moulin-legumes', 'robot-cuiseur', 'robot-bebe',
] satisfies (OutilMixage | Appareil)[]);

export const APPAREILS_PAR_METHODE: Record<Methode, Appareil[]> = {
  vapeur: ['cuiseur-vapeur', 'robot-bebe', 'robot-cuiseur', 'autocuiseur'],
  casserole: ['plaques'],
  poele: ['plaques'],
  four: ['four'],
  airfryer: ['airfryer'],
  'micro-ondes': ['micro-ondes'],
  autocuiseur: ['autocuiseur', 'robot-cuiseur'],
  'sans-cuisson': [],
};

/** Méthodes qui demandent une présence continue (on ne peut rien préparer d'autre pendant ce temps). */
export const METHODES_SOUS_SURVEILLANCE = new Set<Methode>(['poele']);

/** Nombre d'unités utilisables simultanément (feux, niveaux, étages). */
export const CAPACITE_APPAREIL: Record<Appareil, number> = {
  plaques: 4,
  four: 2,
  'micro-ondes': 1,
  'cuiseur-vapeur': 2,
  airfryer: 1,
  autocuiseur: 1,
  'robot-cuiseur': 1,
  'robot-bebe': 1,
};

export function exclusionsDesRegimes(regimes: Regime[] = []): {
  exclusions: Exclusions; sansPorc: boolean; vegetarien: boolean;
} {
  const allergenes: Exclusions['allergenes'] = [];
  if (regimes.includes('sans-gluten')) allergenes.push('gluten');
  if (regimes.includes('sans-lactose')) allergenes.push('lait');
  return {
    exclusions: { allergenes },
    sansPorc: regimes.includes('sans-porc'),
    vegetarien: regimes.includes('vegetarien'),
  };
}

/** Temps fixe d'une mise en place (sortir, laver, ranger le plan de travail), en minutes. */
export const MISE_EN_PLACE_FIXE_MIN = 3;

/**
 * Préparation d'un ingrédient frais avant cuisson. Les surgelés, l'épicerie et les produits de placard
 * n'en demandent pas.
 */
export function miseEnPlaceDe(ing: Ingredient, surgele: boolean): MiseEnPlace | null {
  if (ing.miseEnPlace === false || surgele) return null;
  if (ing.miseEnPlace) return ing.miseEnPlace;
  if (ing.placard || ing.rayon === 'epicerie' || ing.rayon === 'surgeles') return null;
  if (ing.categorie === 'legume') return { consigne: 'Laver, éplucher et couper', minParKg: 12 };
  if (ing.categorie === 'fruit') return { consigne: 'Laver, éplucher et couper', minParKg: 10 };
  if (ing.categorie === 'feculent' && ing.famille === 'tubercule') return { consigne: 'Éplucher et couper', minParKg: 10 };
  if (ing.categorie === 'proteine' && FAMILLES_PROTEINE_ANIMALE.has(ing.famille) && ing.famille !== 'oeuf') {
    return ing.famille.startsWith('poisson')
      ? { consigne: 'Retirer peau et arêtes, couper', minParKg: 15 }
      : { consigne: 'Parer et couper', minParKg: 12 };
  }
  return null;
}

/** Nombre de recettes distinctes par défaut pour couvrir n repas d'un type. */
export function recettesParDefaut(n: number): number {
  if (n <= 0) return 0;
  if (n <= 4) return n;
  return Math.min(6, Math.ceil(n / 2));
}

/** Temps de rangement final (refroidissement, portionnage, étiquetage), en minutes. */
export function tempsRangementMin(nbRecettes: number): number {
  return 10 + 3 * nbRecettes;
}

export const LIBELLE_TYPE: Record<TypeRepas, string> = {
  dejeuner: 'déjeuner',
  dessert: 'dessert',
  gouter: 'goûter',
};
