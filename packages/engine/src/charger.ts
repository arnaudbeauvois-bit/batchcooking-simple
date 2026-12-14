// Chargement du catalogue YAML depuis le disque (Node uniquement).
// Le site web utilise une version JSON précompilée, via `catalogueDepuisDonnees`.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import { catalogueDepuisDonnees } from './catalogue.ts';
import type { Catalogue, Recette } from './types.ts';
import { validerCatalogue } from './validation.ts';

export const DOSSIER_CATALOGUE = new URL('../../../catalogue/', import.meta.url);

/** Fichiers source du catalogue (pour recharger en développement). */
export function fichiersDuCatalogue(dossier: URL = DOSSIER_CATALOGUE): URL[] {
  const recettes = new URL('recettes/', dossier);
  return [
    new URL('ingredients.yaml', dossier),
    ...readdirSync(recettes).filter((f) => f.endsWith('.yaml')).map((f) => new URL(f, recettes)),
  ];
}

/** Charge et valide le catalogue. Lève une erreur détaillée si le catalogue est incohérent. */
export function chargerCatalogue(dossier: string | URL = DOSSIER_CATALOGUE): Catalogue {
  const racine = dossier instanceof URL ? dossier : pathToFileURL(join(dossier, '/'));
  const ingredients = parse(readFileSync(new URL('ingredients.yaml', racine), 'utf8'));
  const dossierRecettes = new URL('recettes/', racine);
  const recettes: Recette[] = [];
  for (const fichier of readdirSync(dossierRecettes).filter((f) => f.endsWith('.yaml')).sort()) {
    const contenu = parse(readFileSync(new URL(fichier, dossierRecettes), 'utf8'));
    if (!Array.isArray(contenu)) throw new Error(`${join('recettes', fichier)} : une liste de recettes est attendue`);
    recettes.push(...contenu);
  }
  const catalogue = catalogueDepuisDonnees(ingredients, recettes);
  const erreurs = validerCatalogue(catalogue);
  if (erreurs.length) throw new Error(`Catalogue invalide :\n- ${erreurs.join('\n- ')}`);
  return catalogue;
}
