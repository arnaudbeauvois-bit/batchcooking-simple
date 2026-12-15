// Les courses : choisir son magasin, puis un rayon par écran, puis le placard. La liste s'emporte aussi ailleurs :
// copiée, envoyée, imprimée ou en fichier pour un tableur.

import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { RAYONS, type LigneCourse, type Session } from '@batchcooking/engine';
import {
  adresseLeclercIncomplete, ENSEIGNES, lienDrive, lireMagasinLeclerc, nomMagasinLeclerc, termeDeRecherche, type Drive,
} from '../drive.ts';
import { LIBELLE_RAYON, nomCourt } from '../donnees.ts';
import type { Config } from '../etat.ts';
import { pluriel, quantite } from '../format.ts';
import type { Quoi } from '../Impression.tsx';
import { Lien, peutReculer, useNav, type Ecran as NomEcran } from '../navigation.tsx';
import { Action, Barres, Ecran, Fleche, Interrupteur, MotABarrer, Pied, type Ton } from '../ui.tsx';
import { NOM } from './Accueil.tsx';

export interface Liste {
  /** Articles déjà pris, ou déjà à la maison. */
  pris: Set<string>;
  prendre: (id: string) => void;
  /** Articles dont la recherche a déjà été ouverte chez l'enseigne. */
  ouverts: Set<string>;
  noterOuvert: (id: string) => void;
  drive: Drive;
  changerDrive: (d: Drive) => void;
}
interface Props { session: Session; config: Config; liste: Liste }

const TONS: Record<(typeof RAYONS)[number], Ton> = {
  'fruits-legumes': 'vert', 'boucherie-poisson': 'rouge', cremerie: 'bleu', surgeles: 'violet', epicerie: 'orange',
};

/** Rayons à parcourir, puis le placard s'il y a quelque chose à y vérifier. */
export function etapesDeCourses(session: Session) {
  const rayons = RAYONS.map((rayon) => ({ rayon, articles: session.courses.filter((c) => !c.placard && c.rayon === rayon) }))
    .filter((x) => x.articles.length);
  return { rayons, placard: session.courses.filter((c) => c.placard) };
}
export const resteAPrendre = (session: Session, pris: Set<string>) => session.courses.filter((c) => !c.placard && !pris.has(c.id)).length;

// ---------- Le magasin ----------

export function Magasin({ liste: { drive, changerDrive } }: { liste: Liste }) {
  const enseigne = ENSEIGNES.find((e) => e.id === drive.enseigne);
  const incomplet = drive.enseigne === 'leclerc' && !drive.magasinLeclerc;
  const choix = (id: Drive['enseigne'], nom: string, detail: string) => {
    const actif = drive.choisi && drive.enseigne === id;
    return (
      <button key={nom} type="button" class="enseigne" aria-pressed={actif} onClick={() => changerDrive({ ...drive, enseigne: id, choisi: true })}>
        <span class="grand">{nom}</span>{detail && <span class="detail">{detail}</span>}
      </button>
    );
  };
  return (
    <Ecran
      ton="vert" classe="magasin"
      pied={(
        <Pied>
          <Action vers="courses" icone="fleche" onClick={() => { if (!drive.choisi) changerDrive({ ...drive, choisi: true }); }}>Voir la liste</Action>
        </Pied>
      )}
    >
      <h1 tabIndex={-1} class="t2">Vous faites les courses où ?</h1>
      <div role="group" aria-label="Magasin">
        {choix(null, 'En magasin', 'je barre au fur et à mesure')}
        {ENSEIGNES.map((e) => choix(e.id, e.nom, e.id === 'leclerc' && drive.magasinLeclerc ? nomMagasinLeclerc(drive.magasinLeclerc) : ''))}
      </div>
      {drive.enseigne === 'leclerc' && <MagasinLeclerc adresse={drive.magasinLeclerc} changer={(magasinLeclerc) => changerDrive({ ...drive, magasinLeclerc })} />}
      <div class="bas-de-corps">
        {enseigne && !incomplet && (
          <p class="bilan petit">
            À côté de chaque article, « Mon Drive » ouvre la recherche chez {enseigne.nom}, dans un nouvel onglet
            {enseigne.appli ? ' ou dans son appli' : ''}. Mettez le produit au panier, puis revenez ici le barrer.
            {' '}{enseigne.nom} ne reçoit que le nom du produit.
          </p>
        )}
        <VersLaListe />
      </div>
    </Ecran>
  );
}

