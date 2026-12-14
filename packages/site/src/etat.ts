// Configuration de la famille : conversion vers une demande du moteur, partage par URL, mémoire locale.

import {
  ALLERGENES, APPAREILS, MIXAGE, USTENSILES, type Allergene, type DemandeSession, type Equipement, type Regime,
  type TypeRepas,
} from '@batchcooking/engine';
import { catalogue, GROUPES_ALIMENTS, REGIMES } from './donnees.ts';

export type ModeRefus = 'banni' | 'reessayer';

export interface EnfantUI {
  prenom: string;
  ageMois: number;
  /** `i:<ingrédient>` ou `f:<groupe>`. */
  refus: { cle: string; mode: ModeRefus }[];
  allergenes: Allergene[];
}

export interface Config {
  enfants: EnfantUI[];
  equipement: Equipement[];
  repas: Record<TypeRepas, number>;
  dureeMin: number;
  /** Personnes en cuisine (1 ou 2) et leurs prénoms facultatifs. */
  cuisiniers: number;
  nomsCuisiniers: string[];
  mois: number;
  regimes: Regime[];
  graine: number;
  exclues: string[];
}

/** Nom affiché d'une personne en cuisine. */
export const nomCuisinier = (c: Config, i = 0) =>
  c.cuisiniers <= 1 ? 'Vous' : c.nomsCuisiniers[i]?.trim() || `Personne ${i + 1}`;

export const moisCourant = () => new Date().getMonth() + 1;

export const nouvelEnfant = (ageMois = 30): EnfantUI => ({ prenom: '', ageMois, refus: [], allergenes: [] });

export const CONFIG_DEFAUT = (): Config => ({
  enfants: [nouvelEnfant()],
  equipement: ['plaques', 'four', 'micro-ondes', 'mixeur-plongeant'],
  repas: { dejeuner: 4, dessert: 4, gouter: 0 },
  dureeMin: 150,
  cuisiniers: 1,
  nomsCuisiniers: ['', ''],
  mois: moisCourant(),
  regimes: [],
  graine: 1,
  exclues: [],
});

const idsDuGroupe = (cle: string) => {
  const familles = new Set(GROUPES_ALIMENTS.find((g) => g.cle === cle)?.familles ?? []);
  return [...catalogue.ingredients.values()].filter((i) => familles.has(i.famille)).map((i) => i.id);
};

export function versDemande(c: Config): DemandeSession {
  return {
    enfants: c.enfants.map((e) => {
      const ingredients: string[] = [];
      const familles: string[] = [];
      const evitements: string[] = [];
      for (const { cle, mode } of e.refus) {
        const [genre, id] = [cle.slice(0, 1), cle.slice(2)];
        if (genre === 'i') (mode === 'banni' ? ingredients : evitements).push(id);
        else if (mode === 'banni') familles.push(...(GROUPES_ALIMENTS.find((g) => g.cle === id)?.familles ?? []));
        else evitements.push(...idsDuGroupe(id));
      }
      return {
        prenom: e.prenom.trim() || undefined,
        ageMois: e.ageMois,
        exclusions: { ingredients, familles, allergenes: e.allergenes },
        evitements,
      };
    }),
    foyer: { regimes: c.regimes },
    equipement: c.equipement,
    repas: c.repas,
    dureeMaxMin: c.dureeMin,
    cuisiniers: c.cuisiniers,
    mois: c.mois,
    graine: c.graine,
    recettesExclues: c.exclues,
  };
}

// ---------- Sérialisation ----------

function enBase64Url(texte: string): string {
  const octets = new TextEncoder().encode(texte);
  let binaire = '';
  for (const o of octets) binaire += String.fromCharCode(o);
  return btoa(binaire).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function depuisBase64Url(code: string): string {
  const binaire = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(binaire, (c) => c.charCodeAt(0)));
}

export const encoderConfig = (c: Config) => enBase64Url(JSON.stringify(c));

