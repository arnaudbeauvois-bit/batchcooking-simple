// L'ordre des gestes. Une seule règle de choix, `choisir`, sert à la fois à prévoir la session (simulation avec les
// durées estimées) et à la conduire en vrai : le plan n'est pas un horaire à tenir, c'est une file d'attente qui se
// recalcule à chaque geste fini. Sept principes :
//   1. Ce qui cuit seul part d'abord ; le four, lui, s'allume juste à temps.
//   2. Un aliment, une seule fois (gestes communs, voir gestes.ts).
//   3. On coupe là où ça cuira (dit par les fiches, vérifié par validerFiches).
//   4. La viande crue en dernier, puis on lave.
//   5. Jamais deux urgences à la fois : pas de mains dans la pâte si une cuisson pressée va finir.
//   6. Les temps morts sont pour vous : on étiquette, puis on souffle.
//   7. On remplit du plus grand au plus petit, le bruit en dernier.
//
// Les temps sont en minutes depuis le début de la session.

import type { Cuisson, Geste, PlanPas } from './gestes.ts';
import { CAPACITE_APPAREIL } from './regles.ts';

/** Au-delà, une attente devient une vraie pause. */
export const PAUSE_MIN = 3;
/** Une pause plus longue attendra que les boîtes déjà prêtes soient remplies. */
const PAUSE_MAX = 6;
/** Minutes d'avance laissées au four : mieux vaut qu'il attende un peu les boulettes que l'inverse. */
const MARGE_FOUR = 2;
/** Casseroles d'une cuisine ordinaire. */
export const CASSEROLES_MAX = 4;
/** Délai pour mettre au froid un plat cuit, en minutes. */
export const DELAI_FROID_MIN = 120;

export type Evenement =
  /** `depuis` : minute où le geste s'est affiché, pour mesurer les vraies durées. */
  | { type: 'fait'; cle: string; a: number; depuis: number }
  /** On laisse le geste en cours pour celui-ci (sortir du four, égoutter). */
  | { type: 'urgence'; cle: string; a: number }
  /** Feu coupé d'une main : la cuisson peut attendre. */
  | { type: 'reflexe'; cuisson: string; a: number }
  | { type: 'pret'; cuisson: string; a: number }
  | { type: 'encore'; cuisson: string; a: number; min: number }
  | { type: 'pasDePause'; a: number }
  /** Geste bruyant remis au réveil. */
  | { type: 'plusTard'; cle: string; a: number }
  | { type: 'arret'; a: number }
  | { type: 'reprise'; a: number }
  /** « Je ne l'ai pas fait » : le geste n'a jamais eu lieu, ni la cuisson qu'il avait lancée. Il revient en premier. */
  | { type: 'defait'; cle: string; a: number };

export interface CuissonEnCours {
  c: Cuisson;
  lance: number;
  fin: number;
  /** Feu coupé, en sécurité. */
  calme: boolean;
  /** Minutes restantes au moment où l'on a tout éteint. */
  reste?: number;
}

export interface EtatPas {
  faits: Map<string, number>;
  plusTard: Set<string>;
  cuissons: Map<string, CuissonEnCours>;
  /** Fin de toutes les cuissons qui ont servi, y compris celles déjà prises en charge. */
  cuits: Map<string, number>;
  pausePrise: boolean;
  dernier: number;
  force?: string;
  /** Geste laissé en route, à reprendre ensuite. */
  interrompu?: { cle: string; depuis: number };
  arret?: number;
}

export type Suite = { type: 'geste'; geste: Geste } | { type: 'attendre'; jusque: number; passable: boolean } | { type: 'fini' };

export interface Etape { cle: string; debut: number; fin: number; acte: number }

const ACTE: Record<Geste['genre'], number> = {
  eplucher: 1, raper: 1, couper: 2, viande: 2, laver: 2, facon: 3, etiquettes: 4, remplir: 5, mixer: 5, fin: 5, lancer: 0, suite: 0,
};
/** Gestes qu'on ne lâche pas en route. */
const MAINS_PRISES = new Set<Geste['genre']>(['viande', 'laver', 'facon']);