/** Chez Leclerc, la recherche se fait dans un magasin précis : on demande son adresse une seule fois. */
function MagasinLeclerc({ adresse, changer }: { adresse: string; changer: (adresse: string) => void }) {
  const [saisie, setSaisie] = useState('');
  if (adresse) {
    return <p>Magasin : <strong>{nomMagasinLeclerc(adresse)}</strong>. <button type="button" class="lien" onClick={() => changer('')}>Changer</button></p>;
  }
  return (
    <div class="filet leclerc">
      <p>
        Chez E.Leclerc, la recherche dépend du magasin. Une seule fois : ouvrez{' '}
        <a href="https://www.leclercdrive.fr/" target="_blank" rel="noopener noreferrer">leclercdrive.fr</a>, entrez dans votre
        magasin, copiez l'adresse de la page et collez-la ici.
      </p>
      <input
        type="url" inputMode="url" class="champ-plein" autoComplete="off" aria-label="Adresse de mon magasin E.Leclerc Drive"
        placeholder="https://fd…/magasin-…" value={saisie}
        onInput={(e) => {
          const v = (e.target as HTMLInputElement).value;
          setSaisie(v);
          const magasin = lireMagasinLeclerc(v);
          if (magasin) { setSaisie(''); changer(magasin); }
        }}
      />
      {saisie && (
        <p role="alert"><strong>
          {adresseLeclercIncomplete(saisie)
            ? 'Il manque le magasin : entrez dans votre magasin, l\'adresse doit contenir « magasin- ».'
            : 'Collez l\'adresse d\'une page de votre magasin E.Leclerc Drive.'}
        </strong></p>
      )}
    </div>
  );
}

// ---------- Bouton Drive ----------

function VersDrive({ c, config, liste }: { c: LigneCourse; config: Config; liste: Liste }) {
  const enseigne = ENSEIGNES.find((e) => e.id === liste.drive.enseigne);
  if (!enseigne) return null;
  const lien = lienDrive(liste.drive, termeDeRecherche(c, config.enfants.some((e) => e.ageMois < 12)));
  // Leclerc sans magasin : on renvoie au choix du magasin.
  if (!lien) return <Lien vers="magasin" class="vers-drive" aria-label={`${c.nom} : indiquer d'abord mon magasin ${enseigne.nom}`}>Mon Drive</Lien>;
  const ouvert = liste.ouverts.has(c.id);
  return (
    <a
      class={`vers-drive ${ouvert ? 'ouvert' : ''}`} href={lien} target="_blank" rel="noopener noreferrer"
      aria-label={`Ajouter à mon Drive : ${c.nom}, recherche ${enseigne.nom} dans un nouvel onglet${ouvert ? ' (déjà ouverte)' : ''}`}
      onClick={() => liste.noterOuvert(c.id)}
    >
      {ouvert ? 'Ouvert' : 'Mon Drive'}
    </a>
  );
}

// ---------- Un rayon par écran ----------

export function Courses({ session, config, liste, arg }: Props & { arg: string }) {
  const nav = useNav();
  const { rayons, placard } = etapesDeCourses(session);
  const i = Math.min(Math.max(0, Number(arg) || 0), rayons.length - 1);
  const courant = rayons[i];
  const noms = [...rayons.map((r) => LIBELLE_RAYON[r.rayon]), ...(placard.length ? ['Le placard'] : [])];
  const aller = (k: number) => (k < rayons.length ? nav.remplacer('courses', k) : nav.aller('placard'));
  if (!courant) return <Placard session={session} config={config} liste={liste} />;
  const suivant = rayons[i + 1];
  return (
    <Ecran
      ton={TONS[courant.rayon]} classe="rayon"
      pied={(
        <Pied>
          {suivant ? <Action icone="fleche" onClick={() => aller(i + 1)}>{LIBELLE_RAYON[suivant.rayon]}</Action>
            : placard.length ? <Action icone="fleche" vers="placard">Vérifier le placard</Action>
              : <Action icone="fleche" vers="cuisine">Passer en cuisine</Action>}
        </Pied>
      )}
    >
      <Barres noms={noms} fait={i} aller={aller} />
      <header>
        <h1 tabIndex={-1} class="titre-rayon">{LIBELLE_RAYON[courant.rayon]}</h1>
        <Lien vers="magasin" retour class="lien">{ENSEIGNES.find((e) => e.id === liste.drive.enseigne)?.nom ?? 'En magasin'}</Lien>
      </header>
      <ul class="articles">
        {courant.articles.map((c) => {
          const pris = liste.pris.has(c.id);
          return (
            <li key={c.id} class={pris ? 'pris' : ''}>
              <button type="button" aria-pressed={pris} onClick={() => liste.prendre(c.id)}>
                <span class="article">{nomCourt(c.nom)}</span>
                <span>{quantite(c.quantite, c.unite)}, pour {pluriel(c.recettes.length, 'plat')}{precision(c, config)}</span>
              </button>
              {!pris && <VersDrive c={c} config={config} liste={liste} />}
            </li>
          );
        })}
      </ul>
      <div class="bas-de-corps"><VersLaListe /></div>
    </Ecran>
  );
}

