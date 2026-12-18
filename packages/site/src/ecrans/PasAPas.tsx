// La cuisine pas à pas : un geste par écran, dans l'ordre choisi par le moteur (packages/engine/src/pas.ts).
// Un verbe, une quantité qui se compte, un récipient, un signe que c'est bon. Les minuteurs ne tournent que pour
// les cuissons, jamais pour les mains.

import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  alertes, bloquants, cuissonsDuGeste, limiteFroid, PAUSE_MIN, prevoir, viandeDehors,
  type Alerte, type CuissonEnCours, type Etape, type Geste, type PlanPas, type Session,
} from '@batchcooking/engine';
import { catalogue } from '../donnees.ts';
import type { Config } from '../etat.ts';
import { duree, pluriel } from '../format.ts';
import { Lien, useNav } from '../navigation.tsx';
import { dessinDuGeste } from '../pas/dessins.ts';
import { heureEnMots, lireAvant, useSuivi, versHeure, type Suivi } from '../pas/suivi.ts';
import { preparerSon, useEcranAllume, useSonnerie } from '../pas/veille.ts';
import { useReperes } from '../Plat.tsx';
import { Action, Coche, Ecran, Fleche, Interrupteur, MotABarrer, Pied, Remarques } from '../ui.tsx';
import { enLettres, enumerer, majuscule } from '../vue.ts';

const ACTES = ['On épluche', 'On coupe', 'On façonne', 'On souffle', 'On remplit'];
const ACTE_DU_GENRE: Partial<Record<Geste['genre'], number>> = {
  eplucher: 1, raper: 1, couper: 2, viande: 2, laver: 2, facon: 3, etiquettes: 4, remplir: 5, mixer: 5, fin: 5,
};
const TONS_ACTE = ['ambre', 'jaune', 'bleu', 'rose', 'vert'];
/** Couleurs de .teinte-1 à .teinte-8, pour dessiner les boîtes. Le jaune est éclairci : l'écran de fin est jaune. */
const COULEURS = ['#1d4fd8', '#ffe9a8', '#c22f1c', '#8fb4ff', '#0d6e5a', '#f4b6c8', '#5a2ca0', '#ff8a3d'];

interface Props { session: Session; config: Config; cle: string; quitterEssai: () => void }
interface Commun extends Props {
  plan: PlanPas; suivi: Suivi; aide: string | null;
  /** Arrête la session pour de bon, rend les plats d'avant l'essai et revient à l'accueil. */
  arreter: () => void;
}

/** Le signe que c'est bon, en toutes lettres là où l'on ne dessine pas la taille des cubes. */
const signe = (g: Geste) => (g.taille ? 'Des cubes d\'un centimètre de côté.' : g.bon);
const minuscule = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** L'aîné qui peut aider : à partir de trois ans, on rince, on roule, on colle. */
function assistant(config: Config): { nom: string | null } | null {
  const grands = config.enfants.filter((e) => e.ageMois >= 36 && e.ageMois < 168).sort((a, b) => b.ageMois - a.ageMois);
  return grands[0] ? { nom: grands[0].prenom.trim() || null } : null;
}

export function PasAPas(props: Props) {
  const plan = props.session.pas!;
  const nav = useNav();
  const suivi = useSuivi(plan, props.cle);
  const grand = assistant(props.config);
  const aide = grand && suivi.reglages.aide ? grand.nom ?? 'votre enfant' : null;
  const arreter = () => { suivi.effacer(); if (lireAvant()) props.quitterEssai(); nav.aller('accueil'); };
  const commun: Commun = { ...props, plan, suivi, aide, arreter };
  const { arg } = nav.route;
  const enRoute = !!suivi.memoire && !suivi.finie;

  // Ce qui change de couleur sans changer d'écran : la barre du navigateur suit, et on remonte en haut du geste.
  const repere = `${arg}|${suivi.courant?.cle ?? suivi.suite.type}|${suivi.etat.arret ?? ''}`;
  useEffect(() => {
    const ecran = document.querySelector('.ecran');
    if (ecran) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(ecran).backgroundColor);
    if (arg === 'geste') { scrollTo(0, 0); document.querySelector<HTMLElement>('.ecran h1')?.focus({ preventScroll: true }); }
  }, [repere]);

  // Le bouton retour du téléphone mène à « Sortez tout » ou au plan : une session en route n'y repart pas de zéro.
  if (arg === 'sortir' && !enRoute) return <Sortir {...commun} />;
  if (arg === 'plan' && !enRoute) return <Plan {...commun} />;
  if (suivi.memoire) {
    if (arg === 'gestes') return <TousLesGestes {...commun} />;
    if (arg === 'geste') return suivi.finie ? <Bilan {...commun} /> : <EnCuisine {...commun} />;
    if (arg === 'bilan' && suivi.finie) return <Bilan {...commun} />;
  }
  return <Depart {...commun} grand={grand} />;
}

// ---------- Avant ----------

/** Une action qui efface : on la confirme d'abord, sur place. */
function Confirmer({ libelle, detail, question, texte, oui, faire }: {
  libelle: string; detail?: string; question: string; texte: string; oui: string; faire: () => void;
}) {
  const [ouvert, setOuvert] = useState(false);
  const non = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (ouvert) non.current?.focus(); }, [ouvert]);
  if (!ouvert) {
    return (
      <button type="button" class="rang-lien" onClick={() => setOuvert(true)}>
        <span><span class="moyen">{libelle}</span>{detail && <span class="detail">{detail}</span>}</span><Fleche />
      </button>
    );
  }
  return (
    <div class="confirmer" role="group" aria-label={question}>
      <p class="moyen">{question}</p>
      <p>{texte}</p>
      <div class="deux-choix">
        <button type="button" class="oui" onClick={faire}>{oui}</button>
        <button type="button" ref={non} onClick={() => setOuvert(false)}>Non</button>
      </div>
    </div>
  );
}

/** Arrêter la session : ce qui s'efface, ce qui revient, et le feu à couper s'il chauffe encore. */
function ArreterLaSession({ suivi, arreter }: Pick<Commun, 'suivi' | 'arreter'>) {
  const chauffe = [...suivi.etat.cuissons.values()].some((x) => x.c.sur);
  return (
    <Confirmer
      libelle="Arrêter la session" detail="et revenir à l'accueil" question="Arrêter pour de bon ?" oui="Oui, j'arrête" faire={arreter}
      texte={[
        'Les gestes faits et les minuteurs s\'effacent.',
        lireAvant() ? 'Vos plats d\'avant l\'essai reviennent.' : '',
        chauffe ? 'Éteignez d\'abord ce qui chauffe.' : '',
      ].filter(Boolean).join(' ')}
    />
  );
}

