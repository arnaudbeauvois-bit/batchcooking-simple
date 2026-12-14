// Liens vers la recherche d'un produit sur le drive choisi.
// Aucune enseigne n'ouvre son panier aux sites tiers : on amène donc sur la bonne recherche, et la
// personne ajoute elle-même le produit. L'enseigne ne reçoit que le nom du produit.

import type { LigneCourse } from '@batchcooking/engine';
import { nomCourt, sansAccents } from './donnees.ts';

export type EnseigneId = 'carrefour' | 'leclerc' | 'intermarche' | 'auchan' | 'u' | 'chronodrive';

interface Enseigne {
  id: EnseigneId;
  nom: string;
  /** L'enseigne déclare sa page de recherche comme lien d'application (iOS et Android, relevé en décembre 2026). */
  appli: boolean;
  /** Adresse de recherche. `magasin` : adresse du magasin, pour Leclerc seulement. */
  recherche: (terme: string, magasin: string) => string;
}

export const ENSEIGNES: Enseigne[] = [
  { id: 'carrefour', nom: 'Carrefour', appli: true, recherche: (t) => `https://www.carrefour.fr/s?q=${encodeURIComponent(t)}` },
  { id: 'leclerc', nom: 'E.Leclerc', appli: false, recherche: (t, m) => `${m}/recherche.aspx?TexteRecherche=${encodeURIComponent(t)}` },
  { id: 'intermarche', nom: 'Intermarché', appli: false, recherche: (t) => `https://www.intermarche.com/recherche/${encodeURIComponent(t)}` },
  { id: 'auchan', nom: 'Auchan', appli: true, recherche: (t) => `https://www.auchan.fr/recherche?text=${encodeURIComponent(t)}` },
  { id: 'u', nom: 'Courses U', appli: false, recherche: (t) => `https://www.coursesu.com/recherche?q=${encodeURIComponent(t)}` },
  {
    id: 'chronodrive',
    nom: 'Chronodrive',
    appli: true,
    // Chronodrive affiche une erreur quand rien ne correspond : on s'en tient au nom du produit.
    recherche: (t) => `https://www.chronodrive.com/search/${encodeURIComponent(t.replace(/ surgelée?s?$/, ''))}`,
  },
];

/**
 * Mots qui trouvent vraiment le produit, quand le nom affiché est trop précis pour un moteur de recherche.
 * Sans entrée, on cherche le nom court de l'ingrédient.
 */
const TERMES: Record<string, string> = {
  betterave: 'betterave cuite', butternut: 'butternut', 'celeri-rave': 'céleri rave', poivron: 'poivron rouge',
  epinards: 'épinards hachés surgelés', champignon: 'champignons de paris', asperge: 'asperges vertes',
  mais: 'maïs doux', pruneau: 'pruneaux dénoyautés', 'abricot-sec': 'abricots secs', datte: 'dattes',
  semoule: 'semoule fine', 'petites-pates': 'petites pâtes', pates: 'coquillettes', chataigne: 'châtaignes',
  lasagnes: 'feuilles lasagne', 'tortilla-ble': 'tortillas', maizena: 'maizena', farine: 'farine de blé', pain: 'pain de mie',
  poulet: 'filet de poulet', dinde: 'escalope de dinde', 'boeuf-hache': 'steak haché', porc: 'filet mignon porc',
  veau: 'escalope de veau', agneau: 'épaule agneau', jambon: 'jambon blanc', saumon: 'pavé saumon', cabillaud: 'cabillaud',
  colin: 'colin', 'lieu-noir': 'lieu noir', merlu: 'merlu', truite: 'filet truite', maquereau: 'maquereau', sardine: 'sardines',
  oeuf: 'oeufs', 'farine-pois-chiche': 'farine pois chiche', tofu: 'tofu', 'boisson-avoine': 'boisson avoine',
  yaourt: 'yaourt nature lait entier', 'fromage-blanc': 'fromage blanc', emmental: 'emmental râpé', comte: 'comté râpé',
  'chevre-frais': 'chèvre frais', 'flocons-avoine': 'flocons avoine', 'huile-olive': 'huile olive', beurre: 'beurre doux',
  'poudre-amande': 'poudre amandes', vanille: 'extrait vanille', 'puree-cacahuete': 'beurre de cacahuète', 'puree-sesame': 'tahin',
  muscade: 'muscade', cacao: 'cacao non sucré', paprika: 'paprika doux', 'herbes-provence': 'herbes de provence',
};

/** Terme de recherche d'un article. Avant 1 an, « lait » reste neutre : c'est du lait infantile qu'il faut. */
export function termeDeRecherche(c: Pick<LigneCourse, 'id' | 'nom' | 'surgele'>, bebe: boolean): string {
  if (c.id === 'lait') return bebe ? 'lait' : 'lait entier';
  const terme = TERMES[c.id] ?? nomCourt(c.nom).toLowerCase();
  return c.surgele && !terme.includes('surgel') ? `${terme} surgelé` : terme;
}

// ---------- Préférence, gardée sur l'appareil et jamais dans le lien partagé ----------

/** `enseigne` nul : courses en magasin. `choisi` faux : la question n'a pas encore été posée. */
export interface Drive { enseigne: EnseigneId | null; magasinLeclerc: string; choisi: boolean }

const CLE = 'batchcooking:drive';

/**
 * Adresse d'un magasin Leclerc à partir de ce que la personne a copié (accueil, rayon ou recherche).
 * On ne garde que le magasin, et seulement s'il s'agit bien du site de Leclerc.
 */
export function lireMagasinLeclerc(adresse: string): string | null {
  const m = /^\s*(?:https?:\/\/)?(fd\d+-courses\.leclercdrive\.fr)\/(magasin-\d+(?:-[\w%'-]+)*)/i.exec(adresse);
  return m ? `https://${m[1]!.toLowerCase()}/${m[2]}` : null;
}

/** Nom lisible du magasin Leclerc : « Bastia ». */
export const nomMagasinLeclerc = (adresse: string) => {
  try {
    return decodeURIComponent(adresse.replace(/^.*\/magasin-\d+-?/, '')).replace(/-/g, ' ') || 'magasin choisi';
  } catch {
    return 'magasin choisi';
  }
};

export function lireDrive(): Drive {
  try {
    const d = JSON.parse(localStorage.getItem(CLE) ?? '{}') as Partial<Drive>;
    return {
      enseigne: ENSEIGNES.find((e) => e.id === d.enseigne)?.id ?? null,
      magasinLeclerc: typeof d.magasinLeclerc === 'string' ? lireMagasinLeclerc(d.magasinLeclerc) ?? '' : '',
      choisi: d.choisi === true || !!d.enseigne,
    };
  } catch {
    return { enseigne: null, magasinLeclerc: '', choisi: false };
  }
}

export function ecrireDrive(d: Drive): void {
  try {
    localStorage.setItem(CLE, JSON.stringify(d));
  } catch { /* stockage indisponible */ }
}

/** Lien de recherche pour un article, ou null tant que le drive n'est pas entièrement choisi. */
export function lienDrive(d: Drive, terme: string): string | null {
  const enseigne = ENSEIGNES.find((e) => e.id === d.enseigne);
  if (!enseigne || (enseigne.id === 'leclerc' && !d.magasinLeclerc)) return null;
  return enseigne.recherche(terme, d.magasinLeclerc);
}

/** Vrai si le texte ressemble à une adresse Leclerc, mais pas à celle d'un magasin. */
export const adresseLeclercIncomplete = (s: string) => sansAccents(s).includes('leclerc') && !lireMagasinLeclerc(s);
