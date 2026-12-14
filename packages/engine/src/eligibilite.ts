// Quelles recettes conviennent à quel enfant, avec quels ingrédients et quels appareils ?

import {
  AGE_MIN_OEUF_HORS_DEJEUNER, APPAREILS_PAR_METHODE, COMPOSANTES_DEJEUNER, exclusionsDesRegimes, FACTEUR_PORTION,
  FAMILLES_PROTEINE_ANIMALE, OUTILS_MIXAGE_FIN, PROTEINE_ANIMALE_G, TEXTURE_PAR_DEFAUT, TEXTURES_MIXEES, trancheDeLAge,
} from './regles.ts';
import type {
  Allergene, Appareil, Catalogue, DemandeSession, Equipement, Genre, Ingredient, LigneIngredient, Recette, Texture,
  Tranche, TypeRepas, VarianteCuisson,
} from './types.ts';

export interface ProfilEnfant {
  index: number;
  prenom?: string;
  ageMois: number;
  tranche: Tranche;
  ingredientsExclus: Set<string>;
  famillesExclues: Set<string>;
  allergenesExclus: Set<Allergene>;
  sansPorc: boolean;
  vegetarien: boolean;
  evitements: Set<string>;
}

export interface Contexte {
  catalogue: Catalogue;
  mois: number;
  equipement: Set<Equipement>;
  /** Identifiants de recettes à ne pas proposer. */
  recettesExclues?: ReadonlySet<string>;
}

export interface IngredientResolu {
  ligne: LigneIngredient;
  ingredient: Ingredient;
}

export interface Resolution {
  lignes: IngredientResolu[];
  substitutions: { de: string; vers: string | null }[];
}

export interface VariantePossible {
  variante: VarianteCuisson;
  appareils: Appareil[];
}

/** Construit les profils des enfants à partir de la demande. Les enfants de moins de 4 mois sont ignorés. */
export function profilsDesEnfants(demande: DemandeSession): ProfilEnfant[] {
  const regimes = exclusionsDesRegimes(demande.foyer?.regimes);
  const foyer = demande.foyer?.exclusions ?? {};
  const profils: ProfilEnfant[] = [];
  demande.enfants.forEach((enfant, index) => {
    const tranche = trancheDeLAge(enfant.ageMois);
    if (!tranche) return;
    const ex = enfant.exclusions ?? {};
    profils.push({
      index,
      prenom: enfant.prenom,
      ageMois: enfant.ageMois,
      tranche,
      ingredientsExclus: new Set([...(foyer.ingredients ?? []), ...(ex.ingredients ?? [])]),
      famillesExclues: new Set([...(foyer.familles ?? []), ...(ex.familles ?? [])]),
      allergenesExclus: new Set([
        ...(foyer.allergenes ?? []), ...(ex.allergenes ?? []), ...(regimes.exclusions.allergenes ?? []),
      ]),
      sansPorc: regimes.sansPorc,
      vegetarien: regimes.vegetarien,
      evitements: new Set(enfant.evitements ?? []),
    });
  });
  return profils;
}

/** Vrai si l'ingrédient est hors saison ce mois-ci. */
export function horsSaison(ing: Ingredient, mois: number): boolean {
  return !!ing.saisons && !ing.saisons.includes(mois);
}

/** « animal » si la recette contient de la viande, du poisson ou de l'œuf, même en petite quantité. */
export function genreDe(recette: Recette, catalogue: Catalogue): Genre {
  return recette.ingredients.some((l) => FAMILLES_PROTEINE_ANIMALE.has(catalogue.ingredients.get(l.id)?.famille ?? ''))
    ? 'animal' : 'vegetal';
}

/** Vrai si l'ingrédient sera acheté surgelé ce mois-ci. */
export function estSurgele(ing: Ingredient, mois: number): boolean {
  return ing.rayon === 'surgeles' || (horsSaison(ing, mois) && !!ing.surgeleHorsSaison);
}

/** Recette utilisable pour ce type de repas (type principal ou « aussi »). */
export function servitPour(recette: Recette, type: TypeRepas): boolean {
  return recette.type === type || !!recette.aussi?.includes(type);
}

export function ingredientAutorise(ing: Ingredient, profils: ProfilEnfant[], mois: number): boolean {
  if (horsSaison(ing, mois) && !ing.surgeleHorsSaison) return false;
  for (const p of profils) {
    if ((ing.ageMinMois ?? 4) > p.ageMois) return false;
    if (p.ingredientsExclus.has(ing.id)) return false;
    if (p.famillesExclues.has(ing.famille)) return false;
    if (ing.allergenes?.some((a) => p.allergenesExclus.has(a))) return false;
    if (p.sansPorc && ing.porc) return false;
    if (p.vegetarien && ing.viande) return false;
  }
  return true;
}

/**
 * Résout les ingrédients d'une recette pour un groupe d'enfants : les ingrédients secondaires
 * non autorisés (hors saison, exclus, trop tôt pour l'âge) sont remplacés par un substitut ou retirés.
 * Retourne null si un ingrédient principal n'est pas autorisé.
 * Une allergie est stricte : le moindre ingrédient concerné, même secondaire, écarte la recette, car
 * ses étapes continueraient de demander de l'ajouter.
 */