function Depart({ session, config, plan, suivi, grand, aide, quitterEssai, arreter }: Commun & { grand: { nom: string | null } | null }) {
  const nav = useNav();
  // La durée du pas à pas : celle de ses gestes, qui se chevauchent mieux que les tâches du déroulé.
  const prevu = useMemo(() => prevoir(plan).dureeMin, [plan]);
  const { reglages, regler, memoire, finie, courant, finPrevue } = suivi;
  const dormeurs = config.enfants.length - (aide ? 1 : 0);
  const titre = !reglages.sieste || dormeurs < 1 ? 'On y va ?' : dormeurs === 1 ? 'Ça dort. On y va ?' : 'Ils dorment. On y va ?';
  const bruit = plan.gestes.some((g) => g.genre === 'mixer');
  const plats = session.recettes.length;

  if (memoire && !finie) {
    return (
      <Ecran ton="noir" classe="pas-arret" pied={<Pied><Action vers="cuisine" arg="geste" ton="jaune" icone="fleche" onClick={preparerSon}>Je reprends</Action></Pied>}>
        <h1 tabIndex={-1} class="enorme jaune">Une session est en route.</h1>
        <p class="chapo">On en était à : {courant ? minuscule(courant.court) : 'souffler'}.</p>
        <p class="moyen">Fini vers {versHeure(suivi.heure(finPrevue))}</p>
        <div class="bas-de-corps">
          <Confirmer
            libelle="Tout recommencer" detail="depuis « Sortez tout »" question="Tout recommencer ?" oui="Oui, recommencer"
            texte="Les gestes faits et les minuteurs s'effacent." faire={() => { suivi.effacer(); nav.remplacer('cuisine'); }}
          />
          <ArreterLaSession suivi={suivi} arreter={arreter} />
        </div>
      </Ecran>
    );
  }
  return (
    <Ecran ton="noir" pied={<Pied><Action vers="cuisine" arg="sortir" ton="jaune" icone="fleche">Je sors tout</Action></Pied>}>
      <h1 tabIndex={-1} class="enorme jaune">{titre}</h1>
      <div>
        <p class="heure-geante">{duree(prevu)}</p>
        <p class="moyen">Fini vers {versHeure(new Date(Date.now() + prevu * 60000))}</p>
      </div>
      <p class="chapo">
        {enLettres(plats)} {plats > 1 ? 'plats' : 'plat'}, {pluriel(plan.boites, 'boîte')}, un geste à la fois. Vous n'avez rien à retenir.
      </p>
      <Remarques liste={session.avertissements.filter((a) => a.startsWith('Allergie'))} />
      <div class="bas-de-corps interrupteurs">
        <Interrupteur
          titre="Mode sieste" detail="Aucun son : l'écran clignote quand ça sonne." oui={reglages.sieste}
          changer={() => regler({ ...reglages, sieste: !reglages.sieste })}
        />
        {grand && (
          <Interrupteur
            titre={grand.nom ? `${grand.nom} ne dort pas` : 'Un grand ne dort pas'} detail="Je lui garde les gestes à sa portée." oui={reglages.aide}
            changer={() => regler({ ...reglages, aide: !reglages.aide })}
          />
        )}
        <p class="gras">{bruit ? 'Un seul geste bruyant, le mixeur : à la toute fin, ou au réveil.' : 'Aucun mixeur aujourd\'hui : rien ne réveillera personne.'}</p>
        <p class="petit discret">Les durées des gestes sont estimées : les vôtres serviront à les corriger.</p>
        <Lien vers="cuisine" arg="deroule" class="lien">Voir plutôt le déroulé minuté</Lien>
        {finie && <Lien vers="cuisine" arg="bilan" class="lien">Revoir mes temps</Lien>}
        {lireAvant() && <button type="button" class="lien" onClick={() => { quitterEssai(); nav.aller('menu'); }}>Revenir à mes autres plats</button>}
      </div>
    </Ecran>
  );
}

function Sortir({ plan }: Commun) {
  const [sortis, setSortis] = useState<ReadonlySet<string>>(new Set());
  const { legumes, placard, ustensiles, auFroid } = plan.sortir;
  const casseroles = useMemo(() => prevoir(plan).casseroles, [plan]);
  const basculer = (x: string) => { const n = new Set(sortis); if (!n.delete(x)) n.add(x); setSortis(n); };
  const groupes = ([
    ['Légumes et fruits', legumes], ['Placard', placard],
    ['Ustensiles', [...(casseroles ? [pluriel(casseroles, 'casserole')] : []), ...ustensiles]],
  ] as [string, string[]][]).filter(([, l]) => l.length);
  const ou = (lieu: 'frigo' | 'congelateur') => auFroid.filter((x) => x.ou === lieu).map((x) => x.nom);
  const froid = [ou('frigo').length ? `au frigo ${enumerer(ou('frigo'))}` : '', ou('congelateur').length ? `au congélateur ${enumerer(ou('congelateur'))}` : ''].filter(Boolean);
  return (
    <Ecran ton="ambre" classe="pas-sortir" pied={<Pied><Action vers="cuisine" arg="plan" icone="coche">Tout est là</Action></Pied>}>
      <h1 tabIndex={-1} class="t1">Sortez tout.</h1>
      {froid.length > 0 && <p class="encart">Pas encore : laissez {froid.join(', et ')}. Je vous dirai quand.</p>}
      {groupes.map(([nom, liste]) => (
        <div key={nom} class="groupe-sortir">
          <h2 class="etiquette-champ">{nom}</h2>
          <div class="mots">{liste.map((x) => <MotABarrer key={x} barre={sortis.has(x)} onClick={() => basculer(x)}>{x}</MotABarrer>)}</div>
        </div>
      ))}
    </Ecran>
  );
}

/** Durée de chaque temps de la session, d'après le plan. */
function tempsParActe(etapes: Etape[], total: number): { acte: number; min: number }[] {
  const actes = [...new Set(etapes.map((e) => e.acte))].sort();
  const debut = (a: number) => Math.min(...etapes.filter((e) => e.acte === a).map((e) => e.debut));
  return actes.map((acte, i) => ({ acte, min: Math.round((actes[i + 1] ? debut(actes[i + 1]!) : total) - debut(acte)) }));
}

