import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  conservationPour, RAYONS, TYPES_REPAS, type Methode, type Rangement, type RecetteRetenue, type Ressource, type Session, type Tache,
} from '@batchcooking/engine';
import { catalogue, LIBELLE_RAYON, LIBELLE_REPAS, LIBELLE_RESSOURCE, LIBELLE_TEXTURE, nomCourt } from './donnees.ts';
import { ecrireCoches, lireCoches, nomCuisinier, type Config } from './etat.ts';
import { dansJours, dansMois, date, duree, grammes, horloge, jour, pluriel, quantite } from './format.ts';

const LIBELLE_METHODE: Record<Methode, string> = {
  vapeur: 'À la vapeur',
  casserole: 'À la casserole',
  poele: 'À la poêle',
  four: 'Au four',
  airfryer: "À l'airfryer",
  'micro-ondes': 'Au micro-ondes',
  autocuiseur: "À l'autocuiseur",
  'sans-cuisson': 'Sans cuisson',
};

type Onglet = 'menu' | 'courses' | 'deroule' | 'semaine';
const ONGLETS: { id: Onglet; libelle: string }[] = [
  { id: 'menu', libelle: 'Menu' },
  { id: 'courses', libelle: 'Courses' },
  { id: 'deroule', libelle: 'Déroulé' },
  { id: 'semaine', libelle: 'Semaine' },
];

interface Props {
  session: Session;
  config: Config;
  cle: string;
  modifier: (changement: (c: Config) => Config) => void;
}

const prenomDe = (config: Config, enfant: number) => config.enfants[enfant]?.prenom.trim() || `Enfant ${enfant + 1}`;

export function Resultats({ session, config, cle, modifier }: Props) {
  const [onglet, setOnglet] = useState<Onglet>('menu');
  const totalRepas = session.recettes.reduce((n, r) => n + r.parts.reduce((m, p) => m + p.repas, 0), 0);
  const rien = TYPES_REPAS.every((t) => config.repas[t] === 0);
  const gain = session.misesEnPlace.reduce((s, m) => s + m.gainMin, 0);

  if (rien) {
    return <div class="resultats vide"><p>Choisissez au moins un repas à préparer (question 3).</p></div>;
  }

  return (
    <div class="resultats">
      <header class="resume">
        <div class="chiffres">
          <div><strong>{session.recettes.length}</strong><span>recettes</span></div>
          <div><strong>{totalRepas}</strong><span>repas</span></div>
          <div class={session.planning.tientDansLeTemps ? '' : 'depasse'}>
            <strong>{duree(session.planning.dureeTotaleMin)}</strong>
            <span>{session.planning.cuisiniers > 1 ? 'à deux en cuisine' : 'en cuisine'}</span>
          </div>
        </div>
        <div class="actions">
          <button type="button" class="bouton-principal" onClick={() => modifier((c) => ({ ...c, graine: c.graine + 1 }))}>
            ↻ D'autres idées
          </button>
          <BoutonPartager />
          <button type="button" class="bouton-secondaire" onClick={() => print()}>🖨 Imprimer</button>
        </div>
        {session.misesEnPlace.length > 0 && (
          <p class="mutualisation">
            <strong>{pluriel(session.misesEnPlace.length, 'ingrédient préparé', 'ingrédients préparés')} une seule fois</strong>
            {' '}pour plusieurs recettes ({session.misesEnPlace.slice(0, 4).map((m) => nomCourt(m.nom).toLowerCase()).join(', ')}
            {session.misesEnPlace.length > 4 ? '…' : ''})
            {gain >= 2 ? <> · environ <strong>{duree(gain)}</strong> gagnées</> : null}
          </p>
        )}
        {config.exclues.length > 0 && (
          <p class="aide">
            {pluriel(config.exclues.length, 'recette écartée', 'recettes écartées')} ·{' '}
            <button type="button" class="lien" onClick={() => modifier((c) => ({ ...c, exclues: [] }))}>les remettre</button>
          </p>
        )}
      </header>

      {session.avertissements.length > 0 && (
        <ul class="avertissements">
          {session.avertissements.map((a) => <li key={a}>{a}</li>)}
        </ul>
      )}

      <nav class="onglets" role="tablist">
        {ONGLETS.map((o) => (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={onglet === o.id}
            class={onglet === o.id ? 'actif' : ''}
            onClick={() => setOnglet(o.id)}
          >
            {o.libelle}
          </button>
        ))}
      </nav>

      <section class={`panneau ${onglet === 'menu' ? 'visible' : ''}`} aria-label="Menu">
        <h2 class="imprime">Menu</h2>
        <PanneauMenu session={session} config={config} modifier={modifier} />
      </section>
      <section class={`panneau ${onglet === 'courses' ? 'visible' : ''}`} aria-label="Courses">
        <h2 class="imprime">Liste de courses</h2>
        <PanneauCourses session={session} cle={cle} />
      </section>
      <section class={`panneau ${onglet === 'deroule' ? 'visible' : ''}`} aria-label="Déroulé">
        <h2 class="imprime">Déroulé de la session</h2>
        <PanneauDeroule session={session} config={config} cle={cle} />
      </section>
      <section class={`panneau ${onglet === 'semaine' ? 'visible' : ''}`} aria-label="Semaine">
        <h2 class="imprime">Semaine et rangement</h2>
        <PanneauSemaine session={session} config={config} />
      </section>
    </div>
  );
}

