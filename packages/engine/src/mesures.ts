// Les quantités comme on les compte en cuisine : « 13 carottes », « ½ verre de riz (105 g) »,
// « 4 cuillères à soupe de lait de coco », et le remplissage des textes qui les citent.

import type { Ingredient } from './types.ts';

export const nomCourt = (nom: string) => nom.replace(/\s*\(.*\)\s*/, '').trim();
const nombre = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const VOYELLE = /^([aeiouyàâéèêëîïôùûœæ]|huile|herbe)/i;
/** « de riz », « d'épinards » */
export const de = (mot: string) => (VOYELLE.test(mot) ? `d'${mot}` : `de ${mot}`);

/** « a, b et c » */
export function enumerer(mots: string[], lien = 'et'): string {
  return mots.length < 2 ? mots.join('') : `${mots.slice(0, -1).join(', ')} ${lien} ${mots.at(-1)}`;
}

/** Grammes ou millilitres, arrondis comme on les lit sur une balance de cuisine. */
export function poids(g: number, unite: Ingredient['unite'] = 'g'): string {
  const u = unite === 'ml' ? ['L', 'ml'] : ['kg', 'g'];
  if (g >= 1000) return `${nombre(g / 1000)} ${u[0]}`;
  return `${g >= 150 ? Math.round(g / 10) * 10 : g >= 15 ? Math.round(g / 5) * 5 : Math.max(1, Math.round(g))} ${u[1]}`;
}

const FRACTIONS: Record<string, string> = { 0.25: '¼', 0.5: '½', 0.75: '¾' };

/** « ½ verre », « 1 ½ verre », « 2 verres », « ¼ d'oignon » */
export function compter(n: number, un: string, des: string): string {
  const entier = Math.floor(n);
  const fraction = FRACTIONS[n - entier] ?? '';
  if (!entier && fraction && fraction !== '½') return `${fraction} ${de(un)}`;
  return `${[entier || '', fraction].filter(Boolean).join(' ')} ${n >= 2 ? des : un}`;
}

/** Nombre d'unités de cuisine (carottes, verres…) pour ces grammes nets, ou null si on le pèse. */
export function unites(ing: Ingredient, gNets: number): number | null {
  const m = ing.mesure;
  if (!m) return null;
  const pas = m.pas ?? 1;
  return Math.max(pas, Math.round(gNets / (ing.rendement ?? 1) / m.g / pas) * pas);
}

/** La quantité à lire en cuisinant. `n` impose un nombre d'unités déjà compté ailleurs. */
export function quantiteEnCuisine(ing: Ingredient, gNets: number, n = unites(ing, gNets)): string {
  const m = ing.mesure;
  const nom = nomCourt(ing.nom).toLowerCase().replace(/\bparis\b/, 'Paris');
  // Moins d'un tiers de la plus petite mesure : on ne sort pas la cuillère.
  if (gNets < 1 || (m?.de && gNets < (m.g * (m.pas ?? 1)) / 3)) return `1 pincée ${de(m?.de ?? nom)}`;
  if (!m || n === null) return `${poids(gNets, ing.unite)} ${de(nom)}`;
  return `${compter(n, m.un, m.des)}${m.de ? ` ${de(m.de)}` : ''}${m.poids ? ` (${poids(gNets, ing.unite)})` : ''}`;
}

/** Un texte dont les trous sont remplis ; null s'il manque un ingrédient. */
export type Trous = (cle: string) => string | null;

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Remplit un texte de fiche. `{carotte}` : la quantité. `{liste a b c}` : les quantités présentes, énumérées.
 * `[ et {cumin}]` : passage retiré si l'ingrédient n'est pas dans la session.
 */
export function rediger(modele: string, trous: Trous): string {
  const remplir = (texte: string): string | null => {
    let manque = false;
    const sortie = texte.replace(/\{([^}]+)\}/g, (_, cle: string) => {
      if (cle.startsWith('liste ')) return enumerer(cle.slice(6).split(' ').flatMap((c) => trous(c) ?? []));
      const valeur = trous(cle);
      if (valeur === null) manque = true;
      return valeur ?? '';
    });
    return manque ? null : sortie;
  };
  const sansOptions = modele.replace(/\[([^\]]*)\]/g, (_, passage: string) => remplir(passage) ?? '');
  const texte = remplir(sansOptions);
  if (texte === null) throw new Error(`Texte de geste : ingrédient absent dans « ${modele} »`);
  return majuscule(texte);
}

/** Les clés citées entre accolades dans un texte. */
export const trousCites = (modele: string): string[] =>
  [...modele.matchAll(/\{([^}]+)\}/g)].flatMap((m) => (m[1]!.startsWith('liste ') ? m[1]!.slice(6).split(' ') : [m[1]!]));

/** « la moitié », « un tiers », « 80 g » : la part d'un plat dans une découpe commune. */
export function partEnMots(part: number): string | null {
  const PARTS: [number, string][] = [
    [1 / 4, 'un quart'], [1 / 3, 'un tiers'], [1 / 2, 'la moitié'], [2 / 3, 'les deux tiers'], [3 / 4, 'les trois quarts'],
  ];
  const proche = PARTS.find(([p]) => Math.abs(p - part) <= 0.06);
  return proche ? proche[1] : null;
}