function Plan({ plan, suivi, aide }: Commun) {
  const nav = useNav();
  const { etapes, dureeMin } = useMemo(() => prevoir(plan), [plan]);
  const temps = tempsParActe(etapes, dureeMin);
  const pause = Math.round(Math.max(0, ...etapes.filter((e) => e.cle === 'pause').map((e) => e.fin - e.debut)));
  const facon = plan.gestes.find((g) => g.genre === 'facon' && g.nombre);
  const promesse = (acte: number) => [
    plan.gestes.some((g) => g.genre === 'lancer' && !g.apres.length && !g.pour) ? 'Une casserole cuit déjà pendant ce temps.' : 'Une fois pour toutes.',
    'Ensuite, le couteau est rangé.',
    aide && facon ? `${majuscule(aide)} peut rouler les boulettes.` : 'Les mains dans le saladier.',
    pause >= PAUSE_MIN ? `Les étiquettes, puis ${pause} minutes pour vous.` : 'Les étiquettes, et on se pose.',
    `${pluriel(plan.boites, 'boîte')}, enfant par enfant.`,
  ][acte - 1]!;
  return (
    <Ecran
      ton="noir" classe="pas-plan"
      pied={<Pied><Action ton="jaune" icone="fleche" onClick={() => { preparerSon(); suivi.demarrer(); nav.aller('cuisine', 'geste'); }}>Premier geste</Action></Pied>}
    >
      <header>
        <h1 tabIndex={-1} class="t1">{temps.length > 1 ? `${enLettres(temps.length)} temps, dans cet ordre` : 'Un seul temps'}</h1>
        {!('wakeLock' in navigator) && <p class="petit">Votre téléphone va se mettre en veille : réglez son verrouillage automatique sur « jamais » le temps de la session.</p>}
      </header>
      <ol>
        {temps.map(({ acte, min }) => (
          <li key={acte} class={`ton-${TONS_ACTE[acte - 1]}`} style={{ flexGrow: min + 14 }}>
            <span><span class="grand">{ACTES[acte - 1]}</span><span class="detail">{promesse(acte)}</span></span>
            <span class="moyen">{min} min</span>
          </li>
        ))}
      </ol>
    </Ecran>
  );
}

// ---------- Pendant ----------

/** Couleur du geste : celle de son plat, ou l'ambre de ce qui sert à tous. */
function useCouleur() {
  const reperes = useReperes();
  return (plats: string[]) => (plats.length === 1 ? reperes.get(plats[0]!)?.classe ?? 'ton-ambre' : 'ton-ambre');
}

const resteEnMots = (min: number) => (min > 1 ? `${Math.ceil(min)} min` : `${Math.max(0, Math.ceil(min * 60))} s`);

const IconePause = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="4" y="3" width="6" height="18" /><rect x="14" y="3" width="6" height="18" /></svg>
);
const IconeRetour = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="square" aria-hidden="true"><path d="M21 12H4M11 5l-7 7 7 7" /></svg>
);
const IconeCloche = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="square" aria-hidden="true"><path d="M6 10a6 6 0 0 1 12 0v5l2 3H4l2-3zM10 21h4" /></svg>
);

function Dessin({ geste, plan, nombre, boites }: { geste: string; plan: PlanPas; nombre?: number; boites?: string[] }) {
  const g = plan.gestes.find((x) => x.cle === geste);
  const id = g?.plats.length === 1 ? g.plats[0]! : undefined;
  const methode = id ? plan.methodes[id] : undefined;
  // Gestes rédigés par le moteur : un dessin par récipient, avec les vrais ingrédients du plat.
  const redige = !!g && !!id && (plan.auto.includes(id) || g.cle.endsWith('/bol'));
  const ingredients = redige ? catalogue.recettes.find((r) => r.id === id)?.ingredients.map((l) => l.id) : undefined;
  const svg = dessinDuGeste(geste, methode, { nombre: nombre ?? g?.nombre, parts: g?.plats.length, boites, ...(redige ? { genre: g.genre, ingredients } : {}) });
  return (
    <div class="geste-image" aria-hidden="true">
      {svg && <svg viewBox="12 2 384 304" preserveAspectRatio="xMaxYMid meet" dangerouslySetInnerHTML={{ __html: svg }} />}
    </div>
  );
}