export const etatInitial = (a = 0): EtatPas => ({
  faits: new Map(), plusTard: new Set(), cuissons: new Map(), cuits: new Map(), pausePrise: false, dernier: a,
});

const copier = (e: EtatPas): EtatPas => ({
  ...e, faits: new Map(e.faits), plusTard: new Set(e.plusTard), cuits: new Map(e.cuits),
  cuissons: new Map([...e.cuissons].map(([k, v]) => [k, { ...v }])),
});

const fait = (e: EtatPas, cle: string) => e.faits.has(cle) || e.plusTard.has(cle);

/** Temps de la session (1 à 5) où l'on se trouve. On souffle tant que la première boîte n'est pas remplie. */
export function acteDe(plan: PlanPas, e: EtatPas, g?: Geste): number {
  const reste = Math.min(5, ...plan.gestes.filter((x) => ACTE[x.genre] > 0 && !fait(e, x.cle)).map((x) => ACTE[x.genre]));
  const remplissage = (g && ACTE[g.genre] === 5) || plan.gestes.some((x) => ACTE[x.genre] === 5 && fait(e, x.cle));
  return reste === 5 && !remplissage ? 4 : reste;
}

function noter(e: EtatPas, g: Geste, a: number): void {
  e.faits.set(g.cle, a);
  for (const id of g.quand) if (g.genre === 'suite') e.cuissons.delete(id);
  for (const c of g.lance) {
    const avant = c.prolonge ? e.cuissons.get(c.prolonge) : undefined;
    if (c.prolonge) e.cuissons.delete(c.prolonge);
    const fin = a + c.min + Math.max(0, (avant?.fin ?? a) - a);
    e.cuissons.set(c.id, { c, lance: a, fin, calme: false });
    if (c.cuit) e.cuits.set(c.id, fin);
  }
  // Les cuissons sans geste de suite (le cuiseur vapeur s'arrête seul) sont prises en charge au remplissage.
  if (g.genre === 'remplir' || g.genre === 'mixer') for (const id of g.quand) e.cuissons.delete(id);
  if (e.force === g.cle) delete e.force;
  if (e.interrompu?.cle === g.cle) delete e.interrompu;
}

function changerFin(e: EtatPas, id: string, fin: number): void {
  const x = e.cuissons.get(id);
  if (!x) return;
  x.fin = fin;
  x.calme = false;
  if (x.c.cuit) e.cuits.set(id, fin);
}