const precision = (c: LigneCourse, config: Config) =>
  (c.id === 'lait' && config.enfants.some((e) => e.ageMois < 12) ? ', infantile avant 1 an' : c.surgele ? ', surgelé' : '');

// ---------- Le placard ----------

export function Placard({ session, config, liste }: Props) {
  const nav = useNav();
  const { rayons, placard } = etapesDeCourses(session);
  const reste = placard.filter((c) => !liste.pris.has(c.id));
  return (
    <Ecran ton="orange" classe="placard" pied={<Pied><Action vers="cuisine" icone="fleche">Passer en cuisine</Action></Pied>}>
      <Barres noms={[...rayons.map((r) => LIBELLE_RAYON[r.rayon]), 'Le placard']} fait={rayons.length} aller={(k) => { if (k < rayons.length) nav.aller('courses', k); }} />
      <h1 tabIndex={-1} class="t2">Barrez ce que vous avez déjà.</h1>
      <div class="mots grands">
        {placard.map((c) => (
          <MotABarrer key={c.id} barre={liste.pris.has(c.id)} onClick={() => liste.prendre(c.id)} detail={quantite(c.quantite, c.unite)}>{nomCourt(c.nom)}</MotABarrer>
        ))}
      </div>
      {liste.drive.enseigne && reste.length > 0 && (
        <ul class="articles petits">
          {reste.map((c) => <li key={c.id}><span class="article">{nomCourt(c.nom)}</span><VersDrive c={c} config={config} liste={liste} /></li>)}
        </ul>
      )}
      <p class="bilan">{reste.length ? `Encore ${reste.length} à prendre en épicerie.` : 'Rien à acheter en épicerie.'}</p>
      <VersLaListe />
    </Ecran>
  );
}

// ---------- Emporter la liste ----------

const VersLaListe = () => <Lien vers="liste" class="lien">Copier, envoyer ou imprimer la liste</Lien>;

export interface RayonAEmporter { titre: string; lignes: { c: LigneCourse; texte: string }[] }

/** La liste, rayon par rayon puis le placard, sans les articles de `sans`. Sert au texte, au tableur et au papier. */
export function listeAEmporter(session: Session, config: Config, sans: ReadonlySet<string> = new Set()): RayonAEmporter[] {
  const { rayons, placard } = etapesDeCourses(session);
  const lignes = (articles: LigneCourse[]) => articles.filter((c) => !sans.has(c.id))
    .map((c) => ({ c, texte: `${nomCourt(c.nom)}, ${quantite(c.quantite, c.unite)}${precision(c, config)}` }));
  return [
    ...rayons.map((r) => ({ titre: LIBELLE_RAYON[r.rayon], lignes: lignes(r.articles) })),
    { titre: 'À vérifier dans le placard', lignes: lignes(placard) },
  ].filter((r) => r.lignes.length);
}

export const titreDeLaListe = (session: Session) => `Courses pour ${pluriel(session.recettes.length, 'plat')} (${NOM})`;

/**
 * Une ligne par article, les rayons en capitales : lisible dans un message, et prêt à devenir une liste à cocher
 * (Rappels fait un rappel par ligne collée ; Notes et Keep transforment chaque ligne en case).
 */
export function texteDeLaListe(session: Session, rayons: RayonAEmporter[]): string {
  return [titreDeLaListe(session), ...rayons.map((r) => [r.titre.toLocaleUpperCase('fr-FR'), ...r.lignes.map((l) => l.texte)].join('\n'))].join('\n\n');
}

