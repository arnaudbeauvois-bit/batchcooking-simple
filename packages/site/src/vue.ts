// Mise en mots d'une session : jours, plats dans l'ordre de la semaine, énumérations.

import type { RecetteRetenue, Session, TypeRepas } from '@batchcooking/engine';
import { LIBELLE_ALLERGENE, LIBELLE_REPAS, libelleAliment, nomCourt, OPTIONS_AGE } from './donnees.ts';
import type { Config, EnfantUI } from './etat.ts';
import { pluriel } from './format.ts';

export const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const LETTRES = ['Aucun', 'Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix', 'Onze', 'Douze',
  'Treize', 'Quatorze', 'Quinze', 'Seize', 'Dix-sept', 'Dix-huit', 'Dix-neuf', 'Vingt'];
export const enLettres = (n: number) => LETTRES[n] ?? String(n);
export const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** « a, b et c » */
export function enumerer(mots: string[], lien = 'et'): string {
  return mots.length < 2 ? mots.join('') : `${mots.slice(0, -1).join(', ')} ${lien} ${mots.at(-1)}`;
}

/** Jour de la semaine du j-ième jour après la session (1 = lendemain). */
export const jourDe = (config: Config, j: number) => `${JOURS[(config.jour + j) % 7]}${j > 7 ? ' suivant' : ''}`;

export const prenomDe = (config: Config, i: number) => config.enfants[i]?.prenom.trim() || `Enfant ${i + 1}`;
export const libelleAge = (mois: number) => OPTIONS_AGE.findLast((o) => o.mois <= mois)?.libelle ?? OPTIONS_AGE[0]!.libelle;

/** « Léo », ou « un enfant de 2 ans » tant qu'il n'a pas de prénom. */
export function nommer(e: EnfantUI): string {
  if (e.prenom.trim()) return e.prenom.trim();
  const age = libelleAge(e.ageMois);
  return `${e.ageMois < 24 ? 'un bébé' : 'un enfant'} de ${age.charAt(0).toLowerCase()}${age.slice(1)}`;
}

const de = (mot: string) => (/^([aeiouyàâéèêëîïôùûœæ]|huile|herbe)/i.test(mot) ? `d'${mot}` : `de ${mot}`);

/** « jamais d'arachide ni de poivron », ou null si la famille mange de tout. */
export function jamaisEnMots(c: Config): string | null {
  const mots = new Set<string>();
  for (const e of c.enfants) {
    for (const a of e.allergenes) mots.add(LIBELLE_ALLERGENE[a].toLowerCase());
    for (const r of e.refus) if (r.mode === 'banni') mots.add(nomCourt(libelleAliment(r.cle)).toLowerCase().replace(/^tous les poissons$/, 'poisson'));
  }
  if (c.regimes.includes('vegetarien')) { mots.add('viande'); mots.add('poisson'); } else if (c.regimes.includes('sans-porc')) mots.add('porc');
  if (c.regimes.includes('sans-gluten')) mots.add('gluten');
  if (c.regimes.includes('sans-lactose')) mots.add('lait de vache');
  if (!mots.size) return null;
  const liste = [...mots].map(de);
  const vus = liste.length > 4 ? [...liste.slice(0, 3), `de ${liste.length - 3} autres aliments`] : liste;
  return `Jamais ${enumerer(vus, 'ni')}`;
}

/** « 4 déjeuners et 3 goûters » */
export function repasEnMots(repas: Record<TypeRepas, number>): string {
  const mots = (Object.keys(LIBELLE_REPAS) as TypeRepas[]).filter((t) => repas[t] > 0)
    .map((t) => pluriel(repas[t], LIBELLE_REPAS[t].un.toLowerCase(), LIBELLE_REPAS[t].plusieurs.toLowerCase()));
  return enumerer(mots);
}

export interface Plat { r: RecetteRetenue; jours: number[]; quand: string }

/** « Lundi midi », « Goûter de lundi et mardi », « Du lundi au jeudi, le midi » */
function quandEnMots(config: Config, type: TypeRepas, jours: number[]): string {
  const { un, plusieurs } = LIBELLE_REPAS[type];
  const midi = type === 'dejeuner';
  const n = jours.length;
  if (!n) return un;
  const nom = (j: number) => jourDe(config, j);
  if (n > 2 && jours[n - 1]! - jours[0]! === n - 1) {
    const plage = `u ${nom(jours[0]!)} au ${nom(jours[n - 1]!)}`;
    return midi ? `D${plage}, le midi` : `${un} d${plage}`;
  }
  if (n > 3) return midi ? `${n} midis dans la semaine` : `${n} ${plusieurs.toLowerCase()} dans la semaine`;
  const liste = enumerer(jours.map(nom));
  return midi ? `${majuscule(liste)} midi` : `${un} de ${liste}`;
}

/** Les plats dans l'ordre où ils seront mangés. */
export function platsParJour(session: Session, config: Config): Plat[] {
  const ordre: TypeRepas[] = ['dejeuner', 'dessert', 'gouter'];
  return session.recettes.map((r) => {
    const jours = [...new Set(session.rangement.filter((x) => x.recetteId === r.recette.id && x.type === r.type).flatMap((x) => x.jours))].sort((a, b) => a - b);
    return { r, jours, quand: quandEnMots(config, r.type, jours) };
  }).sort((a, b) => (a.jours[0] ?? 99) - (b.jours[0] ?? 99) || ordre.indexOf(a.r.type) - ordre.indexOf(b.r.type));
}

export const nombreDeBoites = (session: Session) => session.recettes.reduce((n, r) => n + r.parts.reduce((m, p) => m + p.repas, 0), 0);
