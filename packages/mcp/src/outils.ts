// Ce que fait le serveur MCP de Mon Petit Batch, sans dépendre de Cloudflare ni du protocole :
// composer une session, chercher des recettes, détailler une recette, lister les sessions toutes prêtes.
// Les réponses sont en Markdown, en français, avec un lien qui ouvre la même session dans l'appli.

import {
  ALLERGENES, APPAREILS, catalogueDepuisDonnees, genererSession, menuDeLaSession, MIXAGE, profilsDesEnfants, raisonInadaptee,
  servitPour, trancheDeLAge, TYPES_REPAS, type Allergene, type DemandeSession, type Equipement, type LigneCourse, type Methode, type Rayon,
  type Recette, type Ressource, type Session, type Texture, type TypeRepas,
} from '@batchcooking/engine';
import { ANGLES, CATEGORIES } from '../../site/src/seo/angles.ts';
import donnees from './donnees.json' with { type: 'json' };

export const SITE = 'https://monpetitbatch.fr';
export const catalogue = catalogueDepuisDonnees(donnees.ingredients as never, donnees.recettes as never, donnees.gestes as never);

export const PRESENTATION = 'Mon Petit Batch compose des sessions de batch cooking pour les bébés et les enfants de 4 mois à 6 ans : '
  + 'un menu équilibré, les textures et portions de chaque âge (plusieurs enfants d’âges différents dans la même session), '
  + 'la liste de courses par rayon et le déroulé minuté, selon les appareils, le temps disponible et la saison. '
  + `Le site ${SITE} est gratuit, sans compte et sans publicité. Il ne remplace pas un avis médical.`;

// ---------- Libellés (les mêmes que sur le site) ----------

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const TEXTURE: Record<Texture, string> = {
  lisse: 'lisse', 'mixe-epais': 'mixé épais', ecrase: 'écrasé', 'morceaux-fondants': 'petits morceaux fondants', morceaux: 'en morceaux',
};
const RAYON: Record<Rayon, string> = {
  'fruits-legumes': 'Fruits et légumes', 'boucherie-poisson': 'Boucherie et poissonnerie', cremerie: 'Crèmerie', surgeles: 'Surgelés', epicerie: 'Épicerie',
};
const REPAS: Record<TypeRepas, string> = { dejeuner: 'Déjeuner', dessert: 'Dessert', gouter: 'Goûter' };
const METHODE: Record<Methode, string> = {
  vapeur: 'à la vapeur', casserole: 'à la casserole', poele: 'à la poêle', four: 'au four', airfryer: 'à l’airfryer',
  'micro-ondes': 'au micro-ondes', autocuiseur: 'à l’autocuiseur', 'sans-cuisson': 'sans cuisson',
};
const LANCER: Record<Ressource, string> = {
  vous: 'Préparer', plaques: 'Sur le feu', four: 'Au four', 'micro-ondes': 'Au micro-ondes', 'cuiseur-vapeur': 'À la vapeur',
  airfryer: 'À l’airfryer', autocuiseur: 'À l’autocuiseur', 'robot-cuiseur': 'Au robot cuiseur', 'robot-bebe': 'Au robot bébé',
};
export const EQUIPEMENTS = [...APPAREILS, ...MIXAGE] as const;
const PAR_DEFAUT: Equipement[] = ['plaques', 'four', 'micro-ondes', 'mixeur-plongeant'];

