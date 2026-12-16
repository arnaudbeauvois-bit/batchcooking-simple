// Choisir les plats : un par écran, la recette complète, et le menu d'un seul coup d'œil.

import { useEffect, useRef, useState } from 'preact/hooks';
import { conservationPour, genreDe, menuDeLaSession, platsAEcarter, type Genre, type Methode, type RecetteRetenue, type Session } from '@batchcooking/engine';
import { catalogue, LIBELLE_RESSOURCE, LIBELLE_TEXTURE, nomCourt } from '../donnees.ts';
import { versDemande, type Config } from '../etat.ts';
import { duree, grammes, pluriel } from '../format.ts';
import { Lien, useNav, type Ecran as NomEcran } from '../navigation.tsx';
import { useReperes } from '../Plat.tsx';
import { Action, Assiette, Barres, Ecran, Fleche, Pied, Remarques, tailleTitre } from '../ui.tsx';
import { enLettres, enumerer, nombreDeBoites, platsParJour, prenomDe, type Plat } from '../vue.ts';
import type { Modifier } from './Reglages.tsx';

interface Props { session: Session; config: Config; modifier: Modifier }

const LIBELLE_METHODE: Record<Methode, string> = {
  vapeur: 'à la vapeur', casserole: 'à la casserole', poele: 'à la poêle', four: 'au four', airfryer: "à l'airfryer",
  'micro-ondes': 'au micro-ondes', autocuiseur: "à l'autocuiseur", 'sans-cuisson': 'sans cuisson',
};

const CHOIX: { genre?: Genre; titre: string }[] = [
  { genre: 'animal', titre: 'Avec viande, poisson ou œuf' },
  { genre: 'vegetal', titre: 'Végétarien' },
  { titre: 'Peu importe' },
];

/** « Léo, 2 × 235 g en morceaux » */
const part = (config: Config, p: RecetteRetenue['parts'][number]) =>
  `${prenomDe(config, p.enfant)}, ${p.repas > 1 ? `${p.repas} × ` : ''}${p.portionG} g ${LIBELLE_TEXTURE[p.texture]}`;

const vegetarien = (r: RecetteRetenue) => r.type === 'dejeuner' && genreDe(r.recette, catalogue) === 'vegetal';

/** Écarte un plat et pourvoit sa place ; les autres plats restent tels quels. */
const ecarter = (modifier: Modifier, session: Session, id: string, genre?: Genre) => modifier((c) => ({
  ...c,
  exclues: [...c.exclues, id],
  menu: menuDeLaSession(session).map((p) => (p.id === id ? { ...p, id: null, genre } : p)),
}));

// ---------- Un plat par écran ----------

export function Plats({ session, config, modifier, arg }: Props & { arg: string }) {
  const nav = useNav();
  const reperes = useReperes();
  const plats = platsParJour(session, config);
  const i = Math.min(Math.max(0, Number(arg) || 0), plats.length - 1);
  const [ouvert, setOuvert] = useState(false);
  const depart = useRef<{ x: number; y: number } | null>(null);
  const aller = (k: number) => { if (k >= 0 && k < plats.length) { setOuvert(false); nav.remplacer('plats', k); } };
  const dernier = i === plats.length - 1;

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.('input, select, textarea')) return;
      if (e.key === 'ArrowRight') aller(i + 1);
      if (e.key === 'ArrowLeft') aller(i - 1);
      if (e.key === 'Escape') setOuvert(false);
    };
    addEventListener('keydown', touche);
    return () => removeEventListener('keydown', touche);
  });

  const plat = plats[i];
  if (!plat) return null;
  const { r, quand } = plat;
  const dejeuner = r.type === 'dejeuner';
  const changer = (genre?: Genre) => { setOuvert(false); ecarter(modifier, session, r.recette.id, genre); };
  const faute = session.avertissements.find((a) => a.startsWith('Plus aucun'));

  return (
    <Ecran
      classe={`plat ${reperes.get(r.recette.id)?.classe ?? ''}`}
      pied={(
        <Pied>
          <Action ton="blanc" onClick={() => (dejeuner ? setOuvert(!ouvert) : changer())}>{ouvert ? 'Annuler' : 'Changer'}</Action>
          {dernier ? <Action vers="menu">Garder, fini</Action> : <Action onClick={() => aller(i + 1)}>Garder</Action>}
          {ouvert && (
            <div class="plutot" role="dialog" aria-label="Changer ce plat">
              <h2>Plutôt quoi ?</h2>
              {CHOIX.map((c) => <button key={c.titre} type="button" onClick={() => changer(c.genre)}>{c.titre}</button>)}
            </div>
          )}
        </Pied>
      )}
    >
      <Barres noms={plats.map((p) => p.r.recette.nom)} fait={i} aller={aller} />
      <div
        class="plat-corps"
        onTouchStart={(e) => { const t = e.touches[0]!; depart.current = { x: t.clientX, y: t.clientY }; }}
        onTouchEnd={(e) => {
          const d = depart.current; const t = e.changedTouches[0]!;
          depart.current = null;
          if (!d || Math.abs(t.clientX - d.x) < 60 || Math.abs(t.clientY - d.y) > 60) return;
          aller(t.clientX < d.x ? i + 1 : i - 1);
        }}
      >
        <p class="quand">{quand}{vegetarien(r) ? ', végétarien' : ''}</p>
        <h1 tabIndex={-1} class={tailleTitre(r.recette.nom)}>{r.recette.nom}</h1>
        <Lien vers="recette" arg={r.recette.id} class="plat-image" aria-label={`Voir la recette : ${r.recette.nom}`}><Assiette recette={r.recette} decor /></Lien>
        <div class="plat-bas">
          <p>{r.parts.map((p) => <span key={p.enfant}>{part(config, p)}</span>)}</p>
          <Lien vers="recette" arg={r.recette.id} class="lien">La recette</Lien>
        </div>
        {faute && <p class="faute">{faute}</p>}
      </div>
    </Ecran>
  );
}