/** Rejoue ce qui s'est passé : l'état de la session se déduit toujours de la liste des événements. */
export function rejouer(plan: PlanPas, evenements: Evenement[]): EtatPas {
  // Un geste défait n'a jamais été fait : on retire de la liste son dernier « fait », et rien d'autre (une pause
  // prise entre-temps reste prise, un feu coupé reste coupé).
  const retires = new Set<number>();
  evenements.forEach((ev, i) => {
    if (ev.type !== 'defait') return;
    for (let j = i - 1; j >= 0; j--) {
      const x = evenements[j]!;
      if (x.type === 'fait' && x.cle === ev.cle && !retires.has(j)) { retires.add(j); break; }
    }
  });
  const liste = evenements.filter((_, i) => !retires.has(i));
  const e = etatInitial();
  const geste = new Map(plan.gestes.map((g) => [g.cle, g]));
  /** Ce qui arrive en plein geste ne le fait pas changer : on y revient après. */
  const garder = (ev: Evenement) => {
    const encours = aFaire(plan, e, ev.a);
    if (encours.depuis - e.dernier >= PAUSE_MIN) e.pausePrise = true;
    if (encours.type !== 'geste' || encours.geste.cle === e.force) return;
    const { cle, quand } = encours.geste;
    if ((ev.type === 'fait' || ev.type === 'urgence' || ev.type === 'plusTard' || ev.type === 'defait') && ev.cle === cle) return;
    if (ev.type === 'encore' && quand.includes(ev.cuisson)) return;
    e.interrompu = { cle, depuis: encours.depuis };
  };
  for (const ev of liste) {
    if (ev.type !== 'arret' && ev.type !== 'reprise' && ev.type !== 'pasDePause') garder(ev);
    switch (ev.type) {
      case 'fait': { const g = geste.get(ev.cle); if (g && !fait(e, g.cle)) noter(e, g, ev.a); break; }
      case 'urgence': e.force = ev.cle; break;
      case 'reflexe': { const x = e.cuissons.get(ev.cuisson); if (x) x.calme = true; break; }
      case 'pret': changerFin(e, ev.cuisson, ev.a); break;
      case 'encore': changerFin(e, ev.cuisson, ev.a + ev.min); delete e.force; break;
      case 'pasDePause': e.pausePrise = true; break;
      case 'plusTard': e.plusTard.add(ev.cle); break;
      case 'defait': if (geste.has(ev.cle) && !fait(e, ev.cle)) e.force = ev.cle; break;
      case 'arret':
        e.arret = ev.a;
        for (const x of e.cuissons.values()) if (x.c.sur === 'feu') { x.reste = Math.max(0, x.fin - ev.a); x.calme = true; }
        break;
      case 'reprise': {
        const duree = ev.a - (e.arret ?? ev.a);
        for (const [id, x] of e.cuissons) {
          if (x.reste !== undefined) {
            // L'eau a refroidi : elle doit bouillir à nouveau.
            const reste = x.c.refroidit && duree > 3 ? Math.max(x.reste, Math.min(x.c.min, 4)) : x.reste;
            if (reste > 0) changerFin(e, id, ev.a + reste); else x.calme = true;
            delete x.reste;
          } else if (x.c.vide && duree > 3) changerFin(e, id, ev.a + x.c.min);
        }
        delete e.arret;
        break;
      }
    }
    e.dernier = Math.max(e.dernier, ev.a);
  }
  return e;
}

// ---------- Choisir le geste suivant ----------

/** Cuissons dont la suite demande de la viande déjà coupée : elles partent juste avant elle. */
const attendLaViande = (plan: PlanPas, g: Geste) => g.lance.some((c) =>
  plan.gestes.some((s) => s.quand.includes(c.id) && s.apres.some((a) => a.startsWith('viande/'))));

/** Temps incompressible après ce geste : cuissons et gestes qui en dépendent. */
function aval(plan: PlanPas, g: Geste, vus = new Set<string>()): number {
  if (vus.has(g.cle)) return 0;
  vus.add(g.cle);
  let max = 0;
  for (const s of plan.gestes) {
    if (s.genre === 'fin' || s.genre === 'remplir' || s.genre === 'mixer') continue;
    const cuisson = g.lance.find((c) => s.quand.includes(c.id));
    if (cuisson || s.apres.includes(g.cle)) max = Math.max(max, (cuisson?.min ?? 0) + s.min + aval(plan, s, vus));
  }
  return max;
}

function rang(plan: PlanPas, g: Geste): number[] {
  const acte = ACTE[g.genre];
  if (g.genre === 'eplucher') return [acte, 0, 0, 0];
  if (g.genre === 'raper') return [acte, 1, 0, 0];
  if (g.genre === 'couper') {
    const presse = attendLaViande(plan, g);
    // D'abord ce qui part cuire, puis ce qui attend la viande (le plus patient en tête), puis le reste.
    const groupe = !g.lance.length ? 2 : presse ? 1 : 0;
    const marge = presse ? -Math.min(...g.lance.map((c) => c.min + Math.min(c.patience, 60))) : -aval(plan, g);
    return [acte, 0, groupe, marge];
  }
  if (g.genre === 'viande') return [acte, 1, 0, 0];
  if (g.genre === 'laver') return [acte, 2, 0, 0];
  if (g.genre === 'remplir') {
    const premiere = g.parts[0]?.texture;
    const texture = premiere === 'morceaux' ? 0 : premiere === 'morceaux-fondants' ? 1 : 2;
    return [acte, 0, texture, 0];
  }
  return [acte, g.genre === 'fin' ? 2 : g.genre === 'mixer' ? 1 : 0, 0, 0];
}
const comparer = (a: number[], b: number[]) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! - b[i]!; return 0; };