const age = (m: number) => (m < 12 ? `${m} mois` : m % 12 === 0 ? `${m / 12} an${m >= 24 ? 's' : ''}` : m % 12 === 6 ? `${Math.floor(m / 12)} an${m >= 24 ? 's' : ''} ½` : `${m} mois`);
const duree = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')}`);
const horloge = (min: number) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, '0')}`;
const pluriel = (n: number, un: string, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;
const nomCourt = (nom: string) => nom.replace(/\s*\(.*\)\s*/, '').trim();
const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
function quantite(l: LigneCourse): string {
  const n = (q: number, d = 0) => q.toLocaleString('fr-FR', { maximumFractionDigits: d });
  if (l.unite === 'piece') return n(l.quantite);
  if (l.quantite < 1) return 'une pincée';
  if (l.unite === 'ml') return l.quantite >= 1000 ? `${n(l.quantite / 1000, 1)} L` : `${n(l.quantite)} ml`;
  return l.quantite >= 1000 ? `${n(l.quantite / 1000, 1)} kg` : `${n(l.quantite)} g`;
}

// ---------- Aliments refusés, en clair ----------

/** « épinards », « Poisson » → identifiants d'ingrédients du catalogue. Renvoie aussi les mots non reconnus. */
export function aliments(mots: string[]): { ids: string[]; inconnus: string[] } {
  const ids = new Set<string>();
  const inconnus: string[] = [];
  // Mot à mot, sans accents ni pluriel : « Épinards » retrouve « Épinards hachés surgelés » (id « epinards »).
  const forme = (x: string) => sansAccents(x).replace(/[-_]/g, ' ').split(/\s+/).filter(Boolean).map((w) => w.replace(/[sx]$/, '')).join(' ');
  for (const mot of mots) {
    const m = forme(mot);
    if (!m) continue;
    const trouves = [...catalogue.ingredients.values()].filter((i) => {
      const nom = forme(nomCourt(i.nom));
      return forme(i.id) === m || nom === m || nom.startsWith(`${m} `) || forme(i.famille).startsWith(m);
    });
    if (trouves.length) trouves.forEach((i) => ids.add(i.id)); else inconnus.push(mot);
  }
  return { ids: [...ids], inconnus };
}

// ---------- Composer une session ----------

export interface Famille {
  enfants: { age_mois: number; allergies?: Allergene[]; sans?: string[] }[];
  dejeuners?: number;
  desserts?: number;
  gouters?: number;
  duree_max_min?: number;
  appareils?: Equipement[];
  cuisiniers?: number;
  mois?: number;
  vegetarien?: boolean;
}

export function demandeDe(f: Famille, maintenant = new Date()): { demande: DemandeSession; inconnus: string[] } {
  const inconnus: string[] = [];
  const enfants = f.enfants.map((e) => {
    const sans = aliments(e.sans ?? []);
    inconnus.push(...sans.inconnus);
    return { ageMois: e.age_mois, exclusions: { ingredients: sans.ids, allergenes: e.allergies ?? [] } };
  });
  return {
    demande: {
      enfants,
      equipement: f.appareils?.length ? f.appareils : PAR_DEFAUT,
      repas: { dejeuner: f.dejeuners ?? 4, dessert: f.desserts ?? 4, gouter: f.gouters ?? 0 },
      dureeMaxMin: f.duree_max_min ?? 150,
      cuisiniers: f.cuisiniers ?? 1,
      mois: f.mois ?? maintenant.getMonth() + 1,
      graine: 1,
      foyer: { regimes: f.vegetarien ? ['vegetarien'] : [] },
    },
    inconnus: [...new Set(inconnus)],
  };
}

function base64url(texte: string): string {
  let binaire = '';
  for (const o of new TextEncoder().encode(texte)) binaire += String.fromCharCode(o);
  return btoa(binaire).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Lien qui ouvre la même session dans l'appli. Même format que les liens partagés du site
 * (`packages/site/src/etat.ts`) ; aucun prénom n'y figure.
 */
export function lienAppli(d: DemandeSession, session: Session, ecran = 'menu'): string {
  const config = {
    enfants: d.enfants.map((e) => ({
      prenom: '',
      ageMois: e.ageMois,
      refus: (e.exclusions?.ingredients ?? []).map((id) => ({ cle: `i:${id}`, mode: 'banni' })),
      allergenes: e.exclusions?.allergenes ?? [],
    })),
    equipement: d.equipement,
    repas: { dejeuner: d.repas.dejeuner ?? 0, dessert: d.repas.dessert ?? 0, gouter: d.repas.gouter ?? 0 },
    dureeMin: d.dureeMaxMin,
    cuisiniers: d.cuisiniers ?? 1,
    nomsCuisiniers: ['', ''],
    jour: 0,
    mois: d.mois,
    regimes: d.foyer?.regimes ?? [],
    graine: d.graine ?? 1,
    exclues: [],
    menu: menuDeLaSession(session).filter((p) => p.id).map((p) => `${p.type}|${p.id}|${p.enfants.join('')}`),
  };
  return `${SITE}/#e=${ecran}&c=${base64url(JSON.stringify(config))}`;
}

