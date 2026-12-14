// Ordonnancement de la session : une à trois personnes en cuisine, des appareils avec une capacité,
// un seul mixeur. Heuristique : les préparations s'enchaînent en commençant par les cuissons les plus
// longues, chaque tâche va à la personne libre la première, chaque cuisson part sur l'appareil qui la
// termine le plus tôt, puis les finitions suivent dans l'ordre où les plats sont prêts.

import { CAPACITE_APPAREIL, METHODES_SOUS_SURVEILLANCE, tempsRangementMin } from './regles.ts';
import type { VariantePossible } from './eligibilite.ts';
import type { Appareil, MiseEnPlaceGroupee, Planning, Tache, VarianteCuisson } from './types.ts';

export interface Travail {
  recetteId: string;
  nom: string;
  preparationMin: number;
  finitionMin: number;
  variantes: VariantePossible[];
  /** Ingrédients préparés en commun avec d'autres recettes (mise en place groupée). */
  misesEnPlace?: string[];
  /** La finition utilise le mixeur (textures lisses ou mixées). */
  mixage?: boolean;
}

export interface ChoixCuisson {
  variante: VarianteCuisson;
  appareil: Appareil | null;
}

interface Reservation { debut: number; fin: number; unites: number }

class Agenda {
  private reservations = new Map<Appareil, Reservation[]>();

  private occupation(appareil: Appareil, debut: number, fin: number): number {
    const liste = this.reservations.get(appareil) ?? [];
    // Le maximum d'occupation sur [debut, fin) est atteint à debut ou au début d'une réservation.
    const instants = [debut, ...liste.map((r) => r.debut).filter((t) => t > debut && t < fin)];
    let max = 0;
    for (const t of instants) {
      const n = liste.filter((r) => r.debut <= t && t < r.fin).reduce((s, r) => s + r.unites, 0);
      max = Math.max(max, n);
    }
    return max;
  }

  premierCreneau(appareil: Appareil, aPartirDe: number, duree: number, unites: number): number {
    const capacite = CAPACITE_APPAREIL[appareil];
    const fins = (this.reservations.get(appareil) ?? []).map((r) => r.fin).filter((t) => t > aPartirDe);
    for (const t of [aPartirDe, ...fins.sort((a, b) => a - b)]) {
      if (this.occupation(appareil, t, t + Math.max(duree, 1)) + unites <= capacite) return t;
    }
    return Infinity;
  }

  reserver(appareil: Appareil, debut: number, fin: number, unites: number): void {
    const liste = this.reservations.get(appareil) ?? [];
    liste.push({ debut, fin, unites });
    this.reservations.set(appareil, liste);
  }
}