/** La cuisson est-elle finie ? Une fois prise en charge, il n'en reste que l'heure dans `cuits`. */
function finie(e: EtatPas, id: string, t: number): boolean {
  const x = e.cuissons.get(id);
  return x ? x.fin <= t && x.reste === undefined : (e.cuits.get(id) ?? Infinity) <= t;
}

/** Casseroles occupées : de leur cuisson jusqu'à ce qu'on les vide. */
export function casserolesOccupees(plan: PlanPas, e: EtatPas): Set<string> {
  const occupees = new Set<string>();
  for (const g of plan.gestes) if (e.faits.has(g.cle)) for (const c of g.lance) if (c.pot) occupees.add(c.pot);
  for (const g of plan.gestes) if (e.faits.has(g.cle)) for (const p of g.libere) occupees.delete(p);
  return occupees;
}

/** Y a-t-il un feu, un four, une casserole libre pour ce que ce geste met à cuire ? */
function placeLibre(plan: PlanPas, e: EtatPas, g: Geste, t: number): boolean {
  if (!g.lance.length) return true;
  const occupees = casserolesOccupees(plan, e);
  const nouvelles = new Set(g.lance.flatMap((c) => (c.pot && !occupees.has(c.pot) ? [c.pot] : [])));
  if (nouvelles.size && occupees.size + nouvelles.size > CASSEROLES_MAX) return false;
  for (const sur of new Set(g.lance.map((c) => c.sur))) {
    if (!sur) continue;
    const remplacees = new Set(g.lance.flatMap((c) => c.prolonge ?? []));
    // Un plat reste dans le four, le micro-ondes ou le cuiseur tant qu'on ne l'a pas sorti.
    const pris = [...e.cuissons.values()].filter((x) => x.c.sur === sur && !remplacees.has(x.c.id) && !g.quand.includes(x.c.id)
      && (sur === 'feu' ? x.fin > t : true)).length;
    const capacite = sur === 'feu' ? CAPACITE_APPAREIL.plaques : 1;
    if (pris + g.lance.filter((c) => c.sur === sur).length > capacite) return false;
  }
  return true;
}

const disponible = (plan: PlanPas, e: EtatPas, g: Geste, t: number) =>
  g.apres.every((a) => fait(e, a) || !plan.gestes.some((x) => x.cle === a))
  && g.quand.every((id) => finie(e, id, t)) && placeLibre(plan, e, g, t);

/** Une cuisson pressée finirait-elle pendant ce geste, trop tard pour qu'on s'en occupe ? Sauf si elle attend ce geste. */
const conflit = (plan: PlanPas, e: EtatPas, g: Geste, t: number) => MAINS_PRISES.has(g.genre)
  && [...e.cuissons.values()].some((x) => !x.c.muette && !x.calme && x.fin + x.c.patience < t + g.min
    // Sauf si son geste de suite attend celui-ci de toute façon. Le mixage final attend tout : il ne compte pas.
    && !plan.gestes.some((s) => s.genre === 'suite' && s.quand.includes(x.c.id) && s.apres.includes(g.cle)));

/**
 * Le geste à faire maintenant. `ignorer` : lancements « juste à temps » laissés de côté, pour savoir quand ils
 * deviennent nécessaires.
 */