/** Pour Excel, Numbers ou Google Sheets : point-virgule et UTF-8 avec BOM, comme les attend un Excel français. */
export function csvDeLaListe(rayons: RayonAEmporter[], config: Config): string {
  const champ = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const nombre = (q: number) => q.toLocaleString('fr-FR', { maximumFractionDigits: 0, useGrouping: false });
  const lignes = rayons.flatMap((r) => r.lignes.map(({ c }) => {
    const pincee = c.unite !== 'piece' && c.quantite < 1;
    const unite = pincee ? 'pincée' : c.unite === 'piece' ? 'pièce' : c.unite;
    return [r.titre, nomCourt(c.nom), pincee ? '' : nombre(c.quantite), unite, precision(c, config).replace(/^, /, '')];
  }));
  return `\uFEFF${[['Rayon', 'Article', 'Quantité', 'Unité', 'Précision'], ...lignes].map((l) => l.map(champ).join(';')).join('\r\n')}\r\n`;
}

/** Copie un texte. Si le presse-papier est refusé (vieux navigateurs, navigateurs intégrés aux applis), on réessaie à l'ancienne. */
async function copierTexte(texte: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    const zone = Object.assign(document.createElement('textarea'), { value: texte, readOnly: true });
    Object.assign(zone.style, { position: 'fixed', top: '0', opacity: '0' });
    document.body.append(zone);
    zone.select();
    try { return document.execCommand('copy'); } catch { return false; } finally { zone.remove(); }
  }
}

function telecharger(nom: string, contenu: string, type: string): void {
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nom });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function Emporter({ session, config, liste, courses, imprimer }: Props & {
  courses: NomEcran; imprimer: (quoi: Quoi, sans?: ReadonlySet<string>) => void;
}) {
  const nav = useNav();
  const [sansBarres, setSansBarres] = useState(true);
  const [copie, setCopie] = useState<'' | 'ok' | 'non'>('');
  const barres = session.courses.filter((c) => liste.pris.has(c.id)).length;
  const sans = sansBarres ? liste.pris : new Set<string>();
  const rayons = listeAEmporter(session, config, sans);
  const texte = texteDeLaListe(session, rayons);
  const copier = async () => setCopie(await copierTexte(texte) ? 'ok' : 'non');
  const envoyer = async () => {
    try {
      await navigator.share({ title: titreDeLaListe(session), text: texte });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') await copier();
    }
  };
  const rang = (titre: ComponentChildren, detail: string, faire: () => void) => (
    <button type="button" class="rang-lien" onClick={faire}><span><span class="moyen">{titre}</span><span class="detail">{detail}</span></span><Fleche /></button>
  );
  return (
    <Ecran
      ton="vert" classe="emporter"
      pied={<Pied><Action onClick={() => (peutReculer() ? history.back() : nav.aller(courses))}>Retour aux courses</Action></Pied>}
    >
      <h1 tabIndex={-1} class="t1">Emportez la liste.</h1>
      {barres > 0 && (
        <Interrupteur
          titre="Sans ce qui est barré" detail={`${pluriel(barres, 'article déjà pris', 'articles déjà pris')} ou déjà à la maison`}
          oui={sansBarres} changer={() => setSansBarres(!sansBarres)}
        />
      )}
      {rayons.length === 0 ? <p class="chapo">Tout est barré : il ne reste rien à acheter.</p> : (
        <>
          <div>
            {'share' in navigator && rang('Envoyer la liste', 'par SMS, WhatsApp ou mail', envoyer)}
            {rang(<span aria-live="polite">{copie === 'ok' ? 'Liste copiée' : 'Copier la liste'}</span>, copie === 'non' ? 'Copie refusée par ce navigateur : sélectionnez le texte plus bas' : 'à coller dans Notes, Keep ou un message', copier)}
            {rang('Imprimer la liste', 'une page à cocher, ou un PDF', () => imprimer('courses', sans))}
            {rang('Pour un tableur', 'fichier CSV : Excel, Numbers, Google Sheets', () => telecharger('courses-mon-petit-batch.csv', csvDeLaListe(rayons, config), 'text/csv;charset=utf-8'))}
          </div>
          <details open={copie === 'non'}>
            <summary>Voir la liste en texte</summary>
            <textarea class="champ-plein texte-liste" readOnly aria-label="Liste à copier" value={texte} onFocus={(e) => (e.target as HTMLTextAreaElement).select()} />
          </details>
          <p class="bilan petit">
            Sur iPhone, collée dans Rappels, la liste fait un rappel par ligne. Dans Notes ou Google Keep, passez-la en liste à
            cocher : chaque ligne devient une case.
          </p>
        </>
      )}
    </Ecran>
  );
}