export function planifier(
  travaux: Travail[], dureeMaxMin: number, groupes: MiseEnPlaceGroupee[] = [], cuisiniers = 1,
): { planning: Planning; choix: Map<string, ChoixCuisson> } {
  const taches: Tache[] = [];
  const choix = new Map<string, ChoixCuisson>();
  const agenda = new Agenda();
  const nb = Math.min(3, Math.max(1, Math.round(cuisiniers)));
  const libres = Array.from({ length: nb }, () => 0);
  let mixeurLibre = 0;

  /** Personne qui peut commencer le plus tôt une tâche disponible à partir de `des`. */
  const personne = (des = 0) => {
    let meilleure = 0;
    for (let c = 1; c < nb; c++) if (Math.max(libres[c]!, des) < Math.max(libres[meilleure]!, des)) meilleure = c;
    return { c: meilleure, debut: Math.max(libres[meilleure]!, des) };
  };

  // Les cuissons les plus longues d'abord, pour lancer tôt ce qui prend du temps.
  const dureeMin = (t: Travail) => Math.min(...t.variantes.map((v) => v.variante.cuissonMin));
  const ordre = [...travaux].sort((a, b) => dureeMin(b) - dureeMin(a));

  const finitions: { travail: Travail; pret: number }[] = [];
  const pretes = new Map<string, number>();
  const restants = [...ordre];
  while (restants.length) {
    let travail = restants[0]!;
    // À plusieurs, plutôt que d'attendre une mise en place commune, une personne libre commence
    // une recette qui n'en dépend pas.
    if (nb > 1) {
      const libreMin = Math.min(...libres);
      const attente = (t: Travail) => (t.misesEnPlace ?? []).some((id) => (pretes.get(id) ?? Infinity) > libreMin);
      if (attente(travail) && (travail.misesEnPlace ?? []).every((id) => pretes.has(id))) {
        travail = restants.find((t) => !attente(t)) ?? travail;
      }
    }
    restants.splice(restants.indexOf(travail), 1);

    // Mise en place groupée : faite juste avant la première recette qui en a besoin.
    for (const id of travail.misesEnPlace ?? []) {
      const g = groupes.find((x) => x.ingredientId === id);
      if (!g || pretes.has(id)) continue;
      const { c, debut } = personne();
      libres[c] = debut + g.minutes;
      pretes.set(id, libres[c]!);
      taches.push({
        debutMin: debut, finMin: libres[c]!, ressource: 'vous', cuisinier: c, recetteId: '', type: 'mise-en-place',
        ingredientId: id, libelle: `Mise en place commune : ${g.nom.toLowerCase()}`,
      });
    }
    const prerequis = Math.max(0, ...(travail.misesEnPlace ?? []).map((id) => pretes.get(id) ?? 0));
    const { c, debut: debutPrep } = personne(prerequis);
    const finPrep = debutPrep + travail.preparationMin;
    libres[c] = finPrep;
    taches.push({
      debutMin: debutPrep, finMin: finPrep, ressource: 'vous', cuisinier: c, recetteId: travail.recetteId,
      type: 'preparation', libelle: `Préparer : ${travail.nom}`,
    });

    // Coût d'une variante : heure de fin, plus le temps où elle immobilise la personne en cuisine.
    let meilleur: { variante: VarianteCuisson; appareil: Appareil | null; debut: number; fin: number; cout: number } | null = null;
    for (const { variante, appareils } of travail.variantes) {
      if (appareils.length === 0) {
        if (!meilleur || finPrep < meilleur.cout) meilleur = { variante, appareil: null, debut: finPrep, fin: finPrep, cout: finPrep };
        continue;
      }
      const surveillee = METHODES_SOUS_SURVEILLANCE.has(variante.methode);
      for (const appareil of appareils) {
        const debut = agenda.premierCreneau(appareil, finPrep, variante.cuissonMin, variante.capacite ?? 1);
        const fin = debut + variante.cuissonMin;
        const cout = fin + (surveillee ? variante.cuissonMin : 0);
        if (!meilleur || cout < meilleur.cout || (cout === meilleur.cout && variante.cuissonMin < meilleur.variante.cuissonMin)) {
          meilleur = { variante, appareil, debut, fin, cout };
        }
      }
    }
    if (!meilleur || !Number.isFinite(meilleur.fin)) throw new Error(`Aucune cuisson possible pour ${travail.recetteId}`);
    choix.set(travail.recetteId, { variante: meilleur.variante, appareil: meilleur.appareil });
    if (meilleur.appareil) {
      agenda.reserver(meilleur.appareil, meilleur.debut, meilleur.fin, meilleur.variante.capacite ?? 1);
      taches.push({
        debutMin: meilleur.debut, finMin: meilleur.fin, ressource: meilleur.appareil, cuisinier: c,
        recetteId: travail.recetteId, type: 'cuisson', libelle: `Cuisson : ${travail.nom}`,
      });
    }
    // Cuisson sous surveillance : la personne reste aux fourneaux jusqu'à la fin.
    if (METHODES_SOUS_SURVEILLANCE.has(meilleur.variante.methode)) libres[c] = meilleur.fin;
    finitions.push({ travail, pret: meilleur.fin });
  }

  finitions.sort((a, b) => a.pret - b.pret);
  for (const { travail, pret } of finitions) {
    // Un seul mixeur : deux personnes ne mixent pas en même temps. Il sert pendant la première moitié
    // de la finition environ, le portionnage suit.
    const { c, debut: possible } = personne(pret);
    const debut = travail.mixage ? Math.max(possible, mixeurLibre) : possible;
    libres[c] = debut + travail.finitionMin;
    if (travail.mixage) mixeurLibre = debut + Math.ceil(travail.finitionMin / 2);
    taches.push({
      debutMin: debut, finMin: libres[c]!, ressource: 'vous', cuisinier: c, recetteId: travail.recetteId,
      type: 'finition', libelle: `${travail.mixage ? 'Mixer et portionner' : 'Portionner'} : ${travail.nom}`,
    });
  }

  // Le rangement se partage entre les personnes.
  const rangement = Math.ceil(tempsRangementMin(travaux.length) / nb);
  for (let c = 0; c < nb; c++) {
    const debut = libres[c]!;
    libres[c] = debut + rangement;
    taches.push({
      debutMin: debut, finMin: libres[c]!, ressource: 'vous', cuisinier: c, recetteId: '', type: 'rangement',
      libelle: 'Refroidir, étiqueter, ranger',
    });
  }

  taches.sort((a, b) => a.debutMin - b.debutMin || a.finMin - b.finMin);
  const dureeTotaleMin = Math.round(Math.max(...libres, ...taches.map((t) => t.finMin)));
  return { planning: { taches, cuisiniers: nb, dureeTotaleMin, tientDansLeTemps: dureeTotaleMin <= dureeMaxMin }, choix };
}
