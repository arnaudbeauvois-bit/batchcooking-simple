// « Tout changer » : un autre menu, avec les mêmes envies.
// Avancer la graine ne suffit pas : le hasard pèse peu face aux ingrédients partagés, et le même menu revenait
// une fois sur quatre. On écarte donc les plats affichés, autant que le catalogue le permet.

import { genererSession } from './session.ts';
import type { Catalogue, DemandeSession, Session } from './types.ts';

/** `n` plats du menu, pris tour à tour dans chaque type de repas. */
function repartir(session: Session, n: number): string[] {
  const parType = new Map<string, string[]>();
  for (const r of session.recettes) parType.set(r.type, [...(parType.get(r.type) ?? []), r.recette.id]);
  const files = [...parType.values()];
  const choisis: string[] = [];
  for (let i = 0; choisis.length < n && files.some((f) => i < f.length); i++) {
    for (const f of files) if (i < f.length && choisis.length < n) choisis.push(f[i]!);
  }
  return choisis;
}

/**
 * Plats du menu actuel à écarter pour en composer un autre, sans perdre de plat ni ajouter d'avertissement :
 * tous si possible, sinon la moitié, sinon un quart, sinon aucun (la graine seule change alors le menu).
 * Le nouveau menu est celui de la même demande, avec la graine suivante et ces plats en plus des exclus.
 */
export function platsAEcarter(demande: DemandeSession, session: Session, catalogue: Catalogue): string[] {
  const total = session.recettes.length;
  const deja = demande.recettesExclues ?? [];
  for (const n of [total, Math.ceil(total / 2), Math.ceil(total / 4)]) {
    const ecartes = repartir(session, n);
    const essai = genererSession(
      { ...demande, menu: undefined, graine: (demande.graine ?? 1) + 1, recettesExclues: [...deja, ...ecartes] },
      catalogue,
    );
    if (essai.recettes.length >= total && essai.avertissements.length <= session.avertissements.length) return ecartes;
  }
  return [];
}
