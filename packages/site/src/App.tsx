import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { genererSession, menuDeLaSession, TYPES_REPAS } from '@batchcooking/engine';
import { catalogue } from './donnees.ts';
import { ecrireDrive, lireDrive } from './drive.ts';
import { Accueil, NOM } from './ecrans/Accueil.tsx';
import { Courses, Emporter, Magasin, Placard, resteAPrendre, type Liste } from './ecrans/Courses.tsx';
import { Cuisine } from './ecrans/Cuisine.tsx';
import { Phrase } from './ecrans/Phrase.tsx';
import { Bandes, Menu, MenuVide, Plats, Recette } from './ecrans/Plats.tsx';
import { Appareils, Enfant, Gouts, Repas, Temps } from './ecrans/Reglages.tsx';
import { Semaine } from './ecrans/Semaine.tsx';
import { Partager, Sommaire } from './ecrans/Sommaire.tsx';
import { configDuLien, configInitiale, decoderConfig, dejaVenu, ecrireCoches, encoderConfig, lireCoches, memoriser, versDemande, type Config } from './etat.ts';
import { brancherImpression, imprimer } from './Impression.tsx';
import { garderAvant, lireAvant, oublierAvant } from './pas/suivi.ts';
import {
  estNotreEntree, Navigation, noterAdresse, pousser, routeInitiale, vientDe, type Ecran, type Nav, type Route,
} from './navigation.tsx';
import { ReperesDesPlats } from './Plat.tsx';
import { platsParJour } from './vue.ts';

