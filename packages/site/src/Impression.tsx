// Version papier : menu, recettes, courses, déroulé, semaine et étiquettes. Rendue seulement au moment d'imprimer.

import { render } from 'preact';
import { RAYONS, type Session } from '@batchcooking/engine';
import { LIBELLE_RAYON, LIBELLE_TEXTURE, nomCourt } from './donnees.ts';
import { Deroule } from './ecrans/Cuisine.tsx';
import { GestesPapier } from './ecrans/PasAPas.tsx';
import { Etiquettes, Tableau } from './ecrans/Semaine.tsx';
import type { Config } from './etat.ts';
import { duree, grammes, quantite } from './format.ts';
import { ReperesDesPlats } from './Plat.tsx';
import { platsParJour, prenomDe } from './vue.ts';

export type Quoi = 'tout' | 'etiquettes';
interface Props { session: Session; config: Config; cle: string }

function Feuilles({ session, config, cle, quoi }: Props & { quoi: Quoi }) {
  const plats = platsParJour(session, config);
  const etiquettes = <section><h1>Étiquettes</h1><Etiquettes session={session} config={config} /></section>;
  if (quoi === 'etiquettes') return <ReperesDesPlats session={session}>{etiquettes}</ReperesDesPlats>;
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
        {[...RAYONS, 'placard' as const].map((rayon) => {
          const articles = session.courses.filter((c) => (rayon === 'placard' ? c.placard : !c.placard && c.rayon === rayon));
          return articles.length > 0 && (
            <div key={rayon} class="papier-rayon">
              <h2>{rayon === 'placard' ? 'À vérifier dans le placard' : LIBELLE_RAYON[rayon]}</h2>
              <ul>{articles.map((c) => <li key={c.id}>{nomCourt(c.nom)}, {quantite(c.quantite, c.unite)}</li>)}</ul>
            </div>
          );
        })}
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
export function imprimer(quoi: Quoi): void {
  demande = quoi;
  print();
}

/** Prépare la feuille juste avant l'impression, qu'elle vienne du site ou du menu du navigateur. */
export function brancherImpression(lire: () => Props | null): () => void {
  const zone = document.getElementById('papier')!;
  const avant = () => { const p = lire(); if (p) render(<Feuilles {...p} quoi={demande} />, zone); };
  const apres = () => { render(null, zone); demande = 'tout'; };
  addEventListener('beforeprint', avant);
  addEventListener('afterprint', apres);
  return () => { removeEventListener('beforeprint', avant); removeEventListener('afterprint', apres); };
}