export function resoudreIngredients(recette: Recette, profils: ProfilEnfant[], ctx: Contexte): Resolution | null {
  const { ingredients } = ctx.catalogue;
  const presents = new Set(recette.ingredients.map((l) => l.id));
  // Dans une recette crue, un fruit surgelé « à cuire » n'est pas utilisable.
  const crue = recette.cuissons.every((c) => c.methode === 'sans-cuisson');
  const autorise = (ing: Ingredient) =>
    ingredientAutorise(ing, profils, ctx.mois) && !(crue && ing.cuireSiSurgele && estSurgele(ing, ctx.mois));
  const lignes: IngredientResolu[] = [];
  const substitutions: Resolution['substitutions'] = [];
  for (const ligne of recette.ingredients) {
    const ing = ingredients.get(ligne.id);
    if (!ing) return null;
    if (ing.allergenes?.some((a) => profils.some((p) => p.allergenesExclus.has(a)))) return null;
    if (autorise(ing)) {
      lignes.push({ ligne, ingredient: ing });
      continue;
    }
    if (!ligne.secondaire) return null;
    // On préfère un substitut de saison à un substitut surgelé.
    const substitut = (ing.substituts ?? [])
      .map((id) => ingredients.get(id))
      .filter((s): s is Ingredient => !!s && !presents.has(s.id) && autorise(s))
      .sort((a, b) => Number(horsSaison(a, ctx.mois)) - Number(horsSaison(b, ctx.mois)))[0];
    if (substitut) {
      presents.add(substitut.id);
      lignes.push({ ligne: { ...ligne, id: substitut.id }, ingredient: substitut });
      substitutions.push({ de: ing.id, vers: substitut.id });
    } else {
      substitutions.push({ de: ing.id, vers: null });
    }
  }
  return { lignes, substitutions };
}

/** Variantes de cuisson réalisables avec l'équipement disponible. */
export function variantesPossibles(recette: Recette, equipement: Set<Equipement>): VariantePossible[] {
  const possibles: VariantePossible[] = [];
  for (const variante of recette.cuissons) {
    if (variante.methode === 'sans-cuisson') {
      possibles.push({ variante, appareils: [] });
      continue;
    }
    const appareils = APPAREILS_PAR_METHODE[variante.methode].filter((a) => equipement.has(a));
    if (appareils.length) possibles.push({ variante, appareils });
  }
  return possibles;
}

export function ustensilesDisponibles(recette: Recette, equipement: Set<Equipement>): boolean {
  return (recette.ustensiles ?? []).every((groupe) => groupe.some((u) => equipement.has(u)));
}

export function textureDe(recette: Recette, tranche: Tranche): Texture {
  return recette.ages[tranche]?.texture ?? TEXTURE_PAR_DEFAUT[tranche];
}

export function peutMixerFin(equipement: Set<Equipement>): boolean {
  for (const e of OUTILS_MIXAGE_FIN) if (equipement.has(e)) return true;
  return false;
}

export function composantesDe(lignes: IngredientResolu[]): Set<string> {
  return new Set(lignes.map((l) => l.ingredient.categorie));
}

/** Raison pour laquelle la recette ne convient pas à l'enfant, ou null si elle convient. */
export function raisonInadaptee(recette: Recette, profil: ProfilEnfant, ctx: Contexte): string | null {
  if (!recette.ages[profil.tranche]) return 'tranche d\'âge';
  if (!ustensilesDisponibles(recette, ctx.equipement)) return 'ustensiles';
  if (variantesPossibles(recette, ctx.equipement).length === 0) return 'appareils';
  if (TEXTURES_MIXEES.has(textureDe(recette, profil.tranche)) && !peutMixerFin(ctx.equipement)) return 'mixage';
  const resolution = resoudreIngredients(recette, [profil], ctx);
  if (!resolution) return 'ingrédients';
  if (recette.type !== 'dejeuner' && profil.ageMois < AGE_MIN_OEUF_HORS_DEJEUNER
    && resolution.lignes.some((l) => l.ingredient.famille === 'oeuf')) return 'œuf en plus du déjeuner';
  if (recette.type === 'dejeuner') {
    const composantes = composantesDe(resolution.lignes);
    if (!COMPOSANTES_DEJEUNER[profil.tranche].requises.every((c) => composantes.has(c))) return 'équilibre';
  }
  return null;
}

/** Quantité nette d'un ingrédient pour une portion, selon l'âge. */
export function quantiteParPortion(ing: Ingredient, gReference: number, recette: Recette, tranche: Tranche): number {
  if (FAMILLES_PROTEINE_ANIMALE.has(ing.famille)) {
    return gReference * (PROTEINE_ANIMALE_G[tranche] / PROTEINE_ANIMALE_G['m12-24']);
  }
  return gReference * (recette.ages[tranche]?.facteur ?? FACTEUR_PORTION[tranche]);
}
