// Le menu d'essai de la cuisine pas à pas : les plats déjà décrits geste par geste, répartis entre les enfants.

import { profilsDesEnfants, raisonInadaptee, resoudreIngredients, servitPour, type Contexte } from './eligibilite.ts';
import { varianteFaisable } from './gestes.ts';
import type { Catalogue, DemandeSession, PlaceMenu, TypeRepas } from './types.ts';

/** Déjeuners différents par enfant : assez pour varier, pas trop pour une première session. */
const DEJEUNERS_PAR_ENFANT = 2;

/**
 * Plats décrits geste par geste qui conviennent à cette famille. Chaque enfant en reçoit au plus deux au déjeuner ;
 * un plat dont personne n'a hérité va à ceux qui peuvent le manger, pour essayer le plus de gestes possible.
 */
export function menuEssai(demande: DemandeSession, catalogue: Catalogue, dessert: TypeRepas = 'dessert'): PlaceMenu[] {
  const ctx: Contexte = { catalogue, mois: demande.mois, equipement: new Set(demande.equipement) };
  const profils = profilsDesEnfants(demande);
  const menu: PlaceMenu[] = [];
  const convient = [...catalogue.fiches].flatMap(([id, fiche]) => {
    const recette = catalogue.recettes.find((r) => r.id === id);
    if (!recette || !varianteFaisable(fiche, ctx.equipement)) return [];
    const enfants = profils.filter((p) => raisonInadaptee(recette, p, ctx) === null
      // Un ingrédient remplacé changerait les gestes : le plat n'est alors pas proposé ici.
      && resoudreIngredients(recette, [p], ctx)?.substitutions.every((s) => s.vers === null && fiche.facultatifs?.includes(s.de)))
      .map((p) => p.index);
    return enfants.length ? [{ recette, enfants }] : [];
  });
  const nb = new Map(profils.map((p) => [p.index, 0]));
  for (const { recette, enfants } of convient.filter((c) => servitPour(c.recette, 'dejeuner'))) {
    const servis = enfants.filter((i) => nb.get(i)! < DEJEUNERS_PAR_ENFANT);
    const choisis = servis.length ? servis : enfants;
    for (const i of choisis) nb.set(i, nb.get(i)! + 1);
    menu.push({ type: 'dejeuner', id: recette.id, enfants: choisis });
  }
  for (const { recette, enfants } of convient.filter((c) => !servitPour(c.recette, 'dejeuner') && servitPour(c.recette, dessert))) {
    menu.push({ type: dessert, id: recette.id, enfants });
  }
  return menu;
}