// ---------- La recette ----------

export function Recette({ session, config, id }: Omit<Props, 'modifier'> & { id: string }) {
  const reperes = useReperes();
  const r = session.recettes.find((x) => x.recette.id === id);
  const nav = useNav();
  if (!r) {
    return (
      <Ecran ton="noir" pied={<Pied><Action vers="menu">Voir le menu</Action></Pied>}>
        <h1 tabIndex={-1}>Ce plat n'est plus au menu.</h1>
      </Ecran>
    );
  }
  const { recette, variante, appareil } = r;
  const usages = (ing: string) => session.recettes.filter((x) => x.ingredients.some((y) => y.id === ing)).length;
  const rang = platsParJour(session, config).findIndex((p) => p.r === r);
  // La limite suit le plus jeune des enfants servis (24 h et 2 mois avant 3 ans).
  const conservation = conservationPour(recette, Math.min(...r.parts.map((p) => config.enfants[p.enfant]?.ageMois ?? 0)));
  const nomIng = (x: string) => nomCourt(catalogue.ingredients.get(x)?.nom ?? x).toLowerCase();
  return (
    <Ecran
      classe={`recette ${reperes.get(recette.id)?.classe ?? ''}`}
      pied={<Pied><Action onClick={() => nav.revenir('plats', rang)}>Retour au plat</Action></Pied>}
    >
      <h1 tabIndex={-1} class={tailleTitre(recette.nom)}>{recette.nom}</h1>
      <header>
        <p class="chapo">
          {variante.cuissonMin > 0 ? `${duree(variante.cuissonMin)} ` : ''}{LIBELLE_METHODE[variante.methode]}
          {appareil && (variante.methode === 'vapeur' || variante.methode === 'autocuiseur') ? ` (${LIBELLE_RESSOURCE[appareil].toLowerCase()})` : ''}
          , {pluriel(r.parts.reduce((n, p) => n + p.repas, 0), 'portion')}{vegetarien(r) ? ', végétarien' : ''}
        </p>
        <Assiette recette={recette} decor />
      </header>
      <ul class="ingredients">
        {r.ingredients.map((x) => {
          const n = catalogue.ingredients.get(x.id)?.placard ? 1 : usages(x.id);
          return <li key={x.id}><strong>{grammes(x.g).replace('une ', '')}</strong><span>{nomCourt(x.nom)}{n > 1 && <small>dans {n} plats</small>}</span></li>;
        })}
      </ul>
      {r.substitutions.length > 0 && (
        <p>{r.substitutions.map((x) => (x.vers ? `${nomIng(x.de)} remplacé par ${nomIng(x.vers)}. ` : `Sans ${nomIng(x.de)}. `))}</p>
      )}
      <h2>Préparer</h2>
      <ol class="etapes">{recette.etapes.map((e) => <li key={e}>{e}</li>)}</ol>
      <h2>Cuire</h2>
      <p>{variante.consigne}</p>
      <h2>Servir</h2>
      {r.parts.map((p) => <p key={p.enfant}><strong>{part(config, p)}.</strong> {p.note}</p>)}
      <p>
        Se garde {conservation.frigoJours <= 1 ? '24 h' : `${conservation.frigoJours} jours`} au frigo
        {conservation.congelMois > 0 ? `, ${conservation.congelMois} mois au congélateur.` : ', ne se congèle pas.'}
      </p>
    </Ecran>
  );
}

