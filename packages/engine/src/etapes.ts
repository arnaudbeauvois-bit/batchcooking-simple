// Répartit les étapes d'une recette entre préparation (avant cuisson), cuisson et finition (après).
// Les étapes sont écrites dans l'ordre chronologique : tout ce qui précède la première étape de cuisson
// est de la préparation, tout ce qui suit la dernière est de la finition.

import type { Recette } from './types.ts';

export interface EtapesParPhase {
  preparation: string[];
  cuisson: string[];
  finition: string[];
}

const CUISSON = new RegExp(
  '\\b(cuire|cuisez|précuire|faire cuire|mijoter|mijotés?|rôtir|pocher|enfourner|griller|gratiner|faire revenir|'
  + 'faire suer|faire dorer|porter à ébullition|porter à frémissement|compoter|nacrer|saisir|blanchir|'
  + 'au four|à la vapeur|au micro-ondes|à la poêle|à la casserole|à l\'airfryer|à l\'autocuiseur)\\b',
  'i',
);

/** Découpe les étapes en phrases : une étape mêle souvent préparation et cuisson. */
export function phrases(etapes: string[]): string[] {
  return etapes
    .flatMap((e) => e.split(/(?<=[.!?])\s+(?=[A-ZÀÂÉÈÊÎÔÛÇŒ])|\s+;\s+/))
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .map((p) => (/[.!?]$/.test(p) ? p : `${p}.`));
}

export function etapesParPhase(recette: Recette): EtapesParPhase {
  const etapes = phrases(recette.etapes);
  const indices = etapes.flatMap((e, i) => (CUISSON.test(e) ? [i] : []));
  if (indices.length === 0) {
    // Sans cuisson : la dernière étape (mixer, répartir…) est la finition.
    return etapes.length > 1
      ? { preparation: etapes.slice(0, -1), cuisson: [], finition: etapes.slice(-1) }
      : { preparation: etapes, cuisson: [], finition: [] };
  }
  const premier = indices[0]!;
  const dernier = indices[indices.length - 1]!;
  return {
    preparation: etapes.slice(0, premier),
    cuisson: etapes.slice(premier, dernier + 1),
    finition: etapes.slice(dernier + 1),
  };
}