export function composerSession(f: Famille, maintenant = new Date()): string {
  const { demande, inconnus } = demandeDe(f, maintenant);
  const session = genererSession(demande, catalogue);
  const ages = demande.enfants.map((e) => age(e.ageMois));
  const boites = session.rangement.reduce((s, r) => s + r.frigo + r.congelateur, 0);
  const frigo = session.rangement.reduce((s, r) => s + r.frigo, 0);
  const l: string[] = [];
  l.push(`# Session de batch cooking : ${pluriel(ages.length, 'enfant')} (${ages.join(', ')}), ${MOIS[demande.mois - 1]}`);
  l.push('', `${pluriel(session.recettes.length, 'plat')}, ${pluriel(boites, 'boîte')}, environ ${duree(session.dureeMin)} en cuisine, ${demande.cuisiniers === 2 ? 'à deux' : 'une personne'}.`);

  l.push('', '## Menu');
  for (const r of session.recettes) {
    const fois = Math.max(...r.parts.map((p) => p.repas));
    const parts = r.parts.map((p) => `${age(demande.enfants[p.enfant]!.ageMois)} : ${p.repas} × ${p.portionG} g, ${TEXTURE[p.texture]}`).join(' ; ');
    l.push(`- **${REPAS[r.type]}${fois > 1 ? ` (${fois} fois)` : ''} — ${r.recette.nom}**, ${METHODE[r.variante.methode]}. ${parts}.`);
  }

  l.push('', '## Courses');
  const parRayon = new Map<string, LigneCourse[]>();
  for (const c of session.courses) {
    const cle = c.placard ? 'À vérifier dans le placard' : RAYON[c.rayon];
    parRayon.set(cle, [...(parRayon.get(cle) ?? []), c]);
  }
  for (const [rayon, lignes] of [...parRayon].sort((a, b) => Number(a[0].startsWith('À vérifier')) - Number(b[0].startsWith('À vérifier')))) {
    l.push(`### ${rayon}`, ...lignes.map((c) => `- ${nomCourt(c.nom)} : ${quantite(c)}${c.surgele ? ' (surgelé)' : ''}`));
  }

  l.push('', '## Déroulé, temps forts');
  const nom = (id: string) => session.recettes.find((r) => r.recette.id === id)?.recette.nom ?? id;
  const temps: [number, string][] = [];
  let portions = false;
  for (const t of session.planning.taches) {
    if (t.type === 'mise-en-place') {
      const m = session.misesEnPlace.find((x) => x.ingredientId === t.ingredientId);
      if (m) temps.push([t.debutMin, `${m.consigne} en une fois : ${nomCourt(m.nom).toLowerCase()}, pour ${pluriel(m.recettes.length, 'plat')}.`]);
    } else if (t.type === 'cuisson') {
      temps.push([t.debutMin, `${LANCER[t.ressource]} : ${nom(t.recetteId)}.`]);
    } else if (t.type === 'finition' && !portions) {
      portions = true;
      temps.push([t.debutMin, 'Portionner plat par plat, selon la texture de chaque âge.']);
    } else if (t.type === 'rangement') {
      temps.push([t.debutMin, `Refroidir, étiqueter et ranger : ${pluriel(frigo, 'boîte')} au frigo, ${boites - frigo} au congélateur.`]);
    }
  }
  l.push(...temps.sort((a, b) => a[0] - b[0]).map(([t, x]) => `- ${horloge(t)} — ${x}`));

  const remarques = [...session.avertissements, ...(inconnus.length ? [`Aliments non reconnus, donc non exclus : ${inconnus.join(', ')}. Vérifiez dans l’appli.`] : [])];
  if (remarques.length) l.push('', '## À savoir', ...remarques.map((x) => `- ${x}`));

  l.push('', '## Ouvrir dans Mon Petit Batch');
  l.push(`[Ouvrir cette session](${lienAppli(demande, session)}) : changer un plat, cocher les courses, imprimer la liste et les étiquettes, suivre le déroulé minuté. Gratuit, sans compte.`);
  l.push('', 'Repères d’âge, de conservation et de quantité de viande de Santé publique France. Ne remplace pas un avis médical ; en cas d’allergie, vérifier les étiquettes.');
  return l.join('\n');
}

// ---------- Chercher des recettes ----------

export interface Recherche {
  age_mois: number;
  type?: TypeRepas;
  mois?: number;
  texte?: string;
  sans?: string[];
  allergies?: Allergene[];
  appareils?: Equipement[];
}