export function choisir(plan: PlanPas, e: EtatPas, t: number, ignorer: ReadonlySet<string> = new Set()): Suite {
  const restants = plan.gestes.filter((g) => !fait(e, g.cle) && !ignorer.has(g.cle));
  if (!restants.some((g) => g.genre !== 'lancer' || !g.pour)) return { type: 'fini' };
  const libres = restants.filter((g) => disponible(plan, e, g, t));
  const faire = (g: Geste): Suite => ({ type: 'geste', geste: g });

  // 4. On lave tout de suite après la viande crue, avant de toucher à quoi que ce soit.
  const laver = libres.find((g) => g.genre === 'laver');
  if (laver && e.faits.size) return faire(laver);

  // Ce qui a sonné, le plus pressé d'abord.
  const echeance = (g: Geste) => Math.min(...g.quand.map((id) => { const x = e.cuissons.get(id)!; return x.calme ? Infinity : x.fin + x.c.patience; }));
  const suites = libres.filter((g) => g.genre === 'suite').sort((a, b) => echeance(a) - echeance(b));
  if (suites[0]) return faire(suites[0]);

  // 1. Ce qui cuit seul part d'abord, sauf ce qui doit tomber juste.
  const lancer = libres.find((g) => g.genre === 'lancer' && !g.pour);
  if (lancer) return faire(lancer);
  let reveil = Infinity;
  for (const g of libres) {
    if (g.genre !== 'lancer') continue;
    const heure = justeATemps(plan, e, g, t, ignorer);
    if (heure <= t) return faire(g);
    reveil = Math.min(reveil, heure);
  }

  const mains = restants.filter((g) => ACTE[g.genre] >= 1 && ACTE[g.genre] <= 3);
  const acte = Math.min(...mains.map((g) => ACTE[g.genre]));
  const coupe = restants.some((g) => ['eplucher', 'raper', 'couper'].includes(g.genre));
  const candidats = libres
    // Temps par temps : on n'ouvre pas le suivant avant d'avoir fini, et la viande ferme la marche des découpes.
    .filter((g) => (ACTE[g.genre] >= 1 && ACTE[g.genre] === acte && acte <= 3) && (g.genre !== 'viande' || !coupe))
    .sort((a, b) => comparer(rang(plan, a), rang(plan, b)));
  const serein = candidats.find((g) => !conflit(plan, e, g, t));
  if (serein) return faire(serein);

  // Rien à faire de ses mains, ou pas sans risque : d'abord les étiquettes, ensuite on souffle.
  const etiquettes = libres.find((g) => g.genre === 'etiquettes');
  if (etiquettes) return faire(etiquettes);

  const pretes = libres.filter((g) => ACTE[g.genre] === 5).sort((a, b) => comparer(rang(plan, a), rang(plan, b)) || a.min - b.min);
  const enRoute = [...e.cuissons.values()].filter((x) => x.fin > t && x.reste === undefined && !(x.c.muette && x.c.vide));
  // Ce qui s'arrête seul et peut attendre (le cuiseur vapeur) ne coupe pas la pause.
  const presses = enRoute.filter((x) => restants.some((g) => g.genre !== 'remplir' && g.genre !== 'mixer' && g.quand.includes(x.c.id)));
  const fins = (presses.length ? presses : enRoute).map((x) => x.fin);
  if (!fins.length) {
    // Dernier recours : plus rien ne cuit et il manque une casserole. On fait le geste quand même.
    const bloque = restants.find((g) => !g.pour && g.apres.every((a) => fait(e, a)) && g.quand.every((id) => finie(e, id, t)));
    const g = pretes[0] ?? candidats[0] ?? bloque;
    return g ? faire(g) : { type: 'fini' };
  }
  const jusque = Math.min(...fins, reveil);
  const attente = jusque - t;
  const pause = !e.pausePrise && attente >= PAUSE_MIN && attente <= PAUSE_MAX;
  // Commencer à remplir pour s'interrompre une minute après n'a pas de sens : on attend que ça sonne.
  const imminente = presses.length > 0 && attente <= 2 && (pretes[0]?.min ?? 0) > attente;
  if (pretes[0] && !pause && !imminente) return faire(pretes[0]);
  // Une longue attente se meuble, mais jamais avec un geste qui laisserait brûler ce qui va sonner (règle 5).
  const libre = candidats.find((g) => !conflit(plan, e, g, t));
  if (libre && attente > PAUSE_MAX) return faire(libre);
  return { type: 'attendre', jusque, passable: pretes.length > 0 };
}

