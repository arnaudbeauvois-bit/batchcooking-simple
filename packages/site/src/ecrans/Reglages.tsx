// Un écran par partie de la phrase : l'enfant, ses goûts, les repas, le temps, les appareils.

import { useState } from 'preact/hooks';
import {
  ALLERGENES, TEXTURE_PAR_DEFAUT, trancheDeLAge, TYPES_REPAS, type Allergene, type Equipement, type Regime, type Texture,
} from '@batchcooking/engine';
import { ALIMENTS, GROUPES_EQUIPEMENT, LIBELLE_ALLERGENE, LIBELLE_REPAS, MOIS, nomCourt, OPTIONS_AGE, libelleAliment, sansAccents } from '../donnees.ts';
import type { Config, EnfantUI } from '../etat.ts';
import { duree } from '../format.ts';
import { Lien, useNav } from '../navigation.tsx';
import { Action, Croix, Ecran, Fleche, Moins, MotABarrer, Pied, Plus } from '../ui.tsx';
import { enumerer, JOURS, libelleAge, nommer, prenomDe } from '../vue.ts';

export type Modifier = (changement: (c: Config) => Config) => void;
interface Props { config: Config; modifier: Modifier }

const basculer = <T,>(liste: T[], x: T) => (liste.includes(x) ? liste.filter((y) => y !== x) : [...liste, x]);
const valeur = (e: Event) => (e.target as HTMLInputElement).value;
const majEnfant = (modifier: Modifier, i: number, f: (e: EnfantUI) => EnfantUI) =>
  modifier((c) => ({ ...c, enfants: c.enfants.map((e, j) => (j === i ? f(e) : e)) }));
const CestBon = () => <Pied><Action vers="phrase" retour icone="coche">C'est bon</Action></Pied>;

// ---------- Un enfant ----------

const TEXTURES: Record<Texture, [string, string]> = {
  lisse: ['En purée lisse', 'Mixée très fin, en petite quantité.'],
  'mixe-epais': ['En purée épaisse', 'Mixée moins longtemps, pour garder un peu de texture.'],
  ecrase: ['Écrasé à la fourchette', 'Viande et poisson bien émiettés.'],
  'morceaux-fondants': ['En petits morceaux fondants', "Ils s'écrasent entre deux doigts."],
  morceaux: ['En morceaux', 'Coupés à sa taille.'],
};

export function Enfant({ config, modifier, index }: Props & { index: number }) {
  const nav = useNav();
  const enfant = config.enfants[index];
  if (!enfant) return null;
  const rang = Math.max(0, OPTIONS_AGE.findLastIndex((o) => o.mois <= enfant.ageMois));
  const tranche = trancheDeLAge(enfant.ageMois);
  const [titre, conseil] = tranche
    ? TEXTURES[TEXTURE_PAR_DEFAUT[tranche]]
    : ['Encore trop tôt', 'Avant 4 mois, seulement du lait. Aucun repas ne sera prévu pour cet enfant.'];
  const exclus = [
    ...enfant.allergenes.map((a) => LIBELLE_ALLERGENE[a].toLowerCase()),
    ...enfant.refus.map((r) => libelleAliment(r.cle).toLowerCase()),
  ];
  const retirer = () => {
    modifier((c) => ({ ...c, enfants: c.enfants.filter((_, j) => j !== index) }));
    nav.revenir('phrase');
  };
  return (
    <Ecran ton={index % 2 ? 'rose' : 'orange'} classe="enfant" pied={<CestBon />}>
      <h1 tabIndex={-1} class="hors-vue">{prenomDe(config, index)}</h1>
      <label class="champ">
        <span>Prénom, si vous voulez</span>
        <input
          type="text" class="champ-geant" maxLength={30} autoComplete="off" spellcheck={false}
          placeholder={`Enfant ${index + 1}`}
          value={enfant.prenom}
          onInput={(e) => majEnfant(modifier, index, (x) => ({ ...x, prenom: valeur(e) }))}
        />
      </label>
      <label class="champ">
        <span>Âge</span>
        <output class="age">{libelleAge(enfant.ageMois)}</output>
        <input
          type="range" min={0} max={OPTIONS_AGE.length - 1} step={1} value={rang} aria-valuetext={libelleAge(enfant.ageMois)}
          onInput={(e) => majEnfant(modifier, index, (x) => ({ ...x, ageMois: OPTIONS_AGE[Number(valeur(e))]!.mois }))}
        />
      </label>
      <div class="filet">
        <p class="moyen">{titre}</p>
        <p>{conseil}</p>
      </div>
      <Lien vers="gouts" arg={index} class="rang-lien">
        <span>
          <span class="moyen">Goûts et allergies</span>
          <span class="detail">{exclus.length ? enumerer(exclus.slice(0, 5)) + (exclus.length > 5 ? '…' : '') : 'Rien à signaler'}</span>
        </span>
        <Fleche />
      </Lien>
      {config.enfants.length > 1 && (
        <button type="button" class="lien" onClick={retirer}>Retirer {enfant.prenom.trim() || 'cet enfant'}</button>
      )}
    </Ecran>
  );
}

