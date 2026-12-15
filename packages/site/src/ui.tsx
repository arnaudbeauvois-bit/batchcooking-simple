// Pièces communes des écrans : cadre, barre du bas, icônes, assiette.

import type { ComponentChildren } from 'preact';
import type { Recette } from '@batchcooking/engine';
import { catalogue } from './donnees.ts';
import { pluriel } from './format.ts';
import { illustrationDe } from './illustration.ts';
import { Lien, type Ecran as NomEcran } from './navigation.tsx';

/** Fonds disponibles. Un plat apporte sa propre couleur avec une classe `teinte-…`. */
export type Ton = 'noir' | 'jaune' | 'orange' | 'bleu' | 'ciel' | 'rouge' | 'rose' | 'violet' | 'vert' | 'ambre' | 'blanc';

export function Ecran({ ton, classe = '', children, pied }: {
  ton?: Ton; classe?: string; children: ComponentChildren; pied?: ComponentChildren;
}) {
  return (
    <section class={`ecran ${ton ? `ton-${ton}` : ''} ${classe}`}>
      <div class="corps">{children}</div>
      {pied}
    </section>
  );
}

const Trace = ({ d, epaisseur = 2.5, taille = 32 }: { d: string; epaisseur?: number; taille?: number }) => (
  <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={epaisseur} stroke-linecap="square" aria-hidden="true">
    <path d={d} />
  </svg>
);
export const Fleche = () => <Trace d="M3 12h17M13 5l7 7-7 7" />;
export const Coche = () => <Trace d="M4 13l5 5L20 6" epaisseur={2.8} />;
export const Plus = ({ taille = 28 }: { taille?: number }) => <Trace d="M12 3v18M3 12h18" epaisseur={3} taille={taille} />;
export const Moins = () => <Trace d="M3 12h18" epaisseur={3} taille={28} />;
export const Croix = ({ taille = 30 }: { taille?: number }) => <Trace d="M4 4l16 16M20 4L4 20" epaisseur={3} taille={taille} />;

const icones = { fleche: Fleche, coche: Coche };

/** Barre du bas : le sommaire, toujours au même endroit, puis une ou deux actions. */
export function Pied({ children }: { children: ComponentChildren }) {
  return (
    <div class="pied">
      <Lien vers="sommaire" class="bouton-sommaire" aria-label="Sommaire">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <rect x="2" y="3" width="20" height="4.5" /><rect x="2" y="9.75" width="20" height="4.5" /><rect x="2" y="16.5" width="20" height="4.5" />
        </svg>
      </Lien>
      {children}
    </div>
  );
}

export function Action({ vers, arg, retour, onClick, icone, ton = 'noir', desactive, children }: {
  vers?: NomEcran; arg?: string | number; retour?: boolean; onClick?: () => void;
  icone?: keyof typeof icones; ton?: Ton; desactive?: boolean; children: ComponentChildren;
}) {
  const Icone = icone && icones[icone];
  const contenu = <><span>{children}</span>{Icone && <Icone />}</>;
  const classe = `action ton-${ton} ${icone ? 'avec-icone' : ''}`;
  return vers
    ? <Lien vers={vers} arg={arg} retour={retour} class={classe} onClick={onClick}>{contenu}</Lien>
    : <button type="button" class={classe} onClick={onClick} disabled={desactive}>{contenu}</button>;
}

/** Barres d'avancement ; cliquables si `aller` est donné. */
export function Barres({ noms, fait, aller }: { noms: string[]; fait: number; aller?: (i: number) => void }) {
  return (
    <div class="barres">
      {noms.map((nom, i) => aller
        ? <button key={i} type="button" class={i <= fait ? 'faite' : ''} aria-label={nom} aria-current={i === fait ? 'step' : undefined} onClick={() => aller(i)} />
        : <span key={i} class={i <= fait ? 'faite' : ''} />)}
    </div>
  );
}

export function Assiette({ recette, decor }: { recette: Recette; decor?: boolean }) {
  return (
    <svg
      class="assiette" viewBox="44 10 316 300" preserveAspectRatio="xMidYMid meet"
      {...(decor ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `Illustration : ${recette.nom}` })}
      dangerouslySetInnerHTML={{ __html: illustrationDe(recette, catalogue) }}
    />
  );
}

/** Mot à barrer : le geste de tous les « je n'en veux pas » et « je l'ai déjà ». */
export function MotABarrer({ barre, onClick, children, detail }: {
  barre: boolean; onClick: () => void; children: ComponentChildren; detail?: string;
}) {
  return (
    <button type="button" class={`mot ${barre ? 'barre-oui' : ''}`} aria-pressed={barre} onClick={onClick}>
      <span class="mot-nom">{children}</span>{detail && <span class="mot-detail"> {detail}</span>}
    </button>
  );
}

/** Un oui ou non qui se lit d'un coup d'œil. */
export function Interrupteur({ titre, detail, oui, changer }: { titre: string; detail: string; oui: boolean; changer: () => void }) {
  return (
    <button type="button" class="interrupteur" role="switch" aria-checked={oui} onClick={changer}>
      <span><span class="moyen">{titre}</span><span class="detail">{detail}</span></span>
      <span class="etat">{oui ? 'Oui' : 'Non'}</span>
    </button>
  );
}

/** Taille d'un titre selon sa longueur : les noms de plats vont de 12 à 80 caractères. */
export const tailleTitre = (nom: string) => (nom.length <= 26 ? 't1' : nom.length <= 42 ? 't2' : nom.length <= 60 ? 't3' : 't4');

/** Les allergies d'abord, toujours visibles ; au-delà de deux remarques, les autres se déplient. */
export function Remarques({ liste }: { liste: string[] }) {
  if (!liste.length) return null;
  const triees = [...liste].sort((a, b) => Number(b.startsWith('Allergie')) - Number(a.startsWith('Allergie')));
  const vues = Math.max(liste.length <= 2 ? 2 : 1, triees.filter((a) => a.startsWith('Allergie')).length);
  const autres = triees.slice(vues);
  const puces = (l: string[]) => <ul>{l.map((a) => <li key={a}>{a}</li>)}</ul>;
  return (
    <div class="remarques">
      {puces(triees.slice(0, vues))}
      {autres.length > 0 && <details><summary>{pluriel(autres.length, 'autre remarque', 'autres remarques')}</summary>{puces(autres)}</details>}
    </div>
  );
}
