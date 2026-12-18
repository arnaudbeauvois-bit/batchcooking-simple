// Point d'entrée : de la demande d'une famille à une session complète
// (recettes déclinées par enfant, courses, planning minuté, rangement).

import {
  conservationPour, INGREDIENT_MATIERE_GRASSE, LIBELLE_TYPE, MATIERE_GRASSE_AJOUTEE_G, MISE_EN_PLACE_FIXE_MIN, miseEnPlaceDe,
  recettesParDefaut,
} from './regles.ts';
import {
  type Contexte, type ProfilEnfant, estSurgele, horsSaison, ingredientAutorise, profilsDesEnfants, quantiteParPortion,
  resoudreIngredients, textureDe, variantesPossibles,
} from './eligibilite.ts';
import { type Affectation, aleatoire, selectionnerType } from './selection.ts';
import { planifier, type Travail } from './planning.ts';
import { gestesDeLaSession } from './gestes.ts';
import { prevoir } from './pas.ts';
import { detaillerTaches } from './deroule.ts';
import { TEXTURES_MIXEES } from './regles.ts';
import {
  type Catalogue, type DemandeSession, type Ingredient, type LigneCourse, type MiseEnPlaceGroupee, type PartEnfant, type PlaceMenu,
  type Rangement,
  type Recette, type RecetteRetenue, type Session, type TypeRepas, TYPES_REPAS,
} from './types.ts';

const nomEnfant = (p: ProfilEnfant) => p.prenom ?? `enfant ${p.index + 1}`;

/** Répartit les n repas d'un enfant entre ses recettes, jour après jour. Retourne les jours (1 = lendemain). */
function repartirRepas(recettes: Recette[], n: number): Map<Recette, number[]> {
  // Ce qui ne se congèle pas, ou se garde le moins longtemps, est mangé en premier.
  const ordre = [...recettes].sort((a, b) =>
    (a.conservation.congelMois > 0 ? 1 : 0) - (b.conservation.congelMois > 0 ? 1 : 0)
    || a.conservation.frigoJours - b.conservation.frigoJours);
  const jours = new Map<Recette, number[]>(ordre.map((r) => [r, []]));
  for (let d = 0; d < n && ordre.length; d++) jours.get(ordre[d % ordre.length]!)!.push(d + 1);
  return jours;
}

function arrondir(quantite: number, unite: LigneCourse['unite']): number {
  if (quantite <= 0) return 0;
  if (unite === 'piece') return Math.ceil(quantite);
  if (quantite <= 20) return Math.ceil(quantite);
  if (quantite <= 200) return Math.ceil(quantite / 10) * 10;
  return Math.ceil(quantite / 50) * 50;
}

/** Menu correspondant à une session, pour la retrouver à l'identique ou n'en changer qu'un plat. */
export function menuDeLaSession(session: Session): PlaceMenu[] {
  return session.recettes.map((r) => ({ type: r.type, id: r.recette.id, enfants: r.parts.map((p) => p.enfant) }));
}

/** « 1 h 30 », « 45 min » */
function dureeEnMots(min: number): string {
  const [h, m] = [Math.floor(min / 60), Math.round(min % 60)];
  return h ? `${h} h${m ? ` ${String(m).padStart(2, '0')}` : ''}` : `${m} min`;
}

