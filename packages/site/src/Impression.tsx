// Version papier : menu, recettes, courses, déroulé, semaine et étiquettes, ou la liste de courses seule. Rendue
// seulement au moment d'imprimer.

import { render } from 'preact';
import type { Session } from '@batchcooking/engine';
import { LIBELLE_TEXTURE, nomCourt } from './donnees.ts';
import { listeAEmporter, titreDeLaListe } from './ecrans/Courses.tsx';
import { Deroule } from './ecrans/Cuisine.tsx';
import { GestesPapier } from './ecrans/PasAPas.tsx';
import { Etiquettes, Tableau } from './ecrans/Semaine.tsx';
import type { Config } from './etat.ts';
import { duree, grammes } from './format.ts';
import { ReperesDesPlats } from './Plat.tsx';
import { platsParJour, prenomDe } from './vue.ts';

export type Quoi = 'tout' | 'etiquettes' | 'courses';
interface Props { session: Session; config: Config; cle: string }

/** La liste de courses, une case à cocher par article. */
function ListePapier({ session, config, sans }: Omit<Props, 'cle'> & { sans?: ReadonlySet<string> }) {
  return (
    <>
      {listeAEmporter(session, config, sans).map((r) => (
        <div key={r.titre} class="papier-rayon">
          <h2>{r.titre}</h2>
          <ul class="papier-cases">{r.lignes.map((l) => <li key={l.c.id}>{l.texte}</li>)}</ul>
        </div>
      ))}
    </>
  );
}

function Feuilles({ session, config, cle, quoi, sans }: Props & { quoi: Quoi; sans: ReadonlySet<string> }) {
  const plats = platsParJour(session, config);
  const etiquettes = <section><h1>Étiquettes</h1><Etiquettes session={session} config={config} /></section>;
  if (quoi === 'etiquettes') return <ReperesDesPlats session={session}>{etiquettes}</ReperesDesPlats>;
  if (quoi === 'courses') return <section class="papier-liste"><h1>{titreDeLaListe(session)}</h1><ListePapier session={session} config={config} sans={sans} /></section>;
  return (
    <ReperesDesPlats session={session}>
      <section>
        <h1>Le menu</h1>
        {session.avertissements.filter((a) => a.startsWith('Allergie')).map((a) => <p key={a}><strong>{a}</strong></p>)}
        <Tableau session={session} config={config} />
      </section>
      <section>
        <h1>Les recettes</h1>
        {plats.map(({ r, quand }) => (
          <article key={r.recette.id}>
            <h2>{r.recette.nom}</h2>
            <p>{quand}. {r.parts.map((p) => `${prenomDe(config, p.enfant)} : ${p.repas} × ${p.portionG} g, ${LIBELLE_TEXTURE[p.texture]}. ${p.note ?? ''}`).join(' ')}</p>
            <p><strong>{r.ingredients.map((i) => `${grammes(i.g)} ${nomCourt(i.nom).toLowerCase()}`).join(', ')}.</strong></p>
            <ol>{r.recette.etapes.map((e) => <li key={e}>{e}</li>)}</ol>
            <p>Cuisson : {r.variante.consigne}</p>
          </article>
        ))}
      </section>
      <section>
        <h1>Les courses</h1>
        <ListePapier session={session} config={config} />
      </section>
      <section>
        <h1>Le déroulé, {duree(session.dureeMin)}</h1>
        {session.pas ? <GestesPapier plan={session.pas} /> : <Deroule session={session} config={config} cle={cle} />}
      </section>
      {etiquettes}
    </ReperesDesPlats>
  );
}

let demande: Quoi = 'tout';
let exclus: ReadonlySet<string> = new Set();
/** Imprime. `sans` : articles à laisser hors de la liste de courses seule. */
export function imprimer(quoi: Quoi, sans: ReadonlySet<string> = new Set()): void {
  demande = quoi;
  exclus = sans;
  print();
}

/** Prépare la feuille juste avant l'impression, qu'elle vienne du site ou du menu du navigateur. */
export function brancherImpression(lire: () => Props | null): () => void {
  const zone = document.getElementById('papier')!;
  const avant = () => { const p = lire(); if (p) render(<Feuilles {...p} quoi={demande} sans={exclus} />, zone); };
  const apres = () => { render(null, zone); demande = 'tout'; exclus = new Set(); };
  addEventListener('beforeprint', avant);
  addEventListener('afterprint', apres);
  return () => { removeEventListener('beforeprint', avant); removeEventListener('afterprint', apres); };
}