// ---------- Le menu complet ----------

/** Une bande de couleur par plat, dans l'ordre de la semaine. */
export function Bandes({ plats }: { plats: Plat[] }) {
  const reperes = useReperes();
  return (
    <nav class="bandes" aria-label="Les plats du menu">
      {plats.map(({ r, quand }, i) => (
        <Lien key={r.recette.id} vers="plats" arg={i} class={`bande ${reperes.get(r.recette.id)?.classe ?? ''}`}>
          <span class="bande-quand">{quand}</span>
          <span class={`bande-nom ${tailleTitre(r.recette.nom)}`}>{r.recette.nom}</span>
          <Assiette recette={r.recette} decor />
        </Lien>
      ))}
    </nav>
  );
}

export function Menu({ session, config, modifier, grand, courses }: Props & { grand: boolean; courses: NomEcran }) {
  const plats = platsParJour(session, config);
  const { planning, misesEnPlace, avertissements } = session;
  const gain = misesEnPlace.reduce((s, x) => s + x.gainMin, 0);
  return (
    <Ecran ton="noir" classe="menu" pied={<Pied><Action vers={courses} icone="fleche">Faire les courses</Action></Pied>}>
      <header>
        <h1 tabIndex={-1} class="t2">{enLettres(plats.length)} {plats.length > 1 ? 'plats' : 'plat'}, {pluriel(nombreDeBoites(session), 'boîte')}</h1>
        <p class={session.tientDansLeTemps ? '' : 'trop-long'}>{duree(session.dureeMin)}<br />{planning.cuisiniers > 1 ? 'à deux' : 'en cuisine'}</p>
      </header>
      <Remarques liste={avertissements} />
      {!grand && <Bandes plats={plats} />}
      <div class="menu-notes">
        {misesEnPlace.length > 0 && (
          <p>
            <strong>{pluriel(misesEnPlace.length, 'ingrédient préparé', 'ingrédients préparés')} une seule fois</strong> pour plusieurs plats :{' '}
            {enumerer(misesEnPlace.slice(0, 4).map((x) => nomCourt(x.nom).toLowerCase()))}{misesEnPlace.length > 4 ? '…' : ''}.
            {gain >= 2 ? ` Environ ${duree(gain)} de gagnées.` : ''}
          </p>
        )}
        <button type="button" class="rang-lien" onClick={() => modifier((c) => ({
            ...c, graine: c.graine + 1, menu: null,
            // Les plats affichés sont mis de côté : « Reproposer les plats écartés » les fait revenir.
            exclues: [...c.exclues, ...platsAEcarter(versDemande(c), session, catalogue)],
          }))}>
          <span><span class="moyen">Tout changer</span><span class="detail">un autre menu, avec les mêmes envies</span></span><Fleche />
        </button>
        {config.exclues.length > 0 && (
          <button type="button" class="rang-lien" onClick={() => modifier((c) => ({ ...c, exclues: [], menu: menuDeLaSession(session) }))}>
            <span>
              <span class="moyen">Reproposer les plats écartés</span>
              <span class="detail">{pluriel(config.exclues.length, 'plat mis de côté', 'plats mis de côté')}</span>
            </span>
            <Fleche />
          </button>
        )}
      </div>
    </Ecran>
  );
}

/** Aucun plat : on dit pourquoi, et quoi changer. */
export function MenuVide({ session, rien }: { session: Session; rien: boolean }) {
  return (
    <Ecran ton="rouge" pied={<Pied><Action vers="phrase" retour>Revoir la phrase</Action></Pied>}>
      <h1 tabIndex={-1} class="enorme">{rien ? 'Aucun repas demandé.' : 'Aucun plat ne convient.'}</h1>
      {!rien && session.avertissements.map((a) => <p key={a} class="chapo">{a}</p>)}
      <div>
        {([['repas', 'Choisir les repas', 'déjeuners, desserts, goûters'], ['appareils', 'Allumer un appareil', 'plus de cuissons, plus de plats'], ['gouts', 'Revoir les goûts', 'un refus peut devenir « à réessayer »']] as const)
          .filter(([e]) => !rien || e === 'repas')
          .map(([e, titre, detail]) => (
            <Lien key={e} vers={e} class="rang-lien"><span><span class="moyen">{titre}</span><span class="detail">{detail}</span></span><Fleche /></Lien>
          ))}
      </div>
      {!rien && <p class="bilan">Les allergies ne sont jamais assouplies.</p>}
    </Ecran>
  );
}