export function chercherRecettes(r: Recherche, maintenant = new Date()): string {
  const mois = r.mois ?? maintenant.getMonth() + 1;
  const sans = aliments(r.sans ?? []);
  const demande: DemandeSession = {
    enfants: [{ ageMois: r.age_mois, exclusions: { ingredients: sans.ids, allergenes: r.allergies ?? [] } }],
    equipement: r.appareils?.length ? r.appareils : [...EQUIPEMENTS], repas: {}, dureeMaxMin: 600, mois,
  };
  const [profil] = profilsDesEnfants(demande);
  if (!profil) return `Aucune recette avant 4 mois : à cet âge, l’enfant ne boit que du lait.`;
  const ctx = { catalogue, mois, equipement: new Set(demande.equipement) };
  const texte = sansAccents(r.texte ?? '');
  const trouvees = catalogue.recettes.filter((x) => (!r.type || servitPour(x, r.type))
    && (!texte || sansAccents(x.nom).includes(texte))
    && raisonInadaptee(x, profil, ctx) === null);
  if (!trouvees.length) return 'Aucune recette ne correspond. Essayez sans filtre de texte, ou un autre mois.';
  const l = [`# ${pluriel(trouvees.length, 'recette')} pour ${age(r.age_mois)}, en ${MOIS[mois - 1]}${r.type ? ` (${REPAS[r.type].toLowerCase()})` : ''}`, ''];
  l.push(...trouvees.slice(0, 25).map((x) => `- \`${x.id}\` — ${x.nom} (${REPAS[x.type].toLowerCase()})`));
  if (trouvees.length > 25) l.push(`- … et ${trouvees.length - 25} autres : précisez le texte ou le type.`);
  if (sans.inconnus.length) l.push('', `Aliments non reconnus, donc non exclus : ${sans.inconnus.join(', ')}.`);
  l.push('', 'Détail d’une recette : outil `recette` avec son identifiant. Composer une session complète : `composer_session`.');
  return l.join('\n');
}

// ---------- Une recette ----------

export function recette(id: string, ageMois?: number): string {
  const r: Recette | undefined = catalogue.recettes.find((x) => x.id === id);
  if (!r) return `Recette inconnue : « ${id} ». Utilisez \`chercher_recettes\` pour trouver un identifiant.`;
  const l = [`# ${r.nom}`, '', `${REPAS[r.type]}. Âges : ${Object.keys(r.ages).join(', ').replace(/m(\d+)-(\d+)/g, '$1 à $2 mois').replace('m36+', '3 ans et plus')}.`];
  if (ageMois !== undefined) {
    const tranche = trancheDeLAge(ageMois);
    const decl = tranche ? r.ages[tranche] : undefined;
    if (!tranche || !decl) l.push('', `Cette recette n’est pas proposée à ${age(ageMois)}.`);
    else {
      const s = genererSession({ enfants: [{ ageMois }], equipement: [...EQUIPEMENTS], repas: { [r.type]: 1 }, dureeMaxMin: 600, mois: 1,
        menu: [{ type: r.type, id: r.id, enfants: [0] }] }, catalogue);
      const p = s.recettes[0]?.parts[0];
      if (p) l.push('', `À ${age(ageMois)} : une portion de ${p.portionG} g, ${TEXTURE[p.texture]}.${p.note ? ` ${p.note}` : ''}`);
    }
  }
  l.push('', '## Ingrédients (une portion de référence, 12 à 24 mois)');
  l.push(...r.ingredients.map((i) => `- ${nomCourt(catalogue.ingredients.get(i.id)?.nom ?? i.id)} : ${i.g < 1 ? 'une pincée' : `${i.g} g`}${i.secondaire ? ' (facultatif ou remplaçable)' : ''}`));
  l.push('', '## Cuissons possibles', ...r.cuissons.map((c) => `- ${METHODE[c.methode]}, ${c.cuissonMin} min : ${c.consigne}`));
  l.push('', '## Étapes', ...r.etapes.map((e, i) => `${i + 1}. ${e}`));
  l.push('', `Se garde ${pluriel(r.conservation.frigoJours, 'jour')} au frigo${r.conservation.congelMois ? ` et ${r.conservation.congelMois} mois au congélateur` : ', ne se congèle pas'}.`);
  l.push('', `Pour l’intégrer à une session et obtenir les courses : ${SITE}/ ou l’outil \`composer_session\`.`);
  return l.join('\n');
}

// ---------- Sessions toutes prêtes ----------

export function sessionsToutesPretes(): string {
  const l = ['# Sessions toutes prêtes de Mon Petit Batch', '', 'Chacune est une page complète (menu, courses, déroulé) et s’adapte ensuite à la famille.'];
  for (const k of CATEGORIES) {
    const liste = ANGLES.filter((a) => a.categorie === k.id);
    if (liste.length) l.push('', `## ${k.titre}`, ...liste.map((a) => `- [${a.titre}](${SITE}/sessions/${a.slug}/)`));
  }
  return l.join('\n');
}

export const TYPES = TYPES_REPAS;
export const ALLERGIES = ALLERGENES;