const EQUIPEMENTS = new Set<string>([...APPAREILS, ...MIXAGE, ...USTENSILES]);
const entier = (v: unknown, min: number, max: number, defaut: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : defaut;

/** Relit une configuration en écartant toute valeur inattendue. */
export function nettoyerConfig(brut: unknown): Config {
  const d = CONFIG_DEFAUT();
  if (!brut || typeof brut !== 'object') return d;
  const c = brut as Partial<Config>;
  const enfants = Array.isArray(c.enfants) ? c.enfants.slice(0, 6).map((e) => ({
    prenom: typeof e?.prenom === 'string' ? e.prenom.slice(0, 30) : '',
    ageMois: entier(e?.ageMois, 0, 216, 30),
    refus: Array.isArray(e?.refus)
      ? e.refus.filter((r) => typeof r?.cle === 'string' && /^[if]:[a-z0-9-]+$/.test(r.cle))
        .map((r) => ({ cle: r.cle, mode: r.mode === 'reessayer' ? 'reessayer' as const : 'banni' as const }))
      : [],
    allergenes: Array.isArray(e?.allergenes) ? e.allergenes.filter((a) => ALLERGENES.includes(a)) : [],
  })) : d.enfants;
  return {
    enfants: enfants.length ? enfants : d.enfants,
    equipement: Array.isArray(c.equipement) ? c.equipement.filter((e) => EQUIPEMENTS.has(e)) : d.equipement,
    repas: {
      dejeuner: entier(c.repas?.dejeuner, 0, 14, d.repas.dejeuner),
      dessert: entier(c.repas?.dessert, 0, 14, d.repas.dessert),
      gouter: entier(c.repas?.gouter, 0, 14, d.repas.gouter),
    },
    dureeMin: entier(c.dureeMin, 30, 480, d.dureeMin),
    cuisiniers: entier(c.cuisiniers, 1, 2, 1),
    nomsCuisiniers: [0, 1].map((i) => (typeof c.nomsCuisiniers?.[i] === 'string' ? c.nomsCuisiniers[i]!.slice(0, 20) : '')),
    mois: entier(c.mois, 1, 12, d.mois),
    regimes: Array.isArray(c.regimes) ? c.regimes.filter((r) => REGIMES.some((x) => x.id === r)) : [],
    graine: entier(c.graine, 1, 1e6, 1),
    exclues: Array.isArray(c.exclues) ? c.exclues.filter((x) => typeof x === 'string').slice(0, 100) : [],
  };
}

const CLE_STOCKAGE = 'batchcooking:config';

/**
 * Configuration portée par le lien. Elle est dans le fragment (`#c=…`) et non dans la requête (`?c=…`) :
 * les prénoms et allergies des enfants ne sont ainsi jamais transmis à l'hébergeur.
 */
export function configDuLien(): Config | null {
  const code = new URLSearchParams(location.hash.slice(1)).get('c');
  if (!code) return null;
  try {
    return nettoyerConfig(JSON.parse(depuisBase64Url(code)));
  } catch {
    return null; // lien abîmé : on ignore
  }
}

/** Configuration au chargement : lien partagé, sinon dernière configuration, sinon défaut. */
export function configInitiale(): Config {
  const partagee = configDuLien();
  if (partagee) return partagee;
  try {
    const memo = localStorage.getItem(CLE_STOCKAGE);
    // Le mois reprend la date du jour : une configuration gardée en mémoire date peut-être d'un autre mois.
    if (memo) return { ...nettoyerConfig(JSON.parse(memo)), mois: moisCourant(), exclues: [] };
  } catch { /* stockage indisponible */ }
  return CONFIG_DEFAUT();
}

export function memoriser(c: Config): void {
  const url = new URL(location.href);
  url.search = '';
  url.hash = `c=${encoderConfig(c)}`;
  history.replaceState(null, '', url);
  try {
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify(c));
  } catch { /* stockage indisponible */ }
}

/** Cases cochées de la liste de courses, mémorisées par session. */
export function lireCoches(cle: string): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(`batchcooking:coches:${cle}`) ?? '[]'));
  } catch {
    return new Set();
  }
}

export function ecrireCoches(cle: string, coches: Set<string>): void {
  try {
    localStorage.setItem(`batchcooking:coches:${cle}`, JSON.stringify([...coches]));
  } catch { /* stockage indisponible */ }
}