/** Petite empreinte d'une chaîne, pour nommer les cases cochées d'une session. */
function empreinte(texte: string): string {
  let h = 5381;
  for (let i = 0; i < texte.length; i++) h = ((h << 5) + h + texte.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/** Écrans qui occupent toute la largeur sur ordinateur ; les autres partagent la page avec le menu. */
const PLEINE_LARGEUR = new Set<Ecran>(['accueil', 'cuisine', 'semaine']);
const TITRES: Record<Ecran, string> = {
  accueil: 'le batch cooking des bébés et des enfants', phrase: 'ma famille', enfant: 'un enfant', gouts: 'goûts et allergies',
  repas: 'les repas', temps: 'mon temps', appareils: 'ma cuisine', plats: 'les plats', recette: 'la recette', menu: 'le menu',
  magasin: 'mon magasin', courses: 'les courses', placard: 'le placard', liste: 'la liste de courses', cuisine: 'la cuisine', semaine: 'la semaine',
  partager: 'partager', sommaire: 'sommaire',
};

function useGrandEcran(): boolean {
  const requete = useMemo(() => matchMedia('(min-width: 960px)'), []);
  const [grand, setGrand] = useState(requete.matches);
  useEffect(() => {
    const maj = () => setGrand(requete.matches);
    requete.addEventListener('change', maj);
    return () => requete.removeEventListener('change', maj);
  }, []);
  return grand;
}

/** Cases cochées d'une session, gardées sur l'appareil. */
function useCoches(cle: string) {
  const [coches, setCoches] = useState(() => lireCoches(cle));
  useEffect(() => setCoches(lireCoches(cle)), [cle]);
  const ecrire = (n: Set<string>) => { setCoches(n); ecrireCoches(cle, n); };
  return {
    coches,
    ajouter: (id: string) => ecrire(new Set(coches).add(id)),
    basculer: (id: string) => { const n = new Set(coches); if (!n.delete(id)) n.add(id); ecrire(n); },
  };
}

export function App() {
  /** Un menu a déjà été commencé sur cet appareil : l'accueil propose de le reprendre. */
  const [connu, setConnu] = useState(dejaVenu);
  const [config, setConfig] = useState<Config>(configInitiale);
  const [route, setRoute] = useState<Route>(routeInitiale);
  const grand = useGrandEcran();
  const modifier = (changement: (c: Config) => Config) => setConfig((c) => changement(c));

  /** Changer un critère compose un nouveau menu ; changer un prénom ou le jour, non. */
  const modifierCriteres = (changement: (c: Config) => Config) => setConfig((c) => {
    const n = changement(c);
    const criteres = (x: Config) => JSON.stringify({
      ...x, nomsCuisiniers: null, jour: null, menu: null, enfants: x.enfants.map((e) => ({ ...e, prenom: '' })),
    });
    return criteres(n) === criteres(c) ? n : { ...n, menu: null };
  });

  /** Essayer la cuisine pas à pas : le menu en cours est mis de côté, pour pouvoir y revenir. */
  const essayer = (nouvelle: Config) => {
    if (!lireAvant()) garderAvant(encoderConfig({ ...config, menu: session ? menuDeLaSession(session) : config.menu }));
    setConfig(nouvelle);
  };
  const quitterEssai = () => {
    const avant = decoderConfig(lireAvant() ?? '');
    oublierAvant();
    if (avant) setConfig(avant);
  };

  // Bouton retour : on change d'écran en gardant les réglages en cours. Lien partagé ouvert dans l'onglet : on le relit.
  useEffect(() => {
    const revenir = () => {
      if (!estNotreEntree()) {
        const c = configDuLien();
        if (c) setConfig(c);
      }
      setRoute(routeInitiale());
    };
    addEventListener('popstate', revenir);
    return () => removeEventListener('popstate', revenir);
  }, []);

  const nav = useMemo<Nav>(() => {
    const vers = (ecran: Ecran, arg: string | number = ''): Route => ({ ecran, arg: String(arg) });
    const aller: Nav['aller'] = (ecran, arg) => { const r = vers(ecran, arg); pousser(r, route); setRoute(r); };
    return {
      route,
      aller,
      remplacer: (ecran, arg) => setRoute(vers(ecran, arg)),
      revenir: (ecran, arg) => (vientDe(vers(ecran, arg)) ? history.back() : aller(ecran, arg)),
    };
  }, [route]);

  const { session, erreur } = useMemo(() => {
    try {
      return { session: genererSession(versDemande(config), catalogue), erreur: null };
    } catch (e) {
      console.error(e);
      return { session: null, erreur: (e as Error).message };
    }
  }, [config]);

  useEffect(() => {
    const complete = { ...config, menu: session ? menuDeLaSession(session) : config.menu };
    noterAdresse(route, encoderConfig(complete));
    // Une simple visite de l'accueil ne compte pas comme un menu commencé.
    if (route.ecran !== 'accueil') setConnu(true);
    if (connu || route.ecran !== 'accueil') memoriser(complete);
  }, [config, session, route]);

  // Nouvel écran : on repart du haut, le titre est annoncé, et la barre du navigateur prend la couleur du fond.
  const premier = useRef(true);
  useEffect(() => {
    document.title = `${NOM} : ${TITRES[route.ecran]}`;
    const ecran = document.querySelector('.ecran');
    if (ecran) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(ecran).backgroundColor);
    if (premier.current) { premier.current = false; return; }
    scrollTo(0, 0);
    document.querySelector<HTMLElement>('.ecran h1')?.focus({ preventScroll: true });
  }, [route]);

  // Les cases cochées suivent le contenu de la session : mêmes plats, mêmes portions, mêmes coches.
  const cle = useMemo(() => empreinte(JSON.stringify(
    session?.recettes.map((r) => [r.type, r.recette.id, r.parts.map((p) => [p.enfant, p.repas, p.portionG])]) ?? [],
  )), [session]);
  const pris = useCoches(cle);
  const ouverts = useCoches(`${cle}:drive`);
  const [drive, setDrive] = useState(lireDrive);
  const liste: Liste = {
    pris: pris.coches, prendre: pris.basculer, ouverts: ouverts.coches, noterOuvert: ouverts.ajouter,
    drive, changerDrive: (d) => { setDrive(d); ecrireDrive(d); },
  };

  const papier = useRef({ session, config, cle });
  papier.current = { session, config, cle };
  useEffect(() => brancherImpression(() => {
    const p = papier.current;
    return p.session ? { ...p, session: p.session } : null;
  }), []);

  if (!session) return <main><section class="ecran ton-rouge"><div class="corps"><h1 class="enorme">Une erreur est survenue.</h1><p>{erreur}</p></div></section></main>;

  const rien = TYPES_REPAS.every((t) => config.repas[t] === 0);
  const vide = session.recettes.length === 0;
  const courses: Ecran = drive.choisi ? 'courses' : 'magasin';
  const { ecran, arg } = route;
  const reglage = { config, modifier: modifierCriteres };
  const plat = { session, config, modifier };
  const sansMenu = vide && ['plats', 'recette', 'menu', 'magasin', 'courses', 'placard', 'liste', 'cuisine', 'semaine'].includes(ecran);

  const contenu = () => {
    if (sansMenu) return <MenuVide session={session} rien={rien} />;
    switch (ecran) {
      case 'accueil': return <Accueil connu={connu} />;
      case 'enfant': return config.enfants[Number(arg) || 0] ? <Enfant {...reglage} index={Number(arg) || 0} /> : <Phrase {...reglage} grand={grand} courses={courses} />;
      case 'gouts': return <Gouts {...reglage} arg={arg} />;
      case 'repas': return <Repas {...reglage} />;
      case 'temps': return <Temps {...reglage} />;
      case 'appareils': return <Appareils {...reglage} />;
      case 'plats': return <Plats {...plat} arg={arg} />;
      case 'recette': return <Recette session={session} config={config} id={arg} />;
      case 'menu': return <Menu {...plat} grand={grand} courses={courses} />;
      case 'magasin': return <Magasin liste={liste} />;
      case 'courses': return <Courses session={session} config={config} liste={liste} arg={arg} />;
      case 'placard': return <Placard session={session} config={config} liste={liste} />;
      case 'liste': return <Emporter session={session} config={config} liste={liste} courses={courses} imprimer={imprimer} />;
      case 'cuisine': return <Cuisine session={session} config={config} cle={cle} arg={arg} essayer={essayer} quitterEssai={quitterEssai} />;
      case 'semaine': return <Semaine session={session} config={config} imprimer={() => imprimer('etiquettes')} />;
      case 'partager': return <Partager config={{ ...config, menu: menuDeLaSession(session) }} imprimer={imprimer} />;
      case 'sommaire': return <Sommaire session={session} config={config} reste={resteAPrendre(session, pris.coches)} courses={courses} />;
      default: return <Phrase {...reglage} grand={grand} courses={courses} />;
    }
  };
  const aCote = grand && !vide && !PLEINE_LARGEUR.has(ecran);
  return (
    <Navigation.Provider value={nav}>
      <ReperesDesPlats session={session}>
        <main class={aCote ? 'scene double' : 'scene'}>
          {contenu()}
          {aCote && <aside aria-label="Le menu"><Bandes plats={platsParJour(session, config)} /></aside>}
        </main>
      </ReperesDesPlats>
    </Navigation.Provider>
  );
}
