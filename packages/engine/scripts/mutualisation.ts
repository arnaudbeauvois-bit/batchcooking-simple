// Mesure le partage d'ingrédients entre les recettes d'une session, sur des familles simulées.
// Usage : node scripts/mutualisation.ts [--profils 400]

import { chargerCatalogue } from '../src/charger.ts';
import { genererSession, type DemandeSession, type Equipement } from '../src/index.ts';

const args = process.argv.slice(2);
const i = args.indexOf('--profils');
const NB = i >= 0 ? Number(args[i + 1]) : 400;
const catalogue = chargerCatalogue();

let graine = 777;
const hasard = () => ((graine = (graine * 1103515245 + 12345) % 2147483648) / 2147483648);
const choisir = <T>(l: readonly T[]) => l[Math.floor(hasard() * l.length)]!;
const CUISINES: Equipement[][] = [
  ['plaques', 'micro-ondes', 'mixeur-plongeant'],
  ['plaques', 'four', 'micro-ondes', 'mixeur-plongeant', 'moule-cake'],
  ['plaques', 'four', 'micro-ondes', 'cuiseur-vapeur', 'airfryer', 'mixeur-plongeant', 'moules-muffins', 'moule-cake', 'ramequins'],
];
const AGES = [5, 7, 10, 15, 20, 28, 33, 40];

let distincts = 0, partages = 0, recettes = 0, gain = 0, proteineMax = 0, nbDej = 0;
for (let n = 0; n < NB; n++) {
  const demande: DemandeSession = {
    enfants: Array.from({ length: 1 + Math.floor(hasard() * 2) }, () => ({ ageMois: choisir(AGES) })),
    equipement: choisir(CUISINES),
    repas: { dejeuner: 4, dessert: 4, gouter: choisir([0, 4]) },
    dureeMaxMin: 240,
    mois: 1 + Math.floor(hasard() * 12),
    graine: n + 1,
  };
  const s = genererSession(demande, catalogue);
  const usage = new Map<string, number>();
  for (const r of s.recettes) {
    for (const ing of r.ingredients) {
      if (catalogue.ingredients.get(ing.id)?.placard) continue;
      usage.set(ing.id, (usage.get(ing.id) ?? 0) + 1);
    }
  }
  distincts += usage.size;
  partages += [...usage.values()].filter((u) => u >= 2).length;
  recettes += s.recettes.length;
  gain += s.planning.taches.filter((t) => t.type === 'mise-en-place').length;
  const dej = s.recettes.filter((r) => r.type === 'dejeuner');
  if (dej.length >= 3) {
    const familles = new Map<string, number>();
    for (const r of dej) {
      const p = r.ingredients.map((x) => catalogue.ingredients.get(x.id)!).find((x) => x.categorie === 'proteine');
      if (p) familles.set(p.famille, (familles.get(p.famille) ?? 0) + 1);
    }
    proteineMax += Math.max(0, ...familles.values()) / dej.length;
    nbDej++;
  }
}
console.log(`${NB} sessions simulées (4 déjeuners, 4 desserts, 0 ou 4 goûters)`);
console.log(`Recettes par session            : ${(recettes / NB).toFixed(1)}`);
console.log(`Ingrédients frais distincts      : ${(distincts / NB).toFixed(1)}`);
console.log(`dont utilisés dans 2+ recettes   : ${(partages / NB).toFixed(1)} (${((100 * partages) / distincts).toFixed(0)} %)`);
console.log(`Mises en place groupées          : ${(gain / NB).toFixed(1)} par session`);
console.log(`Part de la protéine dominante    : ${((100 * proteineMax) / Math.max(nbDej, 1)).toFixed(0)} % des déjeuners`);
