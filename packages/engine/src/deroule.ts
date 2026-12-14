// Rédige les gestes concrets de chaque tâche du déroulé : quoi peser, quoi couper, comment cuire,
// comment mixer la part de chaque enfant, combien de portions ranger où.

import { estSurgele } from './eligibilite.ts';
import { etapesParPhase } from './etapes.ts';
import { miseEnPlaceDe } from './regles.ts';
import type {
  Ingredient, MiseEnPlaceGroupee, Rangement, RecetteRetenue, Tache, Texture,
} from './types.ts';
import type { Contexte } from './eligibilite.ts';

const GESTE_TEXTURE: Record<Texture, string> = {
  lisse: 'mixer très finement, sans aucun morceau',
  'mixe-epais': 'mixer en gardant un peu d\'épaisseur',
  ecrase: 'écraser à la fourchette',
  'morceaux-fondants': 'couper en petits morceaux fondants',
  morceaux: 'laisser en morceaux',
};
/** Du moins mixé au plus mixé : on prélève d'abord les parts en morceaux, puis on mixe le reste. */
const ORDRE_TEXTURE: Texture[] = ['morceaux', 'morceaux-fondants', 'ecrase', 'mixe-epais', 'lisse'];

const nomCourt = (nom: string) => nom.replace(/\s*\(.*\)\s*/, '').trim();
const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const nombre = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

/** Quantité lisible d'un ingrédient : « 350 g », « 1,2 kg », « 60 ml », « 1 ½ » (œufs), « 1 pincée ». */
export function quantiteIngredient(ing: Ingredient, g: number): string {
  if (ing.unite === 'piece' && ing.gParPiece) {
    const n = Math.max(0.5, Math.round((g / ing.gParPiece) * 2) / 2);
    const entier = Math.floor(n);
    return n % 1 ? `${entier ? `${entier} ` : ''}½` : `${n}`;
  }
  if (g < 1) return '1 pincée';
  if (ing.unite === 'ml') return g >= 1000 ? `${nombre(g / 1000)} L` : `${Math.round(g)} ml`;
  if (g >= 1000) return `${nombre(g / 1000)} kg`;
  return g < 20 ? `${Math.round(g)} g` : `${Math.round(g / 5) * 5} g`;
}

const pluriel = (n: number, un: string, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;

const MOTS_VIDES = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'au', 'aux', 'en', 'et', 'pave', 'filet', 'blanc', 'escalope']);