export function genererSession(demande: DemandeSession, catalogue: Catalogue): Session {
  const avertissements: string[] = [];
  const profils = profilsDesEnfants(demande);
  demande.enfants.forEach((e, i) => {
    if (e.ageMois < 4) {
      avertissements.push(`${e.prenom ?? `L'enfant ${i + 1}`} a moins de 4 mois : la diversification n'a pas encore commencé, aucun repas n'est prévu pour cet enfant.`);
    }
  });
  if (demande.foyer?.regimes?.includes('vegetarien') && profils.some((p) => p.ageMois < 36)) {
    avertissements.push('Régime végétarien avant 3 ans : demandez conseil à votre pédiatre pour couvrir les besoins en fer et en protéines. Le régime végétalien est déconseillé.');
  }

  const ctx: Contexte = {
    catalogue, mois: demande.mois, equipement: new Set(demande.equipement),
    recettesExclues: new Set(demande.recettesExclues ?? []),
  };
  const types = TYPES_REPAS.filter((t) => (demande.repas[t] ?? 0) > 0);
  // Menu déjà composé : le nombre de plats est celui du menu, on ne le réduit plus.
  const menu = demande.menu?.length ? demande.menu : undefined;
  const platsDuMenu = (t: TypeRepas) => Math.max(...profils.map((p) =>
    menu!.filter((x) => x.type === t && x.enfants.includes(p.index)).length), 1);
  const parType = new Map<TypeRepas, number>(types.map((t) => [
    t, menu ? platsDuMenu(t) : Math.max(1, demande.recettesParType?.[t] ?? recettesParDefaut(demande.repas[t]!)),
  ]));

  // On réduit la variété jusqu'à tenir dans le temps imparti.
  let essai = construire(demande, profils, ctx, types, parType);
  const variteDemandee = new Map<TypeRepas, number>(types.map((t) => [
    t, menu ? recettesParDefaut(demande.repas[t]!) : parType.get(t)!,
  ]));
  while (!menu && !essai.tientDansLeTemps) {
    const aReduire = [...parType.entries()].filter(([, k]) => k > 1).sort((a, b) => b[1] - a[1])[0];
    if (!aReduire) break;
    parType.set(aReduire[0], aReduire[1] - 1);
    essai = construire(demande, profils, ctx, types, parType);
  }
  const reduits = [...parType].filter(([t, k]) => k < variteDemandee.get(t)!)
    .map(([t, k]) => `${k} ${LIBELLE_TYPE[t]}${k > 1 ? 's' : ''} au lieu de ${variteDemandee.get(t)}`);
  if (reduits.length && !essai.pas) {
    avertissements.push(`Pour tenir en ${dureeEnMots(demande.dureeMaxMin)}, certains repas se répètent : ${reduits.join(', ')}.`);
  }
  if (!essai.tientDansLeTemps) {
    avertissements.push(`Comptez ${dureeEnMots(essai.dureeMin)} au lieu de ${dureeEnMots(demande.dureeMaxMin)}. Pour aller plus vite : moins de repas, un appareil de plus ou une deuxième personne.`);
  }

  return { ...essai, avertissements: [...avertissements, ...essai.avertissements] };
}

function construire(
  demande: DemandeSession, profils: ProfilEnfant[], ctx: Contexte, types: TypeRepas[], parType: Map<TypeRepas, number>,
): Session {
  const avertissements: string[] = [];
  const hasard = aleatoire(demande.graine ?? 1);
  const affectations: Affectation[] = [];
  for (const type of types) {
    const { affectations: nouvelles, manques, genresIntrouvables } = selectionnerType(
      type, parType.get(type)!, demande.repas[type]!, profils, ctx, affectations, hasard,
      demande.menu?.length ? demande.menu.filter((p) => p.type === type) : undefined,
    );
    affectations.push(...nouvelles);
    for (const g of new Set(genresIntrouvables)) {
      avertissements.push(`Plus aucun ${LIBELLE_TYPE[type]} ${g === 'animal' ? 'avec viande, poisson ou œuf' : 'sans viande, poisson ni œuf'} à proposer avec ces critères : en voici un autre.`);
    }
    for (const m of manques) {
      const p = profils[m.enfant]!;
      avertissements.push(m.obtenu === 0
        ? `Aucune recette de ${LIBELLE_TYPE[type]} ne convient à ${nomEnfant(p)} avec ces critères (âge, saison, appareils, exclusions).`
        : `Seulement ${m.obtenu} recette(s) de ${LIBELLE_TYPE[type]} pour ${nomEnfant(p)} avec ces critères : les repas tourneront entre elles.`);
    }
  }

  // Répartition des repas de chaque enfant entre ses recettes.
  const jours = new Map<Affectation, Map<number, number[]>>(affectations.map((a) => [a, new Map()]));
  for (const type of types) {
    const n = demande.repas[type]!;
    profils.forEach((_, i) => {
      const siennes = affectations.filter((a) => a.type === type && a.enfants.includes(i));
      const repartition = repartirRepas(siennes.map((a) => a.recette), n);
      for (const a of siennes) jours.get(a)!.set(i, repartition.get(a.recette)!);
    });
  }

  const recettes: RecetteRetenue[] = [];
  const travaux: Travail[] = [];
  const matiereGrasse = new Map<string, number>();

  for (const a of affectations) {
    const groupe = a.enfants.map((i) => profils[i]!);
    const resolution = resoudreIngredients(a.recette, groupe, ctx)!;
    const totaux = new Map<string, number>();
    const parts: PartEnfant[] = [];
    for (const i of a.enfants) {
      const p = profils[i]!;
      const nbRepas = jours.get(a)!.get(i)!.length;
      if (nbRepas === 0) continue;
      let portionG = 0;
      for (const { ligne, ingredient } of resolution.lignes) {
        const q = quantiteParPortion(ingredient, ligne.g, a.recette, p.tranche);
        portionG += q;
        totaux.set(ingredient.id, (totaux.get(ingredient.id) ?? 0) + q * nbRepas);
      }
      const notes = [a.recette.ages[p.tranche]?.note];
      const mg = MATIERE_GRASSE_AJOUTEE_G[p.tranche];
      const dejaGras = a.recette.matiereGrasseIncluse
        || resolution.lignes.some(({ ingredient }) => ingredient.categorie === 'matiere-grasse');
      if (a.type === 'dejeuner' && mg && !dejaGras) {
        const huile = [INGREDIENT_MATIERE_GRASSE, ...(ctx.catalogue.ingredients.get(INGREDIENT_MATIERE_GRASSE)?.substituts ?? [])]
          .map((id) => ctx.catalogue.ingredients.get(id))
          .find((ing): ing is Ingredient => !!ing && ingredientAutorise(ing, [p], ctx.mois));
        if (huile) {
          matiereGrasse.set(huile.id, (matiereGrasse.get(huile.id) ?? 0) + mg * nbRepas);
          notes.push(`Ajouter ${mg} ml d'${huile.nom.toLowerCase()} au moment de servir.`);
        }
      }
      parts.push({
        enfant: p.index, prenom: p.prenom, tranche: p.tranche, texture: textureDe(a.recette, p.tranche),
        repas: nbRepas, portionG: Math.round(portionG), note: notes.filter(Boolean).join(' ') || undefined,
      });
    }
    if (!parts.length) continue;

    // Temps actifs : base pour 4 portions de référence, croissance sous-linéaire avec le volume.
    const reference = a.recette.ingredients.reduce((s, l) => s + l.g, 0);
    const total = [...totaux.values()].reduce((s, g) => s + g, 0);
    const volume = total / (4 * reference);
    const echelle = Math.min(2.5, Math.max(0.6, 1 + 0.5 * (volume - 1)));
    const textures = new Set(parts.map((p) => p.texture)).size;
    travaux.push({
      recetteId: a.recette.id,
      nom: a.recette.nom,
      preparationMin: Math.round(a.recette.preparationMin * echelle),
      finitionMin: Math.round(a.recette.finitionMin * echelle + 2 * (textures - 1)),
      mixage: parts.some((p) => TEXTURES_MIXEES.has(p.texture)),
      variantes: variantesPossibles(a.recette, ctx.equipement),
    });

    recettes.push({
      recette: a.recette,
      type: a.type,
      variante: a.recette.cuissons[0]!,
      appareil: null,
      ingredients: resolution.lignes.map(({ ingredient }) => ({
        id: ingredient.id, nom: ingredient.nom, g: Math.round((totaux.get(ingredient.id) ?? 0) * 10) / 10,
      })),
      substitutions: resolution.substitutions,
      parts,
    });
  }

  // Les plats des autres enfants peuvent contenir l'allergène : on le signale pour éviter les mélanges.
  for (const p of profils) {
    if (!p.allergenesExclus.size) continue;
    const risques = recettes.filter((r) => !r.parts.some((x) => x.enfant === p.index)
      && r.ingredients.some((i) => ctx.catalogue.ingredients.get(i.id)?.allergenes?.some((a) => p.allergenesExclus.has(a))));
    if (risques.length) {
      avertissements.push(`Allergie de ${nomEnfant(p)} : ces plats, prévus pour un autre enfant, contiennent un allergène à éviter : ${risques.map((r) => r.recette.nom).join(', ')}. Utilisez des ustensiles et des boîtes séparés.`);
    }
  }

  const misesEnPlace = miseEnPlaceGroupee(recettes, travaux, ctx);
  const { planning, choix } = planifier(travaux, demande.dureeMaxMin, misesEnPlace, demande.cuisiniers ?? 1);
  for (const r of recettes) {
    const c = choix.get(r.recette.id)!;
    r.variante = c.variante;
    r.appareil = c.appareil;
  }
  const rangements = rangement(affectations, jours, recettes, profils, avertissements);
  // Seul en cuisine, la session se cuisine pas à pas. Quand tous les plats ont leur fiche écrite, c'est elle qui fait
  // foi (cuissons et durée) ; sinon les gestes suivent les cuissons choisies par le planning, et sa durée.
  const pas = (demande.cuisiniers ?? 1) === 1 ? gestesDeLaSession(recettes, rangements, ctx) : null;
  const ecrite = !!pas && !pas.auto.length;
  if (pas && ecrite) {
    for (const r of recettes) {
      const methode = pas.methodes[r.recette.id];
      const v = variantesPossibles(r.recette, ctx.equipement).find((x) => x.variante.methode === methode);
      if (v) { r.variante = v.variante; r.appareil = v.appareils[0] ?? null; }
    }
  }
  const dureeMin = ecrite ? prevoir(pas).dureeMin : planning.dureeTotaleMin;
  detaillerTaches(planning.taches, recettes, misesEnPlace, rangements, ctx);

  return {
    recettes,
    misesEnPlace,
    courses: listeDeCourses(recettes, matiereGrasse, ctx),
    planning,
    rangement: rangements,
    avertissements,
    pas,
    dureeMin,
    tientDansLeTemps: dureeMin <= demande.dureeMaxMin,
  };
}

/**
 * Regroupe la préparation des ingrédients frais communs à plusieurs recettes : on épluche et on coupe
 * une seule fois, et le temps de préparation de chaque recette diminue d'autant.
 */
function miseEnPlaceGroupee(recettes: RecetteRetenue[], travaux: Travail[], ctx: Contexte): MiseEnPlaceGroupee[] {
  const parIngredient = new Map<string, { ing: Ingredient; brutG: number; recettes: { id: string; brutG: number }[] }>();
  for (const r of recettes) {
    for (const { id, g } of r.ingredients) {
      const ing = ctx.catalogue.ingredients.get(id)!;
      if (g <= 0 || !miseEnPlaceDe(ing, estSurgele(ing, ctx.mois))) continue;
      const brutG = g / (ing.rendement ?? 1);
      const entree = parIngredient.get(id) ?? { ing, brutG: 0, recettes: [] };
      entree.brutG += brutG;
      entree.recettes.push({ id: r.recette.id, brutG });
      parIngredient.set(id, entree);
    }
  }

  const groupes: MiseEnPlaceGroupee[] = [];
  const economies = new Map<string, number>();
  for (const [id, { ing, brutG, recettes: liste }] of parIngredient) {
    if (liste.length < 2) continue;
    const mep = miseEnPlaceDe(ing, false)!;
    const minutes = Math.round(MISE_EN_PLACE_FIXE_MIN + (mep.minParKg * brutG) / 1000);
    let separe = 0;
    for (const r of liste) {
      const part = MISE_EN_PLACE_FIXE_MIN + (mep.minParKg * r.brutG) / 1000;
      separe += part;
      economies.set(r.id, (economies.get(r.id) ?? 0) + part);
      const travail = travaux.find((t) => t.recetteId === r.id)!;
      (travail.misesEnPlace ??= []).push(id);
    }
    groupes.push({
      ingredientId: id, nom: ing.nom, quantiteG: Math.round(brutG), minutes, gainMin: Math.round(separe - minutes),
      consigne: mep.consigne, recettes: liste.map((r) => r.id),
    });
  }
  // Ce qui est préparé en commun sort du temps de préparation de chaque recette (il en reste au moins 30 %).
  for (const travail of travaux) {
    const economie = economies.get(travail.recetteId);
    if (economie) travail.preparationMin = Math.max(Math.round(travail.preparationMin * 0.3), Math.round(travail.preparationMin - economie));
  }
  return groupes.sort((a, b) => b.quantiteG - a.quantiteG);
}

function listeDeCourses(recettes: RecetteRetenue[], matiereGrasse: Map<string, number>, ctx: Contexte): LigneCourse[] {
  const { catalogue } = ctx;
  const lignes = new Map<string, { net: number; recettes: Set<string> }>();
  const ajouter = (id: string, g: number, recette: string) => {
    const l = lignes.get(id) ?? { net: 0, recettes: new Set<string>() };
    l.net += g;
    l.recettes.add(recette);
    lignes.set(id, l);
  };
  for (const r of recettes) for (const i of r.ingredients) ajouter(i.id, i.g, r.recette.nom);
  for (const [id, g] of matiereGrasse) ajouter(id, g, 'Au moment de servir');

  const courses: LigneCourse[] = [];
  for (const [id, { net, recettes: noms }] of lignes) {
    const ing = catalogue.ingredients.get(id)!;
    const brut = net / (ing.rendement ?? 1);
    const unite = ing.unite ?? 'g';
    const quantite = unite === 'piece' ? brut / ing.gParPiece! : brut;
    const surgele = horsSaison(ing, ctx.mois);
    courses.push({
      id, nom: surgele ? `${ing.nom} (surgelé)` : ing.nom, rayon: surgele ? 'surgeles' : ing.rayon, unite,
      placard: !!ing.placard, surgele,
      quantite: arrondir(quantite, unite), recettes: [...noms],
    });
  }
  const ordreRayons = ['fruits-legumes', 'boucherie-poisson', 'cremerie', 'surgeles', 'epicerie'];
  return courses.sort((a, b) => ordreRayons.indexOf(a.rayon) - ordreRayons.indexOf(b.rayon) || a.nom.localeCompare(b.nom, 'fr'));
}

function rangement(
  affectations: Affectation[], jours: Map<Affectation, Map<number, number[]>>, recettes: RecetteRetenue[],
  profils: ProfilEnfant[], avertissements: string[],
): Rangement[] {
  const resultat: Rangement[] = [];
  for (const a of affectations) {
    const retenue = recettes.find((r) => r.recette === a.recette);
    if (!retenue) continue;
    for (const [i, liste] of jours.get(a)!) {
      if (!liste.length) continue;
      const p = profils[i]!;
      const { frigoJours, congelMois } = conservationPour(a.recette, p.ageMois);
      const part = retenue.parts.find((x) => x.enfant === p.index)!;
      const frigo = liste.filter((j) => j <= frigoJours).length;
      const congelateur = liste.length - frigo;
      if (congelateur > 0 && congelMois === 0) {
        avertissements.push(`${a.recette.nom} ne se congèle pas : ${congelateur} portion(s) de ${nomEnfant(p)} seraient à manger au-delà de ${frigoJours} jour(s). Préparez-les plus tard ou choisissez une autre recette.`);
      }
      resultat.push({
        recetteId: a.recette.id, nom: a.recette.nom, type: a.type, jours: liste, enfant: p.index, prenom: p.prenom, texture: part.texture,
        portionG: part.portionG, frigo, congelateur, frigoJours, congelMois,
      });
    }
  }
  return resultat;
}
