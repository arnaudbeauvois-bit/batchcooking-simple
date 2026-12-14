// Test de couverture du catalogue : simule des milliers de familles et signale celles
// qui ont moins de SEUIL recettes candidates pour un type de repas.
// Usage : node scripts/couverture.ts [--profils 3000] [--seuil 10] [--strict]

import { chargerCatalogue } from '../src/charger.ts';
import {
  profilsDesEnfants, raisonInadaptee, servitPour, trancheDeLAge, TYPES_REPAS,
  type Contexte, type DemandeSession, type Equipement, type Tranche, type TypeRepas,
} from '../src/index.ts';

const args = process.argv.slice(2);
const option = (nom: string, defaut: number) => {
  const i = args.indexOf(`--${nom}`);
  return i >= 0 ? Number(args[i + 1]) : defaut;
};
const NB_PROFILS = option('profils', 3000);
const SEUIL = option('seuil', 10);
const STRICT = args.includes('--strict');
// À 4-6 mois, on introduit peu d'aliments à la fois et on les répète : il en faut moins.
const SEUIL_4_6 = Math.min(SEUIL, option('seuil-4-6', 6));

const catalogue = chargerCatalogue();

// Générateur reproductible.
let graine = 12345;
const hasard = () => ((graine = (graine * 1103515245 + 12345) % 2147483648) / 2147483648);
const choisir = <T>(liste: readonly T[]): T => liste[Math.floor(hasard() * liste.length)]!;

// Cuisines réalistes : toutes ont des plaques ; les moules ne sont pas garantis.
const CUISINES: Record<string, Equipement[]> = {
  'studio sans four': ['plaques', 'micro-ondes', 'mixeur-plongeant'],
  standard: ['plaques', 'four', 'micro-ondes', 'mixeur-plongeant', 'moule-cake'],
  complete: ['plaques', 'four', 'micro-ondes', 'cuiseur-vapeur', 'airfryer', 'autocuiseur', 'blender', 'mixeur-plongeant',
    'moules-muffins', 'moule-cake', 'ramequins', 'plaque-patisserie', 'pots-verre', 'bacs-glacons'],
  'robot bebe': ['plaques', 'robot-bebe', 'micro-ondes'],
  'robot cuiseur': ['plaques', 'robot-cuiseur', 'four', 'moules-muffins'],
  'airfryer sans four': ['plaques', 'airfryer', 'micro-ondes', 'blender', 'moules-muffins'],
};
const AGES = [5, 7, 10, 15, 20, 28, 33, 40];
const BANNISSABLES = [...catalogue.ingredients.values()].filter((i) => !i.placard).map((i) => i.id);

interface Echec {
  type: TypeRepas; tranche: Tranche; mois: number; cuisine: string; bannis: number; candidats: number; combinaison: string;
}
const echecs: Echec[] = [];
const raisons = new Map<string, number>();
let tests = 0;

for (let n = 0; n < NB_PROFILS; n++) {
  const cuisine = choisir(Object.keys(CUISINES));
  const nbEnfants = 1 + Math.floor(hasard() * 3);
  const demande: DemandeSession = {
    enfants: Array.from({ length: nbEnfants }, () => ({
      ageMois: choisir(AGES),
      exclusions: { ingredients: Array.from({ length: Math.floor(hasard() * 5) }, () => choisir(BANNISSABLES)) },
    })),
    equipement: CUISINES[cuisine]!,
    repas: { dejeuner: 4, dessert: 4, gouter: 4 },
    dureeMaxMin: 180,
    mois: 1 + Math.floor(hasard() * 12),
  };
  const ctx: Contexte = { catalogue, mois: demande.mois, equipement: new Set(demande.equipement) };
  const profils = profilsDesEnfants(demande);
  for (const profil of profils) {
    for (const type of TYPES_REPAS) {
      tests++;
      let nb = 0;
      for (const r of catalogue.recettes) {
        if (!servitPour(r, type)) continue;
        const raison = raisonInadaptee(r, profil, ctx);
        if (raison === null) nb++;
        else raisons.set(raison, (raisons.get(raison) ?? 0) + 1);
      }
      if (nb < (profil.tranche === 'm4-6' ? SEUIL_4_6 : SEUIL)) {
        const tranche = trancheDeLAge(profil.ageMois)!;
        echecs.push({
          type, tranche, mois: demande.mois, cuisine, bannis: profil.ingredientsExclus.size, candidats: nb,
          combinaison: `${type} × ${tranche}`,
        });
      }
    }
  }
}

const pct = (n: number, d: number) => `${((100 * n) / d).toFixed(1)} %`;
const regrouper = <K extends keyof Echec>(cle: K) => {
  const m = new Map<Echec[K], number>();
  for (const e of echecs) m.set(e[cle], (m.get(e[cle]) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};

console.log(`Catalogue : ${catalogue.recettes.length} recettes, ${catalogue.ingredients.size} ingrédients`);
for (const t of TYPES_REPAS) console.log(`  ${t} : ${catalogue.recettes.filter((r) => r.type === t).length}`);
console.log(`\n${tests} cas (enfant × type de repas) testés, seuil ${SEUIL} candidats (${SEUIL_4_6} pour les 4-6 mois)`);
console.log(`Cas sous le seuil : ${echecs.length} (${pct(echecs.length, tests)})`);
console.log(`Cas sans aucune recette : ${echecs.filter((e) => e.candidats === 0).length}`);

if (echecs.length) {
  for (const [titre, cle] of [
    ['type × tranche', 'combinaison'], ['cuisine', 'cuisine'], ['mois', 'mois'], ['nombre de bannis', 'bannis'],
  ] as const) {
    console.log(`\nÉchecs par ${titre} :`);
    for (const [k, n] of regrouper(cle)) console.log(`  ${String(k).padEnd(22)} ${n}`);
  }
  console.log('\nRaisons de rejet (toutes recettes confondues) :');
  for (const [r, n] of [...raisons.entries()].sort((a, b) => b[1] - a[1])) console.log(`  ${r.padEnd(14)} ${n}`);
  console.log('\n→ Écrire en priorité des recettes pour les combinaisons type × tranche les plus en échec.');
}

if (STRICT && echecs.length) process.exit(1);