/** À quelle heure allumer le four ? Maintenant, si le geste qui vient le mettrait en retard. */
function justeATemps(plan: PlanPas, e: EtatPas, g: Geste, t: number, ignorer: ReadonlySet<string>): number {
  const sans = new Set([...ignorer, g.cle]);
  const etapes = simuler(plan, e, t, sans, g.pour);
  const but = etapes.find((x) => x.cle === g.pour);
  if (!but) return Infinity;
  const heure = but.fin - g.min - Math.max(...g.lance.map((c) => c.min)) - MARGE_FOUR;
  const suivante = etapes[0]!;
  return suivante.cle !== 'pause' && suivante.fin > heure ? t : Math.max(t, heure);
}

// ---------- Prévoir ----------

/** Déroule la suite de la session avec les durées estimées. S'arrête après `jusqua` s'il est donné. */
export function simuler(plan: PlanPas, depart: EtatPas, debut: number, ignorer: ReadonlySet<string> = new Set(), jusqua?: string): Etape[] {
  const e = copier(depart);
  const etapes: Etape[] = [];
  let t = debut;
  for (let tours = 0; tours < 400; tours++) {
    const suite = e.interrompu || e.force ? aFaire(plan, e, t) : choisir(plan, e, t, ignorer);
    if (suite.type === 'fini') break;
    const acte = acteDe(plan, e, suite.type === 'geste' ? suite.geste : undefined);
    if (suite.type === 'attendre') {
      etapes.push({ cle: 'pause', debut: t, fin: suite.jusque, acte });
      if (suite.jusque - t >= PAUSE_MIN) e.pausePrise = true;
      t = suite.jusque;
      continue;
    }
    const g = suite.geste;
    const etape: Etape = { cle: g.cle, debut: t, fin: t + g.min, acte };
    etapes.push(etape);
    if (!MAINS_PRISES.has(g.genre)) {
      // Une cuisson pressée sonne au milieu : on s'en occupe, puis on reprend.
      const presses = [...e.cuissons.values()].filter((x) => !x.c.muette && !x.calme && x.fin > t).sort((a, b) => a.fin - b.fin);
      for (const x of presses) {
        if (x.fin + x.c.patience >= etape.fin) continue;
        const s = plan.gestes.find((y) => y.genre === 'suite' && y.quand.includes(x.c.id) && !fait(e, y.cle));
        if (s && disponible(plan, e, s, x.fin)) {
          etapes.push({ cle: s.cle, debut: x.fin, fin: x.fin + s.min, acte });
          noter(e, s, x.fin + s.min);
          etape.fin += s.min;
        } else if (x.c.reflexe) x.calme = true;
      }
    }
    t = etape.fin;
    noter(e, g, t);
    if (g.cle === jusqua) break;
  }
  return etapes;
}

/** Durée totale et temps de pause prévus. */
export function prevoir(plan: PlanPas): { etapes: Etape[]; dureeMin: number; casseroles: number } {
  const etapes = simuler(plan, etatInitial(), 0);
  // Nombre de casseroles à sortir : le maximum occupé en même temps.
  const parCle = new Map(plan.gestes.map((g) => [g.cle, g]));
  const e = etatInitial();
  let casseroles = 0;
  for (const x of [...etapes].sort((a, b) => a.fin - b.fin)) {
    const g = parCle.get(x.cle);
    if (!g) continue;
    noter(e, g, x.fin);
    casseroles = Math.max(casseroles, casserolesOccupees(plan, e).size);
  }
  return { etapes, dureeMin: Math.max(0, ...etapes.map((x) => x.fin)), casseroles };
}

// ---------- Conduire ----------

/**
 * Ce qu'il faut afficher maintenant, et depuis quand. Le geste affiché ne change pas tant qu'il n'est pas fait :
 * pendant une attente, on rejoue les sonneries dans l'ordre et l'on s'arrête à la première qui demande un geste.
 */
