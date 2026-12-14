import { useState } from 'preact/hooks';
import { ALLERGENES, TYPES_REPAS, type Allergene, type Equipement, type Regime, type TypeRepas } from '@batchcooking/engine';
import {
  ALIMENTS, GROUPES_EQUIPEMENT, LIBELLE_ALLERGENE, LIBELLE_REPAS, MOIS, OPTIONS_AGE, REGIMES, libelleAliment,
  sansAccents,
} from './donnees.ts';
import { nouvelEnfant, type Config, type EnfantUI } from './etat.ts';
import { duree } from './format.ts';

interface Props {
  config: Config;
  modifier: (changement: (c: Config) => Config) => void;
}

const basculer = <T,>(liste: T[], x: T) => (liste.includes(x) ? liste.filter((y) => y !== x) : [...liste, x]);

export function Formulaire({ config, modifier }: Props) {
  const majEnfant = (i: number, f: (e: EnfantUI) => EnfantUI) =>
    modifier((c) => ({ ...c, enfants: c.enfants.map((e, j) => (j === i ? f(e) : e)) }));

  return (
    <form class="formulaire" onSubmit={(e) => e.preventDefault()}>
      <section class="question">
        <h2><span class="numero">1</span> Vos enfants</h2>
        {config.enfants.map((enfant, i) => (
          <CarteEnfant
            key={i}
            enfant={enfant}
            index={i}
            supprimable={config.enfants.length > 1}
            modifier={(f) => majEnfant(i, f)}
            supprimer={() => modifier((c) => ({ ...c, enfants: c.enfants.filter((_, j) => j !== i) }))}
          />
        ))}
        {config.enfants.length < 6 && (
          <button
            type="button"
            class="bouton-secondaire ajouter"
            onClick={() => modifier((c) => ({ ...c, enfants: [...c.enfants, nouvelEnfant(8)] }))}
          >
            + Ajouter un enfant
          </button>
        )}
      </section>

      <section class="question">
        <h2><span class="numero">2</span> Votre cuisine</h2>
        {GROUPES_EQUIPEMENT.map((groupe) => (
          <fieldset key={groupe.titre} class="groupe">
            <legend>{groupe.titre}</legend>
            <div class="pastilles">
              {groupe.items.map((item) => {
                const actif = config.equipement.includes(item.id);
                return (
                  <button
                    type="button"
                    key={item.id}
                    class={`pastille ${actif ? 'active' : ''}`}
                    aria-pressed={actif}
                    onClick={() => modifier((c) => ({ ...c, equipement: basculer<Equipement>(c.equipement, item.id) }))}
                  >
                    <span aria-hidden="true">{item.icone}</span> {item.libelle}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
      </section>

      <section class="question">
        <h2><span class="numero">3</span> Les repas à préparer</h2>
        <p class="aide">Nombre de repas <strong>par enfant</strong>.</p>
        <div class="compteurs">
          {TYPES_REPAS.map((type) => (
            <Compteur
              key={type}
              libelle={LIBELLE_REPAS[type].plusieurs}
              valeur={config.repas[type]}
              changer={(v) => modifier((c) => ({ ...c, repas: { ...c.repas, [type]: v } as Record<TypeRepas, number> }))}
            />
          ))}
        </div>
      </section>

      <section class="question">
        <h2><span class="numero">4</span> Votre temps</h2>
        <label class="curseur">
          <span>Je dispose de <strong>{duree(config.dureeMin)}</strong></span>
          <input
            type="range"
            min={60}
            max={300}
            step={15}
            value={config.dureeMin}
            onInput={(e) => modifier((c) => ({ ...c, dureeMin: Number((e.target as HTMLInputElement).value) }))}
          />
        </label>
        <fieldset class="groupe equipe">
          <legend>En cuisine</legend>
          <div class="pastilles">
            {[1, 2].map((n) => (
              <button
                type="button"
                key={n}
                class={`pastille ${config.cuisiniers === n ? 'active' : ''}`}
                aria-pressed={config.cuisiniers === n}
                onClick={() => modifier((c) => ({ ...c, cuisiniers: n }))}
              >
                {n === 1 ? '👤 Une personne' : '👥 Cuisine à deux'}
              </button>
            ))}
          </div>
          {config.cuisiniers === 2 && (
            <>
              <div class="noms-cuisiniers">
                {[0, 1].map((i) => (
                  <input
                    key={i}
                    type="text"
                    maxLength={20}
                    placeholder={`Prénom ${i + 1} (facultatif)`}
                    aria-label={`Prénom de la personne ${i + 1} en cuisine`}
                    value={config.nomsCuisiniers[i]}
                    onInput={(e) => modifier((c) => ({
                      ...c,
                      nomsCuisiniers: c.nomsCuisiniers.map((x, j) => (j === i ? (e.target as HTMLInputElement).value : x)),
                    }))}
                  />
                ))}
              </div>
              <p class="aide">Chacun reçoit sa propre liste de tâches dans le déroulé.</p>
            </>
          )}
        </fieldset>
      </section>

      <details class="options">
        <summary>Plus d'options</summary>
        <label class="ligne">
          Mois de la session
          <select
            value={config.mois}
            onChange={(e) => modifier((c) => ({ ...c, mois: Number((e.target as HTMLSelectElement).value) }))}
          >
            {MOIS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </label>
        <fieldset class="groupe">
          <legend>Pour toute la famille</legend>
          <div class="pastilles">
            {REGIMES.map((r) => {
              const actif = config.regimes.includes(r.id);
              return (
                <button
                  type="button"
                  key={r.id}
                  class={`pastille ${actif ? 'active' : ''}`}
                  aria-pressed={actif}
                  onClick={() => modifier((c) => ({ ...c, regimes: basculer<Regime>(c.regimes, r.id) }))}
                >
                  {r.libelle}
                </button>
              );
            })}
          </div>
        </fieldset>
      </details>
    </form>
  );
}

function CarteEnfant({ enfant, index, supprimable, modifier, supprimer }: {
  enfant: EnfantUI;
  index: number;
  supprimable: boolean;
  modifier: (f: (e: EnfantUI) => EnfantUI) => void;
  supprimer: () => void;
}) {
  const nom = enfant.prenom.trim() || `Enfant ${index + 1}`;
  return (
    <div class="carte-enfant">
      <div class="ligne-enfant">
        <input
          type="text"
          class="prenom"
          placeholder="Prénom (facultatif)"
          aria-label={`Prénom de l'enfant ${index + 1}`}
          value={enfant.prenom}
          maxLength={30}
          onInput={(e) => modifier((x) => ({ ...x, prenom: (e.target as HTMLInputElement).value }))}
        />
        <select
          aria-label={`Âge de ${nom}`}
          value={enfant.ageMois}
          onChange={(e) => modifier((x) => ({ ...x, ageMois: Number((e.target as HTMLSelectElement).value) }))}
        >
          {OPTIONS_AGE.map((o) => <option key={o.mois} value={o.mois}>{o.libelle}</option>)}
        </select>
        {supprimable && (
          <button type="button" class="icone-seule" aria-label={`Retirer ${nom}`} title="Retirer" onClick={supprimer}>
            ✕
          </button>
        )}
      </div>

      <ChoixAliments enfant={enfant} nom={nom} index={index} modifier={modifier} />

      <details class="allergies">
        <summary>
          Allergies{enfant.allergenes.length ? ` (${enfant.allergenes.map((a) => LIBELLE_ALLERGENE[a]).join(', ')})` : ''}
        </summary>
        <div class="pastilles">
          {ALLERGENES.map((a) => {
            const actif = enfant.allergenes.includes(a);
            return (
              <button
                type="button"
                key={a}
                class={`pastille petite ${actif ? 'active alerte' : ''}`}
                aria-pressed={actif}
                onClick={() => modifier((x) => ({ ...x, allergenes: basculer<Allergene>(x.allergenes, a) }))}
              >
                {LIBELLE_ALLERGENE[a]}
              </button>
            );
          })}
        </div>
      </details>
    </div>
  );
}

function ChoixAliments({ enfant, nom, index, modifier }: {
  enfant: EnfantUI;
  nom: string;
  index: number;
  modifier: (f: (e: EnfantUI) => EnfantUI) => void;
}) {
  const [saisie, setSaisie] = useState('');
  const recherche = sansAccents(saisie.trim());
  const dejaChoisis = new Set(enfant.refus.map((r) => r.cle));
  const suggestions = recherche.length < 2 ? [] : ALIMENTS
    .filter((a) => !dejaChoisis.has(a.cle) && a.recherche.includes(recherche))
    .sort((a, b) => Number(!a.recherche.startsWith(recherche)) - Number(!b.recherche.startsWith(recherche)))
    .slice(0, 6);

  const ajouter = (cle: string) => {
    modifier((x) => ({ ...x, refus: [...x.refus, { cle, mode: 'banni' }] }));
    setSaisie('');
  };

  return (
    <div class="aliments">
      <label class="sous-titre" for={`refus-${index}`}>Ce que {nom} ne mange pas</label>
      <div class="recherche">
        <input
          id={`refus-${index}`}
          type="search"
          placeholder="Épinards, poisson, courgette…"
          autoComplete="off"
          value={saisie}
          onInput={(e) => setSaisie((e.target as HTMLInputElement).value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && suggestions[0]) {
              e.preventDefault();
              ajouter(suggestions[0].cle);
            }
          }}
        />
        {suggestions.length > 0 && (
          <ul class="suggestions" role="listbox">
            {suggestions.map((s) => (
              <li key={s.cle}>
                <button type="button" onClick={() => ajouter(s.cle)}>{s.libelle}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {enfant.refus.length > 0 && (
        <>
          <ul class="puces">
            {enfant.refus.map((r) => (
              <li key={r.cle} class={`puce ${r.mode}`}>
                <button
                  type="button"
                  class="puce-mode"
                  title="Changer : jamais / à réessayer plus tard"
                  onClick={() => modifier((x) => ({
                    ...x,
                    refus: x.refus.map((y) => (y.cle === r.cle ? { ...y, mode: y.mode === 'banni' ? 'reessayer' : 'banni' } : y)),
                  }))}
                >
                  {libelleAliment(r.cle)} · {r.mode === 'banni' ? 'jamais' : 'à réessayer'}
                </button>
                <button
                  type="button"
                  class="puce-retirer"
                  aria-label={`Retirer ${libelleAliment(r.cle)}`}
                  onClick={() => modifier((x) => ({ ...x, refus: x.refus.filter((y) => y.cle !== r.cle) }))}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <p class="aide">
            Touchez un aliment pour choisir entre « jamais » et « à réessayer » : un enfant accepte souvent un aliment
            après plusieurs essais, il sera alors proposé de temps en temps.
          </p>
        </>
      )}
    </div>
  );
}

function Compteur({ libelle, valeur, changer }: { libelle: string; valeur: number; changer: (v: number) => void }) {
  return (
    <div class="compteur">
      <span class="compteur-libelle">{libelle}</span>
      <div class="compteur-boutons">
        <button type="button" aria-label={`Moins de ${libelle.toLowerCase()}`} disabled={valeur <= 0} onClick={() => changer(valeur - 1)}>−</button>
        <output aria-live="polite">{valeur}</output>
        <button type="button" aria-label={`Plus de ${libelle.toLowerCase()}`} disabled={valeur >= 14} onClick={() => changer(valeur + 1)}>+</button>
      </div>
    </div>
  );
}