// ---------- Goûts et allergies ----------

const REGIMES_MOTS: { id: Regime; mot: string }[] = [
  { id: 'vegetarien', mot: 'Viande et poisson' },
  { id: 'sans-porc', mot: 'Porc' },
  { id: 'sans-gluten', mot: 'Gluten' },
  { id: 'sans-lactose', mot: 'Lait de vache' },
];

export function Gouts({ config, modifier, arg }: Props & { arg: string }) {
  const tous = arg === 'tous';
  const index = tous ? -1 : Math.min(Number(arg) || 0, config.enfants.length - 1);
  const enfant = config.enfants[index];
  const nav = useNav();
  return (
    <Ecran ton={tous ? 'ciel' : index % 2 ? 'rose' : 'orange'} classe="gouts" pied={<CestBon />}>
      <div class="choix-segments" role="group" aria-label="Pour qui ?">
        {config.enfants.map((e, i) => (
          <button key={i} type="button" aria-pressed={i === index} onClick={() => nav.remplacer('gouts', i)}>{e.prenom.trim() || `Enfant ${i + 1}`}</button>
        ))}
        <button type="button" aria-pressed={tous} onClick={() => nav.remplacer('gouts', 'tous')}>Tout le monde</button>
      </div>
      <h1 tabIndex={-1} class="t2">
        Barrez ce que {tous ? 'personne ne mange' : `${enfant?.prenom.trim() ? nommer(enfant) : 'cet enfant'} ne mange jamais`}.
      </h1>
      {tous || !enfant ? (
        <>
          <div class="mots grands">
            {REGIMES_MOTS.map((r) => (
              <MotABarrer key={r.id} barre={config.regimes.includes(r.id)} onClick={() => modifier((c) => ({ ...c, regimes: basculer<Regime>(c.regimes, r.id) }))}>
                {r.mot}
              </MotABarrer>
            ))}
          </div>
          <p class="aide">Le gluten et le lait barrés ici sont retirés comme des allergies, pour toute la famille.</p>
        </>
      ) : (
        <>
          <div class="mots" role="group" aria-label="Allergies">
            {ALLERGENES.map((a) => (
              <MotABarrer
                key={a} barre={enfant.allergenes.includes(a)}
                onClick={() => majEnfant(modifier, index, (x) => ({ ...x, allergenes: basculer<Allergene>(x.allergenes, a) }))}
              >
                {LIBELLE_ALLERGENE[a]}
              </MotABarrer>
            ))}
          </div>
          <Refus key={index} enfant={enfant} modifier={(f) => majEnfant(modifier, index, f)} />
        </>
      )}
    </Ecran>
  );
}

