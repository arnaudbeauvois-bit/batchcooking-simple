// Navigation entre les écrans. L'écran affiché est noté dans l'historique : le bouton retour du téléphone
// ramène à l'écran précédent, et un lien partagé ouvre directement le menu.

import { createContext } from 'preact';
import type { ComponentChildren, JSX } from 'preact';
import { useContext } from 'preact/hooks';

export const ECRANS = [
  'accueil', 'phrase', 'enfant', 'gouts', 'repas', 'temps', 'appareils', 'plats', 'recette', 'menu',
  'magasin', 'courses', 'placard', 'liste', 'cuisine', 'semaine', 'partager', 'sommaire',
] as const;
export type Ecran = (typeof ECRANS)[number];
export interface Route { ecran: Ecran; arg: string }

/** Ce que l'on range dans l'historique. `de` : l'écran d'où l'on vient, pour savoir si « revenir » suffit. */
interface Etat { mpb: true; route: Route; de?: string }

export const cleDe = (r: Route) => (r.arg ? `${r.ecran}/${r.arg}` : r.ecran);

export function routeDepuis(cle: string | null): Route | null {
  const [nom, arg = ''] = (cle ?? '').split('/');
  const ecran = ECRANS.find((e) => e === nom);
  return ecran ? { ecran, arg: /^[a-z0-9-]{0,80}$/.test(arg) ? arg : '' } : null;
}

const etatCourant = () => (history.state as Etat | null)?.mpb ? history.state as Etat : null;

export function routeInitiale(): Route {
  const etat = etatCourant();
  if (etat) return etat.route;
  const fragment = new URLSearchParams(location.hash.slice(1));
  return routeDepuis(fragment.get('e')) ?? { ecran: fragment.has('c') ? 'menu' : 'accueil', arg: '' };
}

/** Écrit l'adresse de l'écran en cours. L'accueil garde une adresse nue. */
export function noterAdresse(route: Route, code: string): void {
  const url = new URL(location.href);
  url.search = '';
  url.hash = route.ecran === 'accueil' ? '' : `e=${cleDe(route)}&c=${code}`;
  const adresse = route.ecran === 'accueil' ? url.href.replace(/#$/, '') : url.href;
  history.replaceState({ mpb: true, route, de: etatCourant()?.de } satisfies Etat, '', adresse);
}

export function pousser(route: Route, depuis: Route): void {
  history.pushState({ mpb: true, route, de: cleDe(depuis) } satisfies Etat, '');
}

/** Vrai si l'entrée précédente de l'historique est cet écran : un retour en arrière suffit. */
export const vientDe = (cible: Route) => etatCourant()?.de === cleDe(cible);
/** Vrai si un retour en arrière reste dans le site. */
export const peutReculer = () => !!etatCourant()?.de;
export const estNotreEntree = () => !!etatCourant();

export interface Nav {
  route: Route;
  aller: (ecran: Ecran, arg?: string | number) => void;
  /** Change d'écran sans ajouter d'étape au retour (plat suivant, rayon suivant). */
  remplacer: (ecran: Ecran, arg?: string | number) => void;
  /** Revient à un écran, sans empiler une étape si l'on en vient. */
  revenir: (ecran: Ecran, arg?: string | number) => void;
}

export const Navigation = createContext<Nav>(null as unknown as Nav);
export const useNav = () => useContext(Navigation);

type LienProps = Omit<JSX.HTMLAttributes<HTMLAnchorElement>, 'href'> & {
  vers: Ecran; arg?: string | number; retour?: boolean; children?: ComponentChildren;
};

/** Lien vers un écran. C'est un vrai lien : il s'ouvre aussi dans un nouvel onglet. */
export function Lien({ vers, arg = '', retour, onClick, children, ...reste }: LienProps) {
  const nav = useNav();
  return (
    <a
      {...reste}
      href={`#e=${cleDe({ ecran: vers, arg: String(arg) })}`}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
        e.preventDefault();
        onClick?.(e);
        (retour ? nav.revenir : nav.aller)(vers, arg);
      }}
    >
      {children}
    </a>
  );
}
