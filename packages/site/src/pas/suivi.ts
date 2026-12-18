// Le suivi d'une session en cours : la liste de ce qui s'est passé, gardée sur l'appareil. Fermer la page, recharger
// ou verrouiller le téléphone ne fait rien perdre : l'état se recalcule à partir de cette liste et de l'heure.

import { useEffect, useMemo, useState } from 'preact/hooks';
import { aFaire, bloquants, rejouer, simuler, type Evenement, type PlanPas } from '@batchcooking/engine';

const CLE = 'batchcooking:pas';
const CLE_REGLAGES = 'batchcooking:pas:reglages';
/** Au-delà, une session non terminée est oubliée (12 heures). */
const DUREE_DE_VIE = 12 * 3600 * 1000;

export interface Reglages { sieste: boolean; aide: boolean }
export interface Memoire {
  v: 1;
  /** Session cuisinée : mêmes plats, mêmes portions. */
  cle: string;
  /** Heure de départ, en millisecondes. */
  debut: number;
  ev: Evenement[];
}

const TYPES = new Set<Evenement['type']>(['fait', 'urgence', 'reflexe', 'pret', 'encore', 'pasDePause', 'plusTard', 'arret', 'reprise', 'defait']);

function lire(cle: string): Memoire | null {
  try {
    const m = JSON.parse(localStorage.getItem(CLE) ?? 'null') as Memoire | null;
    if (!m || m.v !== 1 || m.cle !== cle || !Number.isFinite(m.debut) || !Array.isArray(m.ev)) return null;
    const ev = m.ev.filter((e) => TYPES.has(e?.type) && Number.isFinite(e.a));
    // Une session laissée en plan la veille ne se reprend pas : ce qui cuisait n'est plus bon.
    const rangee = ev.some((e) => e.type === 'fait' && e.cle === 'fin');
    return rangee || Date.now() - m.debut < DUREE_DE_VIE ? { ...m, ev } : null;
  } catch {
    return null;
  }
}

function ecrire(m: Memoire | null): void {
  try {
    if (m) localStorage.setItem(CLE, JSON.stringify(m)); else localStorage.removeItem(CLE);
  } catch { /* stockage indisponible : la session continue, sans mémoire */ }
}

function lireReglages(): Reglages {
  try {
    const r = JSON.parse(localStorage.getItem(CLE_REGLAGES) ?? '{}') as Partial<Reglages>;
    return { sieste: r.sieste !== false, aide: r.aide !== false };
  } catch {
    return { sieste: true, aide: true };
  }
}

export function useSuivi(plan: PlanPas, cle: string) {
  const [memoire, setMemoire] = useState(() => lire(cle));
  const [reglages, setReglages] = useState(lireReglages);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  useEffect(() => setMemoire(lire(cle)), [cle]);

  // Les minuteurs suivent l'heure réelle, pas un compteur : un onglet endormi se remet à l'heure en s'affichant.
  useEffect(() => {
    if (!memoire) return;
    const battre = () => setMaintenant(Date.now());
    battre();
    const id = setInterval(battre, 1000);
    document.addEventListener('visibilitychange', battre);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', battre); };
  }, [memoire?.debut]);

  const garder = (m: Memoire | null) => { setMemoire(m); ecrire(m); setMaintenant(Date.now()); };
  const t = memoire ? Math.max(0, (maintenant - memoire.debut) / 60000) : 0;
  const minute = () => (memoire ? Math.max(0, (Date.now() - memoire.debut) / 60000) : 0);

  const etat = useMemo(() => rejouer(plan, memoire?.ev ?? []), [plan, memoire]);
  const suite = aFaire(plan, etat, t);
  const courant = suite.type === 'geste' ? suite.geste : null;
  const finie = !!memoire && suite.type === 'fini';

  // Heure de fin : recalculée à chaque geste fini, et quand le geste en cours déborde de sa durée prévue.
  const retard = Math.max(0, Math.floor(t - suite.depuis - (courant?.min ?? 0)));
  const reste = useMemo(() => simuler(plan, etat, Math.max(suite.depuis, suite.depuis + retard)), [plan, etat, courant?.cle, suite.depuis, retard]);
  const finPrevue = reste.at(-1)?.fin ?? t;

  return {
    memoire, etat, suite, courant, finie, t, reste, finPrevue, reglages,
    regler: (r: Reglages) => {
      setReglages(r);
      try { localStorage.setItem(CLE_REGLAGES, JSON.stringify(r)); } catch { /* stockage indisponible */ }
    },
    demarrer: () => garder({ v: 1, cle, debut: Date.now(), ev: [] }),
    effacer: () => garder(null),
    /** Note un événement. L'heure est ajoutée ici. */
    noter: (e: Evenement extends infer E ? E extends Evenement ? Omit<E, 'a'> : never : never) => {
      if (memoire) garder({ ...memoire, ev: [...memoire.ev, { ...e, a: minute() } as Evenement] });
    },
    /** Défait le dernier geste fini, s'il ne sert pas déjà à un autre. La pause et les feux coupés restent notés. */
    annuler: () => {
      const derniere = [...etat.faits.keys()].at(-1);
      if (!memoire || !derniere || bloquants(plan, etat, derniere).length) return;
      garder({ ...memoire, ev: [...memoire.ev, { type: 'defait', cle: derniere, a: minute() }] });
    },
    /** L'arrêt n'a pas eu lieu : rien n'avait été éteint. */
    annulerArret: () => {
      if (memoire) garder({ ...memoire, ev: memoire.ev.filter((e, i) => !(e.type === 'arret' && i === memoire.ev.length - 1)) });
    },
    heure: (min: number) => new Date((memoire?.debut ?? maintenant) + min * 60000),
  };
}

export type Suivi = ReturnType<typeof useSuivi>;

/** « 15 h 20 » */
export const heureEnMots = (d: Date) => `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
/** La même, arrondie à cinq minutes : une estimation n'est pas un horaire. */
export const versHeure = (d: Date) => heureEnMots(new Date(Math.round(d.getTime() / 300000) * 300000));

// ---------- Retrouver son menu après l'essai ----------

const CLE_AVANT = 'batchcooking:avant-essai';
export const garderAvant = (code: string) => { try { localStorage.setItem(CLE_AVANT, code); } catch { /* stockage indisponible */ } };
export const lireAvant = () => { try { return localStorage.getItem(CLE_AVANT); } catch { return null; } };
export const oublierAvant = () => { try { localStorage.removeItem(CLE_AVANT); } catch { /* stockage indisponible */ } };