function BoutonPartager() {
  const [copie, setCopie] = useState(false);
  const partager = async () => {
    const url = location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Ma session de batchcooking', url });
        return;
      } catch { /* partage annulé : on copie */ }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } catch { /* presse-papiers indisponible */ }
  };
  return (
    <button type="button" class="bouton-secondaire" onClick={partager}>
      {copie ? '✓ Lien copié' : '🔗 Partager'}
    </button>
  );
}

// ---------- Menu ----------

function PanneauMenu({ session, config, modifier }: Omit<Props, 'cle'>) {
  // Nombre de recettes de la session qui utilisent chaque ingrédient (hors placard).
  const usages = new Map<string, number>();
  for (const r of session.recettes) {
    for (const i of r.ingredients) {
      if (!catalogue.ingredients.get(i.id)?.placard) usages.set(i.id, (usages.get(i.id) ?? 0) + 1);
    }
  }
  if (!session.recettes.length) return <p class="vide">Aucune recette ne correspond à ces critères.</p>;
  return (
    <>
      {TYPES_REPAS.map((type) => {
        const liste = session.recettes.filter((r) => r.type === type);
        if (!liste.length) return null;
        return (
          <div key={type} class="groupe-recettes">
            <h3>{LIBELLE_REPAS[type].plusieurs}</h3>
            {liste.map((r) => (
              <CarteRecette key={r.recette.id} r={r} config={config} modifier={modifier} usages={usages} />
            ))}
          </div>
        );
      })}
    </>
  );
}

