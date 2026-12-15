// Vérifie la cohérence du catalogue. Retourne la liste des erreurs (vide si tout va bien).

import { APPAREILS_PAR_METHODE, FAMILLES_PROTEINE_ANIMALE, PROTEINE_ANIMALE_G } from './regles.ts';
import {
  ALLERGENES, CATEGORIES, METHODES, RAYONS, TEXTURES, TRANCHES, TYPES_REPAS, USTENSILES,
  type Catalogue,
} from './types.ts';

export function validerCatalogue(catalogue: Catalogue): string[] {
  const erreurs: string[] = [];
  const { ingredients, recettes } = catalogue;

  for (const ing of ingredients.values()) {
    const ou = `ingrédient « ${ing.id} »`;
    if (!ing.nom) erreurs.push(`${ou} : nom manquant`);
    if (!CATEGORIES.includes(ing.categorie)) erreurs.push(`${ou} : catégorie inconnue « ${ing.categorie} »`);
    if (!RAYONS.includes(ing.rayon)) erreurs.push(`${ou} : rayon inconnu « ${ing.rayon} »`);
    if (!ing.famille) erreurs.push(`${ou} : famille manquante`);
    for (const m of ing.saisons ?? []) {
      if (!Number.isInteger(m) || m < 1 || m > 12) erreurs.push(`${ou} : mois invalide ${m}`);
    }
    for (const a of ing.allergenes ?? []) {
      if (!ALLERGENES.includes(a)) erreurs.push(`${ou} : allergène inconnu « ${a} »`);
    }
    if (ing.miseEnPlace && (!ing.miseEnPlace.consigne || !(ing.miseEnPlace.minParKg >= 0))) {
      erreurs.push(`${ou} : miseEnPlace incomplète (consigne, minParKg)`);
    }
    if (ing.mesure && (!(ing.mesure.g > 0) || !ing.mesure.un || !ing.mesure.des)) erreurs.push(`${ou} : mesure incomplète (g, un, des)`);
    if (ing.unite === 'piece' && !ing.gParPiece) erreurs.push(`${ou} : unité « piece » sans gParPiece`);
    if (ing.rendement !== undefined && (ing.rendement <= 0 || ing.rendement > 1)) {
      erreurs.push(`${ou} : rendement hors de ]0, 1]`);
    }
    for (const s of ing.substituts ?? []) {
      if (!ingredients.has(s)) erreurs.push(`${ou} : substitut inconnu « ${s} »`);
      if (s === ing.id) erreurs.push(`${ou} : se substitue à lui-même`);
    }
  }

  const ids = new Set<string>();
  for (const r of recettes) {
    const ou = `recette « ${r.id} »`;
    if (ids.has(r.id)) erreurs.push(`${ou} : identifiant en double`);
    ids.add(r.id);
    if (!TYPES_REPAS.includes(r.type)) erreurs.push(`${ou} : type inconnu « ${r.type} »`);
    for (const t of r.aussi ?? []) {
      if (!TYPES_REPAS.includes(t) || t === r.type) erreurs.push(`${ou} : « aussi » invalide « ${t} »`);
    }
    if (!r.ingredients?.length) erreurs.push(`${ou} : aucun ingrédient`);
    if (!r.cuissons?.length) erreurs.push(`${ou} : aucune variante de cuisson`);
    if (!r.etapes?.length) erreurs.push(`${ou} : aucune étape`);
    // Une étape « Astuce : … » non citée devient un objet en YAML.
    if (r.etapes?.some((e) => typeof e !== 'string')) erreurs.push(`${ou} : une étape n'est pas du texte (mettre entre guillemets)`);
    if (r.cuissons?.some((c) => typeof c.consigne !== 'string')) erreurs.push(`${ou} : une consigne de cuisson n'est pas du texte`);
    if (Object.values(r.ages ?? {}).some((d) => d?.note !== undefined && typeof d.note !== 'string')) {
      erreurs.push(`${ou} : une note d'âge n'est pas du texte`);
    }
    if (!(r.preparationMin >= 0) || !(r.finitionMin >= 0)) erreurs.push(`${ou} : temps actifs manquants`);

    let proteineAnimale = 0;
    for (const l of r.ingredients ?? []) {
      const ing = ingredients.get(l.id);
      if (!ing) {
        erreurs.push(`${ou} : ingrédient inconnu « ${l.id} »`);
        continue;
      }
      if (!(l.g > 0)) erreurs.push(`${ou} : quantité invalide pour « ${l.id} »`);
      if (FAMILLES_PROTEINE_ANIMALE.has(ing.famille)) proteineAnimale += l.g;
    }
    // La quantité de référence de viande/poisson/œuf doit rester proche du repère 12-24 mois.
    if (proteineAnimale > PROTEINE_ANIMALE_G['m12-24'] * 1.3) {
      erreurs.push(`${ou} : ${proteineAnimale} g de protéines animales par portion de référence (repère ${PROTEINE_ANIMALE_G['m12-24']} g)`);
    }

    for (const c of r.cuissons ?? []) {
      if (!METHODES.includes(c.methode)) erreurs.push(`${ou} : méthode inconnue « ${c.methode} »`);
      else if (c.methode !== 'sans-cuisson' && APPAREILS_PAR_METHODE[c.methode].length === 0) {
        erreurs.push(`${ou} : aucune appareil pour « ${c.methode} »`);
      }
      if (!(c.cuissonMin >= 0)) erreurs.push(`${ou} : durée de cuisson invalide`);
    }

    const tranches = Object.keys(r.ages ?? {});
    if (tranches.length === 0) erreurs.push(`${ou} : aucune tranche d'âge`);
    for (const t of tranches) {
      if (!(TRANCHES as readonly string[]).includes(t)) erreurs.push(`${ou} : tranche inconnue « ${t} »`);
      const d = r.ages[t as keyof typeof r.ages];
      if (d?.texture && !TEXTURES.includes(d.texture)) erreurs.push(`${ou} : texture inconnue « ${d.texture} »`);
    }

    for (const groupe of r.ustensiles ?? []) {
      for (const u of groupe) {
        if (!USTENSILES.includes(u)) erreurs.push(`${ou} : ustensile inconnu « ${u} »`);
      }
    }
    if (!r.conservation || !(r.conservation.frigoJours >= 0) || !(r.conservation.congelMois >= 0)) {
      erreurs.push(`${ou} : conservation manquante`);
    }
  }

  return erreurs;
}