/** Avancement, heure de fin et cuissons en cours : toujours en haut, toujours au même endroit. */
function EnTete({ plan, suivi, appel, ouvrir, liste }: { plan: PlanPas; suivi: Suivi; appel: boolean; ouvrir: (id: string) => void; liste: () => void }) {
  const { etat, t, finPrevue, heure, reste } = suivi;
  const couleur = useCouleur();
  const barres = [1, 2, 3, 4, 5].flatMap((a) => {
    const gestes = plan.gestes.filter((g) => ACTE_DU_GENRE[g.genre] === a);
    if (!gestes.length) return [];
    const total = gestes.reduce((s, g) => s + g.min, 0);
    return [{ a, part: gestes.filter((g) => etat.faits.has(g.cle) || etat.plusTard.has(g.cle)).reduce((s, g) => s + g.min, 0) / total }];
  });
  const cuissons = [...etat.cuissons.values()].filter((x) => x.c.sur);
  return (
    <header class="pas-tete">
      <button type="button" class="temps" aria-label="Tous les gestes" onClick={liste}>{barres.map(({ a, part }) => <span key={a}><i style={{ width: `${Math.round(part * 100)}%` }} /></span>)}</button>
      <p class="ou"><span>{ACTES[(reste[0]?.acte ?? 5) - 1]}</span><span>fini vers {versHeure(heure(finPrevue))}</span></p>
      {cuissons.length > 0 && (
        <div class={`cuissons ${cuissons.length === 1 ? 'seule' : ''} ${appel ? 'appel' : ''}`}>
          {cuissons.map((x) => {
            const manque = x.fin - t;
            const pret = manque <= 0;
            return (
              <button key={x.c.id} type="button" class={`cuisson ${pret ? 'prete' : ''} ${couleur([x.c.recetteId])}`} onClick={() => ouvrir(x.c.id)}>
                <span>{x.c.nom}</span>
                <strong>{pret ? (x.c.vide ? 'chaud' : 'prêt') : resteEnMots(manque)}</strong>
                <i style={{ width: `${pret ? 100 : Math.max(2, Math.min(100, (100 * (t - x.lance)) / Math.max(x.fin - x.lance, 0.1)))}%` }} />
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}

function Panneau({ titre, fermer, children }: { titre: string; fermer: () => void; children: ComponentChildren }) {
  return (
    <div class="panneau" role="dialog" aria-label={titre}>
      <div class="panneau-tete"><h2>{titre}</h2><button type="button" class="lien" onClick={fermer}>Fermer</button></div>
      {children}
    </div>
  );
}

function EnCuisine(props: Commun) {
  const { plan, suivi } = props;
  const { etat, suite, courant, t, reglages } = suivi;
  const tenu = useEcranAllume(true);
  const [panneau, setPanneau] = useState<string | null>(null);
  const [liste, setListe] = useState(false);
  /** Geste déjà fait qu'on relit. La cuisine continue derrière : minuteurs et sonneries restent là. */
  const [revoir, setRevoir] = useState<string | null>(null);
  const cle = courant?.cle ?? 'pause';
  useEffect(() => { setPanneau(null); setListe(false); }, [cle, revoir]);
  useEffect(() => { if (revoir && !etat.faits.has(revoir)) setRevoir(null); }, [etat]);
  const faits = [...etat.faits.keys()];
  const avant = (de: string | null) => { const i = de ? faits.indexOf(de) : faits.length; return i > 0 ? faits[i - 1]! : null; };
  const apres = (de: string) => faits[faits.indexOf(de) + 1] ?? null;
  // Glisser vers la droite : le geste d'avant. Vers la gauche, en relisant : on revient vers le présent.
  const depart = useRef<{ x: number; y: number } | null>(null);
  const glisser = {
    onTouchStart: (ev: TouchEvent) => { const p = ev.touches[0]; depart.current = p ? { x: p.clientX, y: p.clientY } : null; },
    onTouchEnd: (ev: TouchEvent) => {
      const d = depart.current; const p = ev.changedTouches[0];
      depart.current = null;
      if (!d || !p || Math.abs(p.clientY - d.y) > 60) return;
      if (p.clientX - d.x > 80) { const x = avant(revoir); if (x) setRevoir(x); }
      if (p.clientX - d.x < -80 && revoir) setRevoir(apres(revoir));
    },
  };
  const finies = [
    ...[...etat.cuissons.values()].filter((x) => !x.c.muette && x.reste === undefined && x.fin <= t).map((x) => x.c.id),
    // La pause est finie : on prévient aussi quand rien n'a sonné (le four à allumer).
    ...(courant && suite.depuis > etat.dernier ? [`geste:${cle}`] : []),
  ];
  const appel = useSonnerie(etat.arret === undefined ? finies : [], !reglages.sieste);
  if (etat.arret !== undefined) return <Arret {...props} />;

  const cuisson = panneau ? etat.cuissons.get(panneau) : undefined;
  const precedent = avant(null);
  const cadre: AvecCadre = {
    enTete: <EnTete plan={plan} suivi={suivi} appel={appel} ouvrir={setPanneau} liste={() => setListe(!liste)} />, tenu,
    pause: () => suivi.noter({ type: 'arret' }),
    retour: precedent ? () => setRevoir(precedent) : undefined,
    dessus: liste ? <ListeDesGestes plan={plan} suivi={suivi} revoir={setRevoir} fermer={() => setListe(false)} />
      : cuisson && <PanneauCuisson x={cuisson} suivi={suivi} fermer={() => setPanneau(null)} />,
  };
  return (
    <div class="glisser" {...glisser}>
      {appel && reglages.sieste && <div class="eclair" aria-hidden="true" />}
      {revoir
        ? <GesteRevu key={revoir} {...props} {...cadre} cle={revoir} plusAncien={avant(revoir)} revoir={setRevoir} />
        : courant
          ? <UnGeste key={courant.cle} {...props} {...cadre} geste={courant} depuis={suite.depuis} />
          : suite.type === 'attendre' && <Attente {...props} {...cadre} jusque={suite.jusque} depuis={suite.depuis} passable={suite.passable} />}
    </div>
  );
}

/** Tous les gestes, ouverts depuis la barre d'avancement : les faits (dans l'ordre réel), le geste en cours, la suite. */
function ListeDesGestes({ plan, suivi, revoir, fermer }: { plan: PlanPas; suivi: Suivi; revoir: (cle: string) => void; fermer: () => void }) {
  const couleur = useCouleur();
  const parCle = useMemo(() => new Map(plan.gestes.map((g) => [g.cle, g])), [plan]);
  const faits = [...suivi.etat.faits.keys()].flatMap((cle) => parCle.get(cle) ?? []);
  const reste = suivi.reste.filter((e) => e.cle !== 'pause' && e.cle !== suivi.courant?.cle).flatMap((e) => parCle.get(e.cle) ?? []);
  return (
    <Panneau titre="Tous les gestes" fermer={fermer}>
      <ul class="liste-gestes">
        {faits.map((g) => (
          <li key={g.cle}><button type="button" class="fait" onClick={() => revoir(g.cle)}><Coche /><span class={`pastille ${couleur(g.plats)}`} /><span class="nom">{g.court}</span></button></li>
        ))}
        {suivi.courant && <li class="courant"><span class="point" /><span class={`pastille ${couleur(suivi.courant.plats)}`} /><span class="nom">{suivi.courant.court}</span><span>en cours</span></li>}
        {reste.map((g) => <li key={g.cle} class="a-venir"><span /><span class={`pastille ${couleur(g.plats)}`} /><span class="nom">{g.court}</span></li>)}
      </ul>
    </Panneau>
  );
}

/** Un geste déjà fait, relu. « Je ne l'ai pas fait » le défait : il revient en premier. */
function GesteRevu({ plan, suivi, enTete, dessus, cle, plusAncien, revoir }: Commun & AvecCadre & { cle: string; plusAncien: string | null; revoir: (cle: string | null) => void }) {
  const couleur = useCouleur();
  const [question, setQuestion] = useState(false);
  const { etat, t, noter } = suivi;
  const g = plan.gestes.find((x) => x.cle === cle);
  if (!g) return null;
  const ilYa = Math.max(0, Math.round(t - (etat.faits.get(cle) ?? t)));
  const bloque = bloquants(plan, etat, cle)[0];
  const cuissons = cuissonsDuGeste(plan, etat, cle).filter((x) => x.c.sur);
  const defaire = () => { noter({ type: 'defait', cle }); revoir(null); };
  const classe = `pas revu ${g.genre === 'suite' ? 'ton-noir' : g.genre === 'fin' ? 'ton-jaune' : couleur(g.plats)}`;
  const x = cuissons[0];
  const reponse = !question ? dessus : bloque ? (
    <Panneau titre="Pas tout de suite" fermer={() => setQuestion(false)}>
      <p>« {g.court} » sert déjà à « {bloque.court} », qui est fait. Défaites d'abord ce geste-là.</p>
      <div class="deux-choix"><button type="button" onClick={() => revoir(bloque.cle)}>Voir « {bloque.court} »</button></div>
    </Panneau>
  ) : (
    <Panneau titre={x ? `${x.c.nom} ne cuit pas ?` : 'Défaire ce geste ?'} fermer={() => setQuestion(false)}>
      <p>{x ? `Le minuteur (encore ${resteEnMots(Math.max(0, x.fin - t))}) s'arrête, et ce geste revient en premier.` : 'Ce geste revient en premier.'}</p>
      <div class="deux-choix">
        <button type="button" class="oui" onClick={defaire}>Oui, je défais</button>
        <button type="button" onClick={() => setQuestion(false)}>{x ? 'Non, ça cuit' : 'Non'}</button>
      </div>
    </Panneau>
  );
  return (
    <section class={`ecran ${classe}`}>
      <div class="corps">
        {enTete}
        <p class="deja-fait"><Coche /><span>Déjà fait, {ilYa < 1 ? 'à l\'instant' : `il y a ${pluriel(ilYa, 'minute')}`}. Les minuteurs continuent.</span></p>
        <div class="geste">
          <div class="geste-tete">
            <h1 tabIndex={-1}>{g.titre}</h1>
            {g.reglages.length > 0 && <p class="reglages">{g.reglages.map((y) => <span key={y}>{y}</span>)}</p>}
          </div>
          {g.genre !== 'remplir' && g.genre !== 'mixer' && <Dessin geste={g.cle} plan={plan} />}
          <div class="geste-texte">
            {g.quoi && <p class="quoi">{g.quoi}</p>}
            {signe(g) && <p class="bon"><Coche /><span>{signe(g)}</span></p>}
            {g.parts.map((p, i) => <p key={i}>{p.prenom ?? `Enfant ${p.enfant + 1}`} : {p.boites} × {p.g} g, {p.texte}.</p>)}
            {g.genre !== 'fin' && <div class="geste-plus"><button type="button" class="lien" onClick={() => setQuestion(true)}>Je ne l'ai pas fait</button></div>}
          </div>
        </div>
      </div>
      <div class="pied pied-pas">
        {reponse}
        {plusAncien
          ? <button type="button" class="bouton-sommaire" aria-label="Revoir le geste d'avant" onClick={() => revoir(plusAncien)}><IconeRetour /></button>
          : <span class="bouton-sommaire" aria-hidden="true" />}
        <button type="button" class="action avec-icone ton-jaune" onClick={() => revoir(null)}><span>Retour au geste en cours</span><Fleche /></button>
      </div>
    </section>
  );
}

function PanneauCuisson({ x, suivi, fermer }: { x: CuissonEnCours; suivi: Suivi; fermer: () => void }) {
  const reste = x.fin - suivi.t;
  const faire = (e: Parameters<Suivi['noter']>[0]) => { suivi.noter(e); fermer(); };
  return (
    <Panneau titre={x.c.nom} fermer={fermer}>
      <p>{reste > 0 ? `Encore ${resteEnMots(reste)}, jusqu'à ${heureEnMots(suivi.heure(x.fin))}.` : reste > -1 ? 'Prêt à l\'instant.' : `Prêt depuis ${pluriel(Math.floor(-reste), 'minute')}.`}</p>
      <div class="deux-choix">
        {reste > 0 && <button type="button" onClick={() => faire({ type: 'pret', cuisson: x.c.id })}>C'est déjà prêt</button>}
        <button type="button" onClick={() => faire({ type: 'encore', cuisson: x.c.id, min: Math.max(0, reste) + 3 })}>3 min de plus</button>
      </div>
    </Panneau>
  );
}

interface AvecCadre {
  enTete: ComponentChildren;
  /** L'écran reste-t-il allumé tout seul ? */
  tenu: boolean;
  pause: () => void;
  /** Revoir le geste d'avant, s'il y en a un. */
  retour?: () => void;
  /** Panneau ouvert par-dessus le geste. */
  dessus: ComponentChildren;
}

/** Barre du bas pendant la session : la pause, le geste d'avant, puis le seul bouton qui compte. */
function PiedGeste({ pause, retour, dessus, children }: { pause: () => void; retour?: () => void; dessus?: ComponentChildren; children: ComponentChildren }) {
  return (
    <div class="pied pied-pas">
      {dessus}
      <button type="button" class="bouton-sommaire" aria-label="Pause : je dois m'arrêter" onClick={pause}><IconePause /></button>
      {retour && <button type="button" class="bouton-sommaire retour" aria-label="Revoir le geste d'avant" onClick={retour}><IconeRetour /></button>}
      {children}
    </div>
  );
}

function UnGeste({ plan, suivi, aide, session, config, enTete, tenu, pause, retour, dessus, geste: g, depuis }: Commun & AvecCadre & { geste: Geste; depuis: number }) {
  const couleur = useCouleur();
  const [pourquoi, setPourquoi] = useState(false);
  const [remplies, setRemplies] = useState<ReadonlySet<number>>(new Set());
  const [bruitAccepte, setBruitAccepte] = useState(!suivi.reglages.sieste);
  const { etat, t, noter } = suivi;
  const teinte = couleur(g.plats);
  // Le bouton du geste suivant apparaît sous le doigt : un double appui, mains mouillées, sauterait un geste.
  const [apparu] = useState(() => performance.now());
  const fait = () => { if (performance.now() - apparu > 500) noter({ type: 'fait', cle: g.cle, depuis }); };
  const alerte = alertes(plan, etat, t, g.cle)[0];
  const sonne = g.genre === 'suite';
  const x = sonne ? etat.cuissons.get(g.quand[0]!) : undefined;
  const classe = `pas ${sonne ? 'ton-noir' : g.genre === 'fin' ? 'ton-jaune' : teinte}`;
  const prevenir = alerte && <Alarme alerte={alerte} g={g} suivi={suivi} />;

  if (g.genre === 'mixer' && !bruitAccepte) {
    const plusTard = () => noter({ type: 'plusTard', cle: g.cle });
    return (
      <section class="ecran ton-rouge pas">
        <div class="corps">
          {enTete}
          <h1 tabIndex={-1} class="enorme">Attention, ça va faire du bruit.</h1>
          <p class="chapo">{pluriel(g.min, 'minute')} avec le mixeur. C'est le seul geste bruyant de la session.</p>
          <div class="bas-de-corps">
            <button type="button" class="rang-lien" onClick={() => setBruitAccepte(true)}>
              <span><span class="moyen">Maintenant</span><span class="detail">Porte fermée, et c'est réglé.</span></span><Fleche />
            </button>
            <p class="filet chapo">Sinon, les parts à mixer attendent au frigo. Je vous le rappelle à la fin.</p>
          </div>
        </div>
        <PiedGeste pause={pause} retour={retour} dessus={dessus}><button type="button" class="action avec-icone ton-blanc" onClick={plusTard}><span>Au réveil</span><Fleche /></button></PiedGeste>
      </section>
    );
  }

  const pied = (
    <PiedGeste pause={pause} retour={retour} dessus={pourquoi ? <Panneau titre="Pourquoi ?" fermer={() => setPourquoi(false)}><p>{g.pourquoi}</p></Panneau> : dessus}>
      <button type="button" class={`action avec-icone ${sonne ? teinte : 'ton-noir'}`} onClick={fait}><span>{g.bouton}</span><Coche /></button>
    </PiedGeste>
  );

  if (g.genre === 'remplir' || g.genre === 'mixer') {
    return (
      <section class={`ecran ${classe} pas-remplir`}>
        <div class="corps">
          {enTete}
          {prevenir}
          <div class="geste-tete"><h1 tabIndex={-1}>{g.titre}</h1><p class="chapo">{g.quoi}</p></div>
          <div class="parts">
            {g.parts.map((p, i) => (
              <button
                key={i} type="button" class={`part ${remplies.has(i) ? 'remplie' : ''}`} aria-pressed={remplies.has(i)}
                onClick={() => { const n = new Set(remplies); if (!n.delete(i)) n.add(i); setRemplies(n); }}
              >
                <span>
                  <span class="part-g">{p.boites} × {p.g} g</span>
                  <span class="part-qui">
                    {p.prenom ?? `Enfant ${p.enfant + 1}`}, {g.genre === 'mixer' ? `${minuscule(p.plat)} : ` : ''}{p.texte}
                  </span>
                </span>
                <span class="case">{remplies.has(i) && <Coche />}</span>
              </button>
            ))}
          </div>
        </div>
        {pied}
      </section>
    );
  }

  if (g.genre === 'fin') return <Fin {...{ plan, suivi, session, config, enTete, pied, classe }} />;

  const boulettes = g.cle.endsWith('/sortir') ? Math.max(0, ...plan.gestes.map((y) => (y.genre === 'facon' && y.plats[0] === g.plats[0] ? y.nombre ?? 0 : 0))) : undefined;
  return (
    <section class={`ecran ${classe}`}>
      <div class="corps">
        {enTete}
        {prevenir}
        {sonne && g.urgent && <p class={`bandeau ${teinte}`}><IconeCloche /><span>{g.urgent}</span></p>}
        <div class="geste">
          <div class="geste-tete">
            <h1 tabIndex={-1}>{g.titre}</h1>
            {g.reglages.length > 0 && <p class="reglages">{g.reglages.map((r) => <span key={r}>{r}</span>)}</p>}
          </div>
          <Dessin geste={g.cle} plan={plan} nombre={boulettes} />
          <div class="geste-texte">
            <p class="quoi">{g.quoi}</p>
            <p class="bon">
              <Coche /><span>{g.bon}</span>
              {g.taille && <span class="cube" role="img" aria-label="Un cube d'un centimètre, à peu près grandeur nature" />}
            </p>
            <div class="geste-plus">
              <button type="button" class="lien" aria-expanded={pourquoi} onClick={() => setPourquoi(!pourquoi)}>Pourquoi ?</button>
              {x?.c.sur && <button type="button" class="lien" onClick={() => noter({ type: 'encore', cuisson: x.c.id, min: 3 })}>Encore 3 min</button>}
              {aide && g.aide && <span class="aide-enfant">{majuscule(g.aide.replace('{enfant}', aide))}</span>}
            </div>
            {!tenu && g.genre === 'eplucher' && <p class="petit">L'écran peut s'éteindre tout seul : gardez un œil dessus quand quelque chose cuit.</p>}
          </div>
        </div>
      </div>
      {pied}
    </section>
  );
}

/** Une cuisson a fini pendant un geste. Pressée : un bouton. Patiente : on le dit, et on finit d'abord. */
function Alarme({ alerte: { x, suite, pressee }, g, suivi }: { alerte: Alerte; g: Geste; suivi: Suivi }) {
  const couleur = useCouleur();
  const { noter, t } = suivi;
  if (!pressee) return <p class="attend">{x.c.nom} : c'est prêt. Rien ne presse, finissez d'abord.</p>;
  // Le feu se coupe d'une main. Ce qui ne peut pas attendre (le four, les pâtes) passe devant.
  const devant = suite && !suite.reflexe && (x.c.sur !== 'feu' || x.c.patience <= 1);
  const texte = devant ? `${suite.titre}.` : suite?.reflexe ? `${suite.titre}. ${suite.urgent}.` : x.c.reflexe ?? `${x.c.nom} : c'est prêt.`;
  const agir = () => (devant ? noter({ type: 'urgence', cle: suite.cle })
    : suite?.reflexe ? noter({ type: 'fait', cle: suite.cle, depuis: t }) : noter({ type: 'reflexe', cuisson: x.c.id }));
  return (
    <div class={`alarme ${couleur([x.c.recetteId])}`} role="alert">
      <IconeCloche />
      <p>{texte}</p>
      <button type="button" onClick={agir}>{devant ? 'J\'y vais' : 'C\'est coupé'}</button>
      <span class="hors-vue">Ensuite, vous reprendrez : {g.titre}.</span>
    </div>
  );
}

function Attente({ plan, suivi, enTete, pause, retour, dessus, jusque, depuis, passable }: Commun & AvecCadre & { jusque: number; depuis: number; passable: boolean }) {
  const minutes = Math.max(1, Math.round(jusque - depuis));
  const longue = jusque - depuis >= PAUSE_MIN;
  // Ce qu'on attend vraiment : la cuisson qui mettra fin à la pause.
  const x = [...suivi.etat.cuissons.values()].filter((y) => y.fin > suivi.t && !(y.c.muette && y.c.vide))
    .sort((a, b) => Math.abs(a.fin - jusque) - Math.abs(b.fin - jusque))[0];
  return (
    <section class={`ecran pas ${longue ? 'ton-rose' : 'ton-ambre'}`}>
      <div class="corps">
        {enTete}
        <div class="geste">
          <div class="geste-tete"><h1 tabIndex={-1}>{longue ? `${minutes} minutes pour vous` : 'Juste une minute'}</h1></div>
          <Dessin geste="pause" plan={plan} />
          <div class="geste-texte">
            <p class="quoi">
              {longue
                ? `Rien ne brûle, rien ne déborde. Asseyez-vous ici : ${suivi.reglages.sieste ? 'l\'écran clignotera' : 'ça sonnera'}.`
                : 'Rien à faire de vos mains. La suite arrive toute seule.'}
            </p>
            {x && <p class="bon"><Coche /><span>{x.c.nom} : {x.c.sur ? 'ça finit de cuire.' : 'ça tiédit.'}</span></p>}
            {x && <div class="geste-plus"><button type="button" class="lien" onClick={() => suivi.noter({ type: 'pret', cuisson: x.c.id })}>{x.c.sur ? 'C\'est déjà prêt' : 'C\'est déjà tiède'}</button></div>}
          </div>
        </div>
      </div>
      <PiedGeste pause={pause} retour={retour} dessus={dessus}>
        {passable
          ? <button type="button" class="action avec-icone ton-noir" onClick={() => suivi.noter({ type: 'pasDePause' })}><span>On reprend</span><Fleche /></button>
          : <p class="action ton-noir">Encore {resteEnMots(Math.max(0, jusque - suivi.t))}</p>}
      </PiedGeste>
    </section>
  );
}

// ---------- S'arrêter, reprendre ----------

const froidEnMots = (limite: number, suivi: Suivi) => (suivi.t > limite
  ? 'Le premier plat est cuit depuis plus de deux heures. S\'il est resté hors du frigo, mieux vaut ne pas le garder pour les enfants.'
  : `Tout au froid avant ${heureEnMots(suivi.heure(limite))} : deux heures au plus après la première cuisson.`);

function Arret({ plan, suivi, arreter }: Commun) {
  const couleur = useCouleur();
  const { etat, t, courant } = suivi;
  const absence = t - (etat.arret ?? t);
  // Avant deux minutes, la personne est en train de partir. Après, elle revient.
  const retour = absence >= 2;
  const viande = viandeDehors(plan, etat);
  const cuissons = [...etat.cuissons.values()].filter((x) => x.c.sur);
  const limite = limiteFroid(etat);

  const consigne = (x: CuissonEnCours): string => {
    const reste = x.fin - t;
    if (!retour) {
      if (x.c.sur === 'feu') return x.reste ? 'Coupez le feu. On rallumera.' : 'C\'est cuit : coupez le feu.';
      if (x.c.sur === 'micro-ondes') return 'Il s\'arrête tout seul.';
      if (x.c.sur === 'vapeur' || x.c.sur === 'autocuiseur') return 'Laissez-le finir, il s\'arrête seul.';
      if (x.c.sur === 'airfryer') return 'Il s\'arrête tout seul.';
      if (x.c.vide) return 'Éteignez-le, il est encore vide.';
      return reste > 0 ? `Encore ${resteEnMots(reste)}. Si vous en avez pour plus longtemps, éteignez le four.` : 'Sortez la plaque avant de partir.';
    }
    if (x.c.sur === 'feu') return x.reste ? `à rallumer, encore ${resteEnMots(x.reste)}` : 'cuit, feu coupé';
    if (x.c.vide) return 'à rallumer';
    return reste > 0 ? `encore ${resteEnMots(reste)}` : x.c.sur === 'four' ? 'à sortir tout de suite' : 'prêt, ça attend';
  };

  return (
    <section class="ecran ton-noir pas-arret">
      <div class="corps">
        <h1 tabIndex={-1} class={`enorme ${retour ? 'jaune' : ''}`}>{retour ? 'Rebonjour.' : 'On s\'arrête. Pas de souci.'}</h1>
        {retour && <p class="chapo">{pluriel(Math.round(absence), 'minute')} de pause. On en était à : {courant ? minuscule(courant.court) : 'souffler'}.</p>}
        {viande || cuissons.length > 0 ? (
          <div>
            <p class="gras">{retour ? 'Où en est la cuisine' : 'Avant de quitter la cuisine'}</p>
            <ul class="consignes">
              {viande && <li class="ton-jaune"><span><span class="moyen">Viande crue</span><span>{retour ? 'à ressortir du frigo' : 'Couvrez-la et remettez-la au frigo.'}</span></span></li>}
              {cuissons.map((x) => <li key={x.c.id} class={couleur([x.c.recetteId])}><span><span class="moyen">{x.c.nom}</span><span>{consigne(x)}</span></span></li>)}
            </ul>
          </div>
        ) : <p class="chapo">{retour ? 'Rien n\'est perdu.' : 'Rien ne cuit. Vous pouvez y aller tranquille.'}</p>}
        {limite !== null && limite - t < 30 && <p class="encart-clair">{froidEnMots(limite, suivi)}</p>}
        <div class="bas-de-corps">
          {retour && cuissons.some((x) => x.reste) && <button type="button" class="rang-lien" onClick={suivi.annulerArret}><span class="moyen">Je n'avais rien éteint</span><Fleche /></button>}
          {suivi.memoire!.ev.some((e) => e.type === 'fait') && <button type="button" class="rang-lien" onClick={suivi.annuler}><span class="moyen">Revenir au geste d'avant</span><Fleche /></button>}
          <Lien vers="cuisine" arg="gestes" class="rang-lien"><span class="moyen">Voir tous les gestes</span><Fleche /></Lien>
          <ArreterLaSession suivi={suivi} arreter={arreter} />
        </div>
      </div>
      <Pied><button type="button" class="action avec-icone ton-jaune" onClick={() => { preparerSon(); suivi.noter({ type: 'reprise' }); }}><span>Je reprends</span><Fleche /></button></Pied>
    </section>
  );
}

function TousLesGestes({ plan, suivi }: Commun) {
  const couleur = useCouleur();
  const [lire, setLire] = useState<string | null>(null);
  const parCle = useMemo(() => new Map(plan.gestes.map((g) => [g.cle, g])), [plan]);
  const prevus = useMemo(() => new Map(prevoir(plan).etapes.map((e) => [e.cle, e.acte])), [plan]);
  // Ce qui est fait, dans l'ordre réel, puis ce qui reste, dans l'ordre recalculé.
  const faits = [...suivi.etat.faits.keys()].map((cle) => ({ cle, fait: true, acte: prevus.get(cle) ?? 1 }));
  const reste = suivi.reste.filter((e) => e.cle !== 'pause').map((e) => ({ cle: e.cle, fait: false, acte: e.acte }));
  let acte = 1;
  const lignes = [...faits, ...reste].flatMap((l) => { acte = Math.max(acte, l.acte); const g = parCle.get(l.cle); return g ? [{ ...l, acte, g }] : []; });
  return (
    <Ecran ton="blanc" classe="tous-gestes" pied={<Pied><Action vers="cuisine" arg="geste" icone="fleche" retour>Retour au geste</Action></Pied>}>
      <h1 tabIndex={-1} class="t1">Tous les gestes</h1>
      {[1, 2, 3, 4, 5].filter((a) => lignes.some((l) => l.acte === a)).map((a) => (
        <div key={a}>
          <h2>{ACTES[a - 1]}</h2>
          <ul>
            {lignes.filter((l) => l.acte === a).map(({ cle, fait, g }) => (
              <li key={cle}>
                <button type="button" class={`${fait ? 'fait' : ''} ${cle === suivi.courant?.cle ? 'courant' : ''}`} aria-expanded={lire === cle} onClick={() => setLire(lire === cle ? null : cle)}>
                  <span class={`pastille ${couleur(g.plats)}`} /><span class="nom">{g.court}</span><span>{g.min} min</span>
                </button>
                {lire === cle && (
                  <div class="relire">
                    <p class="gras">{g.titre}{g.reglages.length ? ` (${g.reglages.join(', ')})` : ''}</p>
                    <p>{g.quoi} {signe(g)}</p>
                    {g.parts.map((p, i) => <p key={i}>{p.prenom ?? `Enfant ${p.enfant + 1}`} : {p.boites} × {p.g} g, {p.texte}.</p>)}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Ecran>
  );
}

// ---------- Après ----------

function Fin({ plan, suivi, session, config, enTete, pied, classe }: {
  plan: PlanPas; suivi: Suivi; session: Session; config: Config; enTete: ComponentChildren; pied: ComponentChildren; classe: string;
}) {
  const reperes = useReperes();
  const limite = limiteFroid(suivi.etat);
  const boites = session.recettes.flatMap((r) => {
    const numero = reperes.get(r.recette.id)?.numero ?? 1;
    return Array.from({ length: r.parts.reduce((n, p) => n + p.repas, 0) }, () => COULEURS[(numero - 1) % COULEURS.length]!);
  });
  const mixer = plan.gestes.find((g) => suivi.etat.plusTard.has(g.cle));
  const dort = suivi.reglages.sieste && config.enfants.length > 0;
  const ou = [plan.frigo ? `${plan.frigo} au frigo` : '', plan.congelateur ? `${plan.congelateur} au congélateur` : ''].filter(Boolean);
  return (
    <section class={`ecran ${classe}`}>
      <div class="corps">
        {enTete}
        <div class="geste">
          <div class="geste-tete"><h1 tabIndex={-1}>{pluriel(plan.boites, 'boîte')}.{dort ? ' Et ça dort encore ?' : ' Bravo.'}</h1></div>
          <Dessin geste="fin" plan={plan} boites={boites} />
          <div class="geste-texte">
            <p class="quoi">Posez les couvercles et laissez tiédir un peu. Puis {enumerer(ou)}.</p>
            {limite !== null && <p class="bon"><Coche /><span>{froidEnMots(limite, suivi)}</span></p>}
            {mixer && (
              <p class="attend">
                Au réveil, mixez : {mixer.parts.map((p) => `${minuscule(p.plat)} pour ${p.prenom ?? `l'enfant ${p.enfant + 1}`}, ${p.boites} × ${p.g} g`).join(' ; ')}. En attendant, ces parts vont au frigo.
              </p>
            )}
          </div>
        </div>
      </div>
      {pied}
    </section>
  );
}

function Bilan({ session, plan, suivi, quitterEssai }: Commun) {
  const nav = useNav();
  const [copie, setCopie] = useState<'' | 'ok' | 'non'>('');
  const gestes = new Map(plan.gestes.map((g) => [g.cle, g]));
  const { ev, debut } = suivi.memoire!;
  const arrets = ev.flatMap((e) => (e.type === 'arret' ? [[e.a, ev.find((x) => x.type === 'reprise' && x.a >= e.a)?.a ?? e.a] as const] : []));
  /** Temps passé sur un geste, sans les arrêts. */
  const passe = (de: number, a: number) => a - de - arrets.reduce((s, [x, y]) => s + Math.max(0, Math.min(y, a) - Math.max(x, de)), 0);
  // Un feu coupé d'une main au milieu d'un autre geste ne prend pas de temps : il ne compte pas.
  const temps = ev.flatMap((e) => (e.type === 'fait' && gestes.has(e.cle) ? [{ g: gestes.get(e.cle)!, reel: passe(e.depuis, e.a) }] : []))
    .filter(({ reel }) => reel >= 0.05);
  const total = Math.round(ev.at(-1)?.a ?? 0);
  const pauses = Math.round(arrets.reduce((s, [x, y]) => s + y - x, 0));
  const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  const texte = [
    `Mon Petit Batch, essai du ${new Date(debut).toLocaleDateString('fr-FR')}`,
    `Total : ${total} min${pauses ? `, dont ${pauses} d'arrêt` : ''} (prévu ${session.dureeMin})`,
    `${plan.boites} boîtes ; ${Object.entries(plan.methodes).map(([id, m]) => `${id} (${m})`).join(', ')}`,
    ...temps.map(({ g, reel }) => `${g.court} : ${fmt(reel)} min (prévu ${g.min})`),
  ].join('\n');
  const copier = async () => {
    try { await navigator.clipboard.writeText(texte); setCopie('ok'); } catch { setCopie('non'); }
  };
  return (
    <Ecran ton="vert" pied={<Pied><Action vers="semaine" icone="fleche">Voir la semaine</Action></Pied>}>
      <h1 tabIndex={-1} class="enorme">C'est rangé. Bravo.</h1>
      <div>
        <p class="heure-geante">{duree(total)}</p>
        <p class="chapo">{pauses > 0 ? `Dont ${duree(pauses)} d'arrêt. ` : ''}Le site avait prévu {duree(session.dureeMin)}.</p>
      </div>
      <div class="filet">
        <h2>Vos temps, pour corriger les nôtres</h2>
        <p>Les durées affichées sont des estimations. Rien n'est envoyé : copiez vos temps et collez-les où vous voulez.</p>
        <button type="button" class="rang-lien" onClick={copier}><span class="moyen" aria-live="polite">{copie === 'ok' ? 'Temps copiés' : 'Copier mes temps'}</span><Fleche /></button>
        {copie === 'non' && <textarea class="champ-plein temps-a-copier" readOnly aria-label="Temps à copier" value={texte} onFocus={(e) => (e.target as HTMLTextAreaElement).select()} />}
        <details>
          <summary>Geste par geste</summary>
          <ul class="temps-reels">{temps.map(({ g, reel }) => <li key={g.cle}><span>{g.court}</span><strong>{fmt(reel)} min</strong><span>prévu {g.min}</span></li>)}</ul>
        </details>
      </div>
      {lireAvant() && <button type="button" class="lien" onClick={() => { quitterEssai(); nav.aller('menu'); }}>Revenir à mes autres plats</button>}
    </Ecran>
  );
}

// ---------- Papier ----------

/** La session sur une feuille, dans le même ordre qu'à l'écran. */
export function GestesPapier({ plan }: { plan: PlanPas }) {
  const etapes = prevoir(plan).etapes.filter((e) => e.cle !== 'pause');
  const gestes = new Map(plan.gestes.map((g) => [g.cle, g]));
  return (
    <>
      {[1, 2, 3, 4, 5].filter((a) => etapes.some((e) => e.acte === a)).map((a) => (
        <div key={a}>
          <h2>{ACTES[a - 1]}</h2>
          <ol class="papier-gestes">
            {etapes.filter((e) => e.acte === a).map(({ cle }) => {
              const g = gestes.get(cle)!;
              return (
                <li key={cle}>
                  <strong>{g.titre}</strong>{g.reglages.length ? ` (${g.reglages.join(', ')})` : ''}. {g.quoi} {signe(g)}
                  {g.parts.map((p, i) => <span key={i} class="papier-part">{p.prenom ?? `Enfant ${p.enfant + 1}`} : {p.boites} × {p.g} g, {p.texte}</span>)}
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </>
  );
}