function Refus({ enfant, modifier }: { enfant: EnfantUI; modifier: (f: (e: EnfantUI) => EnfantUI) => void }) {
  const [saisie, setSaisie] = useState('');
  const recherche = sansAccents(saisie.trim());
  const dejaChoisis = new Set(enfant.refus.map((r) => r.cle));
  const suggestions = recherche.length < 2 ? [] : ALIMENTS
    .filter((a) => !dejaChoisis.has(a.cle) && a.recherche.includes(recherche))
    .sort((a, b) => Number(!a.recherche.startsWith(recherche)) - Number(!b.recherche.startsWith(recherche)))
    .slice(0, 5);
  const ajouter = (cle: string) => {
    modifier((x) => ({ ...x, refus: [...x.refus, { cle, mode: 'banni' }] }));
    setSaisie('');
  };
  return (
    <div class="filet">
      <h2 class="etiquette-champ">Et à table</h2>
      {enfant.refus.map((r) => {
        const jamais = r.mode === 'banni';
        const nom = nomCourt(libelleAliment(r.cle));
        return (
          <div key={r.cle} class="refus">
            <button
              type="button" class="refus-nom" aria-label={`${nom} : ${jamais ? 'jamais' : 'à réessayer'}. Changer.`}
              onClick={() => modifier((x) => ({ ...x, refus: x.refus.map((y) => (y.cle === r.cle ? { ...y, mode: jamais ? 'reessayer' : 'banni' } : y)) }))}
            >
              <span class={`moyen ${jamais ? 'raye' : ''}`}>{nom}</span>
              <span class={`drapeau ${jamais ? 'plein' : ''}`}>{jamais ? 'Jamais' : 'À réessayer'}</span>
            </button>
            <button type="button" class="refus-retirer" aria-label={`Retirer ${nom} de la liste`} onClick={() => modifier((x) => ({ ...x, refus: x.refus.filter((y) => y.cle !== r.cle) }))}>
              <Croix taille={20} />
            </button>
          </div>
        );
      })}
      <div class="recherche">
        <input
          type="search" class="champ-plein" aria-label="Ajouter un aliment refusé" autoComplete="off"
          placeholder="Courgette, poisson, épinards…"
          value={saisie}
          onInput={(e) => setSaisie(valeur(e))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && suggestions[0]) { e.preventDefault(); ajouter(suggestions[0].cle); }
          }}
        />
        {suggestions.length > 0 && (
          <ul class="suggestions">
            {suggestions.map((s) => <li key={s.cle}><button type="button" onClick={() => ajouter(s.cle)}>{s.libelle}</button></li>)}
          </ul>
        )}
        {recherche.length >= 2 && !suggestions.length && <p class="aide">Aucun aliment de ce nom dans nos recettes.</p>}
      </div>
      {enfant.refus.length > 0 && (
        <p class="aide">Touchez un aliment pour passer de « jamais » à « à réessayer » : il reviendra de temps en temps.</p>
      )}
    </div>
  );
}

// ---------- Repas ----------

export function Repas({ config, modifier }: Props) {
  const total = config.enfants.filter((e) => trancheDeLAge(e.ageMois)).length * TYPES_REPAS.reduce((n, t) => n + config.repas[t], 0);
  return (
    <Ecran ton="orange" classe="repas" pied={<CestBon />}>
      <h1 tabIndex={-1} class="t2">Combien de repas par enfant ?</h1>
      <div>
        {TYPES_REPAS.map((t) => {
          const n = config.repas[t];
          const noms = LIBELLE_REPAS[t].plusieurs.toLowerCase();
          const changer = (v: number) => modifier((c) => ({ ...c, repas: { ...c.repas, [t]: v } }));
          return (
            <div key={t} class="compteur">
              <p><output class="nombre" aria-live="polite">{n}</output><span>{n > 1 ? noms : LIBELLE_REPAS[t].un.toLowerCase()}</span></p>
              <div>
                <button type="button" aria-label={`Moins de ${noms}`} disabled={n <= 0} onClick={() => changer(n - 1)}><Moins /></button>
                <button type="button" class="plein" aria-label={`Plus de ${noms}`} disabled={n >= 14} onClick={() => changer(n + 1)}><Plus /></button>
              </div>
            </div>
          );
        })}
      </div>
      <p class="bilan">{total ? `Soit ${total} boîtes à remplir.` : 'Il faut au moins un repas.'}</p>
    </Ecran>
  );
}

