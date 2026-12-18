// La cuisine : pas à pas quand on cuisine seul (tous les plats ont leurs gestes), sinon le déroulé minuté à cocher.
// Le déroulé reste à portée depuis l'écran de départ du pas à pas.

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Ressource, Session, Tache } from '@batchcooking/engine';
import { catalogue, LIBELLE_RESSOURCE, nomCourt } from '../donnees.ts';
import { ecrireCoches, lireCoches, nomCuisinier, type Config } from '../etat.ts';
import { duree, horloge, quantite } from '../format.ts';
import { NomPlat, TexteAvecPlats, useReperes } from '../Plat.tsx';
import { Action, Ecran, Pied, Remarques } from '../ui.tsx';
import { Essai } from './Essai.tsx';
import { PasAPas } from './PasAPas.tsx';

interface Props { session: Session; config: Config; cle: string }

export function Cuisine({ arg, essayer, quitterEssai, ...props }: Props & {
  arg: string; essayer: (c: Config) => void; quitterEssai: () => void;
}) {
  if (arg === 'essai') return <Essai config={props.config} essayer={essayer} />;
  if (props.session.pas && arg !== 'deroule') return <PasAPas {...props} quitterEssai={quitterEssai} />;
  const { planning } = props.session;
  return (
    <Ecran ton="ambre" classe="cuisine" pied={<Pied><Action vers="semaine" icone="fleche">C'est rangé, la semaine</Action></Pied>}>
      <header class="large">
        <h1 tabIndex={-1} class="t2">{duree(planning.dureeTotaleMin)} en cuisine{planning.cuisiniers > 1 ? ', à deux' : ''}</h1>
      </header>
      {props.session.pas && <div class="large"><Action vers="cuisine" icone="fleche" retour>Cuisiner pas à pas</Action></div>}
      {/* Les risques de mélange entre enfants se jouent ici : on les rappelle avant de commencer. */}
      <div class="large"><Remarques liste={props.session.avertissements.filter((a) => a.startsWith('Allergie'))} /></div>
      <div class="large"><Deroule {...props} /></div>
    </Ecran>
  );
}

export function Deroule({ session, config, cle }: { session: Session; config: Config; cle: string }) {
  const { taches, dureeTotaleMin, cuisiniers } = session.planning;
  const noms = useMemo(() => new Map(session.recettes.map((r) => [r.recette.id, r.recette.nom])), [session]);
  const [vue, setVue] = useState<number | null>(null);
  const [faites, setFaites] = useState(() => lireCoches(`${cle}:deroule`));
  useEffect(() => setFaites(lireCoches(`${cle}:deroule`)), [cle]);
  useEffect(() => { if (vue !== null && vue >= cuisiniers) setVue(null); }, [cuisiniers]);

  const cleTache = (t: Tache) => `${t.type}:${t.recetteId}:${t.ingredientId ?? ''}:${t.cuisinier ?? 0}`;
  const basculer = (t: Tache) => {
    const n = new Set(faites);
    const k = cleTache(t);
    if (n.has(k)) n.delete(k); else n.add(k);
    setFaites(n);
    ecrireCoches(`${cle}:deroule`, n);
  };
  const personne = (c?: number) => nomCuisinier(config, c ?? 0);

  // Couloirs : une ligne par personne, puis une par appareil.
  const couloirs = [
    ...Array.from({ length: cuisiniers }, (_, c) => ({
      cle: `p${c}`, nom: personne(c), taches: taches.filter((t) => t.ressource === 'vous' && (t.cuisinier ?? 0) === c),
    })),
    ...[...new Set(taches.map((t) => t.ressource).filter((r) => r !== 'vous'))].map((r) => ({
      cle: r, nom: LIBELLE_RESSOURCE[r as Ressource], taches: taches.filter((t) => t.ressource === r),
    })),
  ];
  const pct = (min: number) => `${(100 * min) / Math.max(dureeTotaleMin, 1)}%`;
  const reperes = Array.from({ length: Math.floor(dureeTotaleMin / 30) + 1 }, (_, i) => i * 30);
  const court = (t: Tache) => {
    if (t.type === 'rangement') return 'Rangement';
    if (t.type === 'mise-en-place') return nomCourt(catalogue.ingredients.get(t.ingredientId ?? '')?.nom ?? 'Mise en place');
    return noms.get(t.recetteId) ?? '';
  };
  const titre = (t: Tache) => {
    if (t.type === 'cuisson') return `Lancer la cuisson : ${noms.get(t.recetteId)}`;
    return t.libelle;
  };
  const plats = useReperes();
  /** Numéro du plat, omis quand la barre est trop étroite : un « 10 » coupé se lirait « 1 ». */
  const etiquette = (t: Tache) => {
    const numero = plats.get(t.recetteId)?.numero;
    const part = (t.finMin - t.debutMin) / Math.max(dureeTotaleMin, 1);
    if (numero) return part >= (numero > 9 ? 0.06 : 0.035) ? numero : '';
    return part >= 0.1 ? court(t) : '';
  };
  const visibles = taches.filter((t) => vue === null || (t.cuisinier ?? 0) === vue);

  return (
    <>
      {cuisiniers > 1 && (
        <div class="vues choix-segments" role="group" aria-label="Afficher les tâches de">
          {[null, ...Array.from({ length: cuisiniers }, (_, c) => c)].map((c) => (
            <button
              key={String(c)}
              type="button"
              aria-pressed={vue === c}
              onClick={() => setVue(c)}
            >
              {c === null ? 'Tout le monde' : personne(c)}
            </button>
          ))}
        </div>
      )}

      {session.misesEnPlace.length > 0 && vue === null && (
        <details class="filet">
          <summary class="moyen">À préparer une seule fois</summary>
          <p class="aide">Ces ingrédients servent dans plusieurs recettes : ils sont préparés en une fois.</p>
          <ul class="mises-en-place">
            {session.misesEnPlace.map((m) => (
              <li key={m.ingredientId}>
                <strong>{nomCourt(m.nom)}</strong> · {quantite(m.quantiteG, 'g')} · {m.consigne.toLowerCase()}
                <span class="pour-plats">{m.recettes.map((id) => <NomPlat key={id} id={id} />)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div class="gantt" aria-hidden="true">
        {couloirs.map((l) => (
          <div key={l.cle} class={`couloir ${l.cle.startsWith('p') ? `personne-${l.cle.slice(1)}` : ''}`}>
            <span class="couloir-nom">{l.nom}</span>
            <div class="couloir-piste">
              {l.taches.map((t, i) => (
                <span
                  key={i}
                  class={`barre ${t.type} ${plats.get(t.recetteId)?.classe ?? ''}`}
                  style={{ left: pct(t.debutMin), width: pct(t.finMin - t.debutMin) }}
                  title={`${horloge(t.debutMin)} → ${horloge(t.finMin)} · ${court(t)}`}
                >
                  {etiquette(t)}
                </span>
              ))}
            </div>
          </div>
        ))}
        <div class="couloir reperes">
          <span class="couloir-nom" />
          <div class="couloir-piste">
            {reperes.map((m) => <span key={m} class="repere" style={{ left: pct(m) }}>{horloge(m)}</span>)}
          </div>
        </div>
      </div>
      <ul class="legende">
        {session.recettes.map((r) => <li key={r.recette.id}><NomPlat id={r.recette.id} /></li>)}
        <li class="neutre"><span class="aplat neutre" /> Mise en place commune, rangement</li>
      </ul>

      <p class="aide">Cochez chaque tâche au fur et à mesure.</p>
      <ol class="taches">
        {visibles.map((t) => {
          const faite = faites.has(cleTache(t));
          return (
            <li key={cleTache(t)} class={`tache ${t.type} ${plats.get(t.recetteId)?.classe ?? ''} ${faite ? 'faite' : ''}`}>
              <label class="tache-tete">
                <input type="checkbox" checked={faite} onChange={() => basculer(t)} />
                <span class="heure">{horloge(t.debutMin)}</span>
                <span class="titre"><TexteAvecPlats texte={titre(t)} /></span>
              </label>
              <div class="tache-infos">
                {t.ressource === 'vous'
                  ? cuisiniers > 1 && <span class={`badge personne-${t.cuisinier ?? 0}`}>{personne(t.cuisinier)}</span>
                  : (
                    <span class="badge appareil">
                      {LIBELLE_RESSOURCE[t.ressource]}{cuisiniers > 1 ? ` · lancé par ${personne(t.cuisinier)}` : ''}
                    </span>
                  )}
                <span class="duree">
                  {duree(t.finMin - t.debutMin)}
                  {t.type === 'cuisson'
                    ? session.recettes.find((r) => r.recette.id === t.recetteId)?.variante.methode === 'poele'
                      ? ' de cuisson, à surveiller'
                      : ' de cuisson, sans surveillance'
                    : ''}
                </span>
              </div>
              {t.details && t.details.length > 0 && (
                <ul class="gestes">{t.details.map((d) => <li key={d}><TexteAvecPlats texte={d} /></li>)}</ul>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