function CarteRecette({ r, config, modifier, usages }: {
  r: RecetteRetenue; config: Config; modifier: Props['modifier']; usages: Map<string, number>;
}) {
  const { recette, variante, appareil } = r;
  const notes = r.parts.filter((p) => p.note);
  // La limite suit le plus jeune des enfants servis (24 h et 2 mois avant 3 ans).
  const conservation = conservationPour(recette, Math.min(...r.parts.map((p) => config.enfants[p.enfant]?.ageMois ?? 0)));
  return (
    <details class="recette">
      <summary>
        <span class="recette-titre">{recette.nom}</span>
        <span class="recette-meta">
          {LIBELLE_METHODE[variante.methode]}
          {appareil && (variante.methode === 'vapeur' || variante.methode === 'autocuiseur') ? ` (${LIBELLE_RESSOURCE[appareil].toLowerCase()})` : ''}
          {variante.cuissonMin > 0 ? ` · ${duree(variante.cuissonMin)}` : ''}
        </span>
        <ul class="parts">
          {r.parts.map((p) => (
            <li key={p.enfant}>
              <strong>{prenomDe(config, p.enfant)}</strong> · {pluriel(p.repas, 'portion')} de {p.portionG} g, {LIBELLE_TEXTURE[p.texture]}
            </li>
          ))}
        </ul>
      </summary>
      <div class="recette-corps">
        <div class="colonnes">
          <div>
            <h4>Ingrédients (toute la session)</h4>
            <ul class="ingredients">
              {r.ingredients.map((i) => (
                <li key={i.id}>
                  <span>
                    {nomCourt(i.nom)}
                    {(usages.get(i.id) ?? 0) > 1 && (
                      <span class="commun" title={`Utilisé dans ${usages.get(i.id)} recettes de la session`}> ↔ {usages.get(i.id)}</span>
                    )}
                  </span>
                  <span>{grammes(i.g)}</span>
                </li>
              ))}
            </ul>
            {r.substitutions.length > 0 && (
              <p class="aide">
                {r.substitutions.map((s) => {
                  const de = nomCourt(catalogue.ingredients.get(s.de)?.nom ?? s.de).toLowerCase();
                  const vers = s.vers ? nomCourt(catalogue.ingredients.get(s.vers)?.nom ?? s.vers).toLowerCase() : null;
                  return vers ? `${de} remplacé par ${vers}. ` : `Sans ${de}. `;
                })}
              </p>
            )}
          </div>
          <div>
            <h4>Préparation</h4>
            <ol class="etapes">{recette.etapes.map((e) => <li key={e}>{e}</li>)}</ol>
            <p><strong>{LIBELLE_METHODE[variante.methode]} :</strong> {variante.consigne}</p>
            {notes.map((p) => <p key={p.enfant} class="note"><strong>{prenomDe(config, p.enfant)} :</strong> {p.note}</p>)}
            <p class="aide">
              Se garde {conservation.frigoJours <= 1 ? '24 h' : `${conservation.frigoJours} jours`} au frigo
              {conservation.congelMois > 0 ? `, ${conservation.congelMois} mois au congélateur.` : ', ne se congèle pas.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          class="bouton-secondaire petit"
          onClick={() => modifier((c) => ({ ...c, exclues: [...c.exclues, recette.id] }))}
        >
          ↻ Remplacer cette recette
        </button>
      </div>
    </details>
  );
}

// ---------- Courses ----------

function PanneauCourses({ session, cle }: { session: Session; cle: string }) {
  const [coches, setCoches] = useState(() => lireCoches(cle));
  useEffect(() => setCoches(lireCoches(cle)), [cle]);
  const basculer = (id: string) => {
    const nouvelles = new Set(coches);
    if (nouvelles.has(id)) nouvelles.delete(id); else nouvelles.add(id);
    setCoches(nouvelles);
    ecrireCoches(cle, nouvelles);
  };
  const aAcheter = session.courses.filter((c) => !c.placard);
  const placard = session.courses.filter((c) => c.placard);
  const faites = aAcheter.filter((c) => coches.has(c.id)).length;

  const ligne = (c: Session['courses'][number]) => (
    <li key={c.id} class={coches.has(c.id) ? 'coche' : ''}>
      <label>
        <input type="checkbox" checked={coches.has(c.id)} onChange={() => basculer(c.id)} />
        <span class="article">
          {c.nom}
          {c.recettes.length > 1 && <span class="pour"> · {c.recettes.length} recettes</span>}
        </span>
        <span class="quantite">{quantite(c.quantite, c.unite)}</span>
      </label>
    </li>
  );

  return (
    <>
      <p class="aide">{faites} / {aAcheter.length} articles dans le panier. Quantités pour toute la session, épluchures comprises.</p>
      {RAYONS.map((rayon) => {
        const lignes = aAcheter.filter((c) => c.rayon === rayon);
        if (!lignes.length) return null;
        return (
          <div key={rayon} class="rayon">
            <h3>{LIBELLE_RAYON[rayon]}</h3>
            <ul class="courses">{lignes.map(ligne)}</ul>
          </div>
        );
      })}
      {placard.length > 0 && (
        <div class="rayon">
          <h3>À vérifier dans vos placards</h3>
          <ul class="courses">{placard.map(ligne)}</ul>
        </div>
      )}
    </>
  );
}

// ---------- Déroulé ----------

function PanneauDeroule({ session, config, cle }: { session: Session; config: Config; cle: string }) {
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
  const visibles = taches.filter((t) => vue === null || (t.cuisinier ?? 0) === vue);

  return (
    <>
      {cuisiniers > 1 && (
        <div class="vues" role="group" aria-label="Afficher les tâches de">
          {[null, ...Array.from({ length: cuisiniers }, (_, c) => c)].map((c) => (
            <button
              key={String(c)}
              type="button"
              class={`pastille ${vue === c ? 'active' : ''} ${c !== null ? `personne-${c}` : ''}`}
              aria-pressed={vue === c}
              onClick={() => setVue(c)}
            >
              {c === null ? 'Tout le monde' : personne(c)}
            </button>
          ))}
        </div>
      )}

      {session.misesEnPlace.length > 0 && vue === null && (
        <div class="encart">
          <h3>Mise en place groupée</h3>
          <p class="aide">Ces ingrédients servent dans plusieurs recettes : ils sont préparés en une fois.</p>
          <ul class="mises-en-place">
            {session.misesEnPlace.map((m) => (
              <li key={m.ingredientId}>
                <strong>{nomCourt(m.nom)}</strong> · {quantite(m.quantiteG, 'g')} · {m.consigne.toLowerCase()}
                <span class="aide"> pour {m.recettes.map((id) => noms.get(id)).join(', ')}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div class="gantt" aria-hidden="true">
        {couloirs.map((l) => (
          <div key={l.cle} class={`couloir ${l.cle.startsWith('p') ? `personne-${l.cle.slice(1)}` : ''}`}>
            <span class="couloir-nom">{l.nom}</span>
            <div class="couloir-piste">
              {l.taches.map((t, i) => (
                <span
                  key={i}
                  class={`barre ${t.type}`}
                  style={{ left: pct(t.debutMin), width: pct(t.finMin - t.debutMin) }}
                  title={`${horloge(t.debutMin)} → ${horloge(t.finMin)} · ${court(t)}`}
                >
                  {court(t)}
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
      <div class="legende">
        <span class="barre mise-en-place">Mise en place commune</span>
        <span class="barre preparation">Préparer</span>
        <span class="barre cuisson">Cuisson</span>
        <span class="barre finition">Mixer, portionner</span>
        <span class="barre rangement">Ranger</span>
      </div>

      <p class="aide">Cochez chaque tâche au fur et à mesure.</p>
      <ol class="taches">
        {visibles.map((t) => {
          const faite = faites.has(cleTache(t));
          return (
            <li key={cleTache(t)} class={`tache ${t.type} ${faite ? 'faite' : ''}`}>
              <label class="tache-tete">
                <input type="checkbox" checked={faite} onChange={() => basculer(t)} />
                <span class="heure">{horloge(t.debutMin)}</span>
                <span class="titre">{titre(t)}</span>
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
                <ul class="gestes">{t.details.map((d) => <li key={d}>{d}</li>)}</ul>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

// ---------- Semaine et étiquettes ----------

function PanneauSemaine({ session, config }: { session: Session; config: Config }) {
  const aujourdHui = new Date();
  const nbJours = Math.max(0, ...session.rangement.flatMap((r) => r.jours));
  const enfants = [...new Set(session.rangement.map((r) => r.enfant))].sort((a, b) => a - b);
  const auCongel = (r: Rangement, j: number) => j > r.frigoJours;

  return (
    <>
      <p class="aide">
        Les repas des premiers jours restent au frigo. Les autres vont au congélateur : sortez-les la veille et
        laissez-les décongeler au frigo. <span class="congel-icone">❄</span> = à sortir du congélateur la veille.
      </p>
      <div class="tableau-defilant">
        <table class="semaine">
          <thead>
            <tr>
              <th>Jour</th>
              {enfants.map((e) => <th key={e}>{prenomDe(config, e)}</th>)}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: nbJours }, (_, k) => k + 1).map((j) => (
              <tr key={j}>
                <th>{jour(dansJours(j, aujourdHui))}</th>
                {enfants.map((e) => (
                  <td key={e}>
                    {TYPES_REPAS.map((type) => {
                      const r = session.rangement.find((x) => x.enfant === e && x.type === type && x.jours.includes(j));
                      return r ? (
                        <div key={type} class="repas-jour">
                          <span class="type">{LIBELLE_REPAS[type].court}</span>
                          <span>
                            {r.nom}
                            {auCongel(r, j) && <span class="congel-icone" title="À sortir du congélateur la veille"> ❄</span>}
                          </span>
                        </div>
                      ) : null;
                    })}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Étiquettes</h3>
      <p class="aide">Imprimez cette page : les étiquettes se découpent et se collent sur les boîtes.</p>
      <div class="etiquettes">
        {session.rangement.flatMap((r) => {
          const etiquettes = [];
          const base = (
            <>
              <strong>{r.nom}</strong>
              <span>{prenomDe(config, r.enfant)} · {LIBELLE_TEXTURE[r.texture]} · {r.portionG} g</span>
              <span>Préparé le {date(aujourdHui)}</span>
            </>
          );
          if (r.frigo > 0) {
            etiquettes.push(
              <div key={`${r.recetteId}-${r.enfant}-f`} class="etiquette">
                {base}
                <span class="dlc">Frigo · {pluriel(r.frigo, 'portion')} · avant le {date(dansJours(r.frigoJours, aujourdHui))}</span>
              </div>,
            );
          }
          if (r.congelateur > 0) {
            etiquettes.push(
              <div key={`${r.recetteId}-${r.enfant}-c`} class="etiquette congel">
                {base}
                <span class="dlc">
                  Congélateur · {pluriel(r.congelateur, 'portion')} · avant le {date(dansMois(Math.max(r.congelMois, 0), aujourdHui))}
                </span>
              </div>,
            );
          }
          return etiquettes;
        })}
      </div>
    </>
  );
}