/** L'ingrédient est-il nommé dans ce texte ? (« Pavé de saumon » est cité par « le saumon ») */
function cite(ing: Ingredient, texte: string): boolean {
  const t = sansAccents(texte);
  return sansAccents(nomCourt(ing.nom)).split(/[\s'-]+/)
    .filter((m) => m.length >= 3 && !MOTS_VIDES.has(m))
    .some((m) => t.includes(m.length > 5 ? m.slice(0, m.length - 1) : m));
}

export function detaillerTaches(
  taches: Tache[], recettes: RecetteRetenue[], groupes: MiseEnPlaceGroupee[], rangement: Rangement[], ctx: Contexte,
): void {
  const parId = new Map(recettes.map((r) => [r.recette.id, r]));
  const ing = (id: string) => ctx.catalogue.ingredients.get(id)!;
  const prenom = (p: { prenom?: string; enfant: number }) => p.prenom ?? `Enfant ${p.enfant + 1}`;

  for (const t of taches) {
    if (t.type === 'mise-en-place') {
      const g = groupes.find((x) => x.ingredientId === t.ingredientId);
      if (!g) continue;
      const i = ing(g.ingredientId);
      const parts = g.recettes.map((id) => {
        const r = parId.get(id)!;
        const net = r.ingredients.find((x) => x.id === g.ingredientId)?.g ?? 0;
        return `${quantiteIngredient(i, net)} pour ${r.recette.nom}`;
      });
      t.details = [
        `${g.consigne} ${quantiteIngredient(i, g.quantiteG)} de ${nomCourt(i.nom).toLowerCase()}${(i.rendement ?? 1) < 1 ? ' (poids avant épluchage)' : ''}.`,
        `Répartir ensuite dans des bols : ${parts.join(' ; ')}.`,
      ];
      continue;
    }

    if (t.type === 'rangement') {
      const frigo = rangement.reduce((s, r) => s + r.frigo, 0);
      const congel = rangement.reduce((s, r) => s + r.congelateur, 0);
      t.details = [
        'Laisser tiédir les plats à couvert, puis les mettre au frigo ou au congélateur dans les 2 heures.',
        `Au frigo : ${pluriel(frigo, 'portion')} · au congélateur : ${pluriel(congel, 'portion')}.`,
        'Coller une étiquette sur chaque boîte (onglet Semaine).',
      ];
      continue;
    }

    const r = parId.get(t.recetteId);
    if (!r) continue;
    const phases = etapesParPhase(r.recette);

    if (t.type === 'preparation') {
      const communs = new Set(groupes.filter((g) => g.recettes.includes(r.recette.id)).map((g) => g.ingredientId));
      // Une phrase qui ne parle que d'ingrédients déjà préparés en commun ne sert plus à rien.
      const ingredients = r.ingredients.map((x) => ing(x.id));
      // Une phrase qui commence par un pronom (« Le couper en dés ») suit le sort de la précédente.
      let precedenteRetiree = false;
      const etapes = phases.preparation.filter((phrase) => {
        const cites = ingredients.filter((i) => cite(i, phrase));
        // Une consigne de sécurité n'est jamais retirée, même si le geste est déjà fait en commun.
        const securite = /ar[êe]te|noyau|p[ée]pin|allerg/i.test(phrase);
        const retiree = !securite && cites.length > 0
          ? cites.every((i) => communs.has(i.id))
          : precedenteRetiree && /^(le|la|les|l')\b/i.test(phrase);
        precedenteRetiree = retiree;
        return !retiree;
      });
      const texte = etapes.join(' ');
      const gestes: string[] = [];
      const deja: string[] = [];
      const peser: string[] = [];
      for (const { id, g } of r.ingredients) {
        if (g <= 0) continue;
        const i = ing(id);
        const q = quantiteIngredient(i, g);
        const nom = nomCourt(i.nom).toLowerCase();
        if (communs.has(id)) {
          deja.push(`${nom} (${q})`);
          continue;
        }
        const mep = miseEnPlaceDe(i, estSurgele(i, ctx.mois));
        if (mep && !cite(i, texte)) gestes.push(`${nomCourt(i.nom)} (${q}) : ${mep.consigne.toLowerCase()}.`);
        else peser.push(`${nom} ${q}`);
      }
      const changements = r.substitutions.map(({ de, vers }) => {
        const ancien = nomCourt(ing(de).nom).toLowerCase();
        return vers
          ? `Dans cette recette, mettre ${nomCourt(ing(vers).nom).toLowerCase()} à la place de : ${ancien}.`
          : `Ne pas mettre : ${ancien} (même si une étape le mentionne).`;
      });
      t.details = [
        ...changements,
        ...(peser.length ? [`Peser : ${peser.join(', ')}.`] : []),
        ...(deja.length ? [`Prendre la part déjà préparée : ${deja.join(', ')}.`] : []),
        ...gestes,
        ...etapes,
      ];
      continue;
    }

    if (t.type === 'cuisson') {
      t.details = [
        r.variante.consigne,
        ...phases.cuisson,
        ...(r.variante.cuissonMin > 0 ? [`Minuteur : ${r.variante.cuissonMin} min.`] : []),
      ];
      continue;
    }

    if (t.type === 'finition') {
      const parts = [...r.parts].sort((a, b) => ORDRE_TEXTURE.indexOf(a.texture) - ORDRE_TEXTURE.indexOf(b.texture));
      const textures = new Set(parts.map((p) => p.texture));
      const lignes = parts.map((p) => {
        const note = r.recette.ages[p.tranche]?.note;
        return `${prenom(p)} : ${pluriel(p.repas, 'portion')} de ${p.portionG} g, ${GESTE_TEXTURE[p.texture]}.${note ? ` ${note}` : ''}`;
      });
      const ranges = rangement.filter((x) => x.recetteId === r.recette.id);
      const frigo = ranges.reduce((s, x) => s + x.frigo, 0);
      const congel = ranges.reduce((s, x) => s + x.congelateur, 0);
      t.details = [
        ...phases.finition,
        ...(textures.size > 1 ? ['Prélever d\'abord les parts les moins mixées, puis mixer le reste.'] : []),
        ...lignes,
        `Mettre en boîtes : ${[frigo ? `${frigo} pour le frigo` : '', congel ? `${congel} pour le congélateur` : ''].filter(Boolean).join(', ')}.`,
      ];
    }
  }
}