export function aFaire(plan: PlanPas, e: EtatPas, t: number): Suite & { depuis: number } {
  for (const x of [e.force ? { cle: e.force, depuis: e.dernier } : undefined, e.interrompu]) {
    const g = x && !fait(e, x.cle) ? plan.gestes.find((y) => y.cle === x.cle) : undefined;
    if (g && x && (x === e.interrompu || disponible(plan, e, g, t))) return { type: 'geste', geste: g, depuis: x.depuis };
  }
  let m = e.dernier;
  let suite = choisir(plan, e, m);
  const debut = m;
  while (suite.type === 'attendre') {
    const fins = [...e.cuissons.values()].map((x) => x.fin).filter((f) => f > m && f < (suite as { jusque: number }).jusque);
    m = Math.min(suite.jusque, ...fins);
    if (m > t) return { ...suite, depuis: debut };
    const apres = choisir(plan, m - debut >= PAUSE_MIN ? { ...e, pausePrise: true } : e, m);
    // En pause, seul ce qui sonne ou doit partir nous relève.
    if (m >= suite.jusque || (apres.type === 'geste' && (apres.geste.genre === 'suite' || apres.geste.genre === 'lancer'))) suite = apres;
  }
  return { ...suite, depuis: m };
}

export interface Alerte { x: CuissonEnCours; suite: Geste | null; pressee: boolean }

/** Ce qui a fini de cuire pendant que les mains étaient ailleurs, le plus pressé d'abord. */
export function alertes(plan: PlanPas, e: EtatPas, t: number, encours: string): Alerte[] {
  return [...e.cuissons.values()]
    .filter((x) => !x.c.muette && !x.calme && x.reste === undefined && x.fin <= t)
    .flatMap((x) => {
      const suite = plan.gestes.find((g) => g.genre === 'suite' && g.quand.includes(x.c.id) && !fait(e, g.cle)) ?? null;
      // Sans suite, rien ne presse et rien n'est à faire : le cuiseur s'est arrêté seul, on servira au remplissage.
      if (!suite || suite.cle === encours) return [];
      return [{ x, suite: disponible(plan, e, suite, t) ? suite : null, pressee: x.c.patience <= 10 }];
    })
    .sort((a, b) => a.x.fin + a.x.c.patience - b.x.fin - b.x.c.patience);
}

/**
 * Gestes déjà faits qui dépendent de celui-ci : tant qu'ils sont faits, on ne peut pas le défaire seul (égoutter des
 * pâtes déjà portionnées). Ils viennent après lui, attendent sa cuisson, ou la prolongent.
 */
export function bloquants(plan: PlanPas, e: EtatPas, cle: string): Geste[] {
  const g = plan.gestes.find((x) => x.cle === cle);
  if (!g || !e.faits.has(cle)) return [];
  const lancees = new Set(g.lance.map((c) => c.id));
  return plan.gestes.filter((x) => x.cle !== cle && e.faits.has(x.cle)
    && (x.apres.includes(cle) || x.quand.some((id) => lancees.has(id)) || x.lance.some((c) => !!c.prolonge && lancees.has(c.prolonge))));
}

/** Cuissons lancées par ce geste et qui tournent encore : défaire le geste les arrête. */
export const cuissonsDuGeste = (plan: PlanPas, e: EtatPas, cle: string): CuissonEnCours[] =>
  (plan.gestes.find((x) => x.cle === cle)?.lance ?? []).flatMap((c) => e.cuissons.get(c.id) ?? []);

/** Minute limite pour tout mettre au froid : deux heures après la première cuisson finie. */
export function limiteFroid(e: EtatPas): number | null {
  return e.cuits.size ? Math.min(...e.cuits.values()) + DELAI_FROID_MIN : null;
}

/** Viande crue sortie du frigo et pas encore cuite : à remettre au froid si l'on s'arrête. */
export const viandeDehors = (plan: PlanPas, e: EtatPas): boolean => plan.gestes.some((v) => v.genre === 'viande' && e.faits.has(v.cle)
  && plan.gestes.some((g) => g.lance.length > 0 && g.apres.includes(v.cle) && !fait(e, g.cle)));
