// Identité visuelle d'un plat dans une session : une couleur et un numéro, repris partout où il est cité.

import { createContext } from 'preact';
import { useContext, useMemo } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { Session } from '@batchcooking/engine';

/** Huit teintes validées (distinction par les daltoniens comprise). Au-delà, la forme change. */
const NB_TEINTES = 8;

interface Repere { numero: number; nom: string; classe: string }

const Reperes = createContext<Map<string, Repere>>(new Map());

export function ReperesDesPlats({ session, children }: { session: Session; children: ComponentChildren }) {
  // Le rang dans le menu fixe la couleur : remplacer un plat ne change pas celle des autres.
  const reperes = useMemo(() => new Map(session.recettes.map((r, i) => [r.recette.id, {
    numero: i + 1,
    nom: r.recette.nom,
    classe: `teinte-${(i % NB_TEINTES) + 1}${i >= NB_TEINTES ? ' ronde' : ''}`,
  }])), [session]);
  return <Reperes.Provider value={reperes}>{children}</Reperes.Provider>;
}

export const useReperes = () => useContext(Reperes);

/** Petit aplat coloré et numéroté. */
export function Aplat({ id }: { id: string }) {
  const r = useReperes().get(id);
  return r ? <span class={`aplat ${r.classe}`} title={r.nom}>{r.numero}</span> : null;
}

/** Nom d'un plat précédé de son aplat. */
export function NomPlat({ id }: { id: string }) {
  const r = useReperes().get(id);
  if (!r) return null;
  return <span class={`nom-plat ${r.classe}`}><Aplat id={id} /> {r.nom}</span>;
}

/** Texte dans lequel chaque nom de plat de la session est repéré par son aplat. */
export function TexteAvecPlats({ texte }: { texte: string }) {
  const reperes = useReperes();
  // Les noms les plus longs d'abord : « Compote de pomme » ne doit pas couper « Compote de pomme et poire ».
  const noms = [...reperes].sort((a, b) => b[1].nom.length - a[1].nom.length);
  const morceaux: ComponentChildren[] = [];
  let reste = texte;
  while (reste) {
    let trouve: { i: number; id: string; nom: string } | null = null;
    for (const [id, { nom }] of noms) {
      const i = reste.indexOf(nom);
      if (i >= 0 && (!trouve || i < trouve.i)) trouve = { i, id, nom };
    }
    if (!trouve) break;
    morceaux.push(reste.slice(0, trouve.i), <NomPlat key={morceaux.length} id={trouve.id} />);
    reste = reste.slice(trouve.i + trouve.nom.length);
  }
  return <>{morceaux}{reste}</>;
}