// ---------- Temps et cuisiniers ----------

export function Temps({ config, modifier }: Props) {
  const deux = config.cuisiniers > 1;
  return (
    <Ecran ton="ciel" classe="temps" pied={<CestBon />}>
      <h1 tabIndex={-1} class="hors-vue">Votre temps en cuisine</h1>
      <p class="moyen">
        Le{' '}
        <select aria-label="Jour de la session" value={config.jour} onChange={(e) => modifier((c) => ({ ...c, jour: Number(valeur(e)) }))}>
          {[1, 2, 3, 4, 5, 6, 0].map((j) => <option key={j} value={j}>{JOURS[j]}</option>)}
        </select>, on y passe
      </p>
      <output class="duree-geante">{duree(config.dureeMin)}</output>
      <input
        type="range" min={60} max={300} step={15} value={config.dureeMin} aria-label="Temps maximum" aria-valuetext={duree(config.dureeMin)}
        onInput={(e) => modifier((c) => ({ ...c, dureeMin: Number(valeur(e)) }))}
      />
      <p><strong>au maximum, vaisselle non comprise.</strong></p>
      <div class="choix-segments pleins" role="group" aria-label="Nombre de personnes en cuisine">
        {[1, 2].map((n) => (
          <button key={n} type="button" aria-pressed={config.cuisiniers === n} onClick={() => modifier((c) => ({ ...c, cuisiniers: n }))}>
            {n === 1 ? 'En solo' : 'À deux'}
          </button>
        ))}
      </div>
      {deux && (
        <div class="duo">
          {[0, 1].map((i) => (
            <label key={i} class="champ">
              <span>{i ? 'et' : 'Avec'}</span>
              <input
                type="text" class="champ-grand" maxLength={20} autoComplete="off" spellcheck={false} placeholder={`Prénom ${i + 1}`}
                value={config.nomsCuisiniers[i]}
                onInput={(e) => modifier((c) => ({ ...c, nomsCuisiniers: c.nomsCuisiniers.map((x, j) => (j === i ? valeur(e) : x)) }))}
              />
            </label>
          ))}
        </div>
      )}
      <p class="bilan saison">
        Légumes de saison en{' '}
        <select aria-label="Mois de la session" value={config.mois} onChange={(e) => modifier((c) => ({ ...c, mois: Number(valeur(e)) }))}>
          {MOIS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
      </p>
    </Ecran>
  );
}

// ---------- Appareils ----------

export function Appareils({ config, modifier }: Props) {
  const n = config.equipement.length;
  return (
    <Ecran ton="bleu" classe="appareils" pied={<CestBon />}>
      <h1 tabIndex={-1} class="t2">Allumez ce que vous avez.</h1>
      {GROUPES_EQUIPEMENT.map((g) => (
        <div key={g.titre}>
          <h2 class="etiquette-champ">{g.titre}</h2>
          <div class="boutons-appareils">
            {g.items.map((item) => (
              <button key={item.id} type="button" aria-pressed={config.equipement.includes(item.id)} onClick={() => modifier((c) => ({ ...c, equipement: basculer<Equipement>(c.equipement, item.id) }))}>
                {item.libelle}
              </button>
            ))}
          </div>
        </div>
      ))}
      <p class="bilan">{n ? `${n} ${n > 1 ? 'appareils allumés' : 'appareil allumé'}.` : 'Sans appareil, peu de recettes conviennent.'}</p>
    </Ecran>
  );
}
