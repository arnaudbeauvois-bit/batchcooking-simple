// Liste les recettes du catalogue : type, identifiant, nom, ingrédients principaux, tranches d'âge.
// Usage : node scripts/lister.ts [dejeuner|dessert|gouter] [--ingredient carotte]

import { chargerCatalogue } from '../src/charger.ts';

const args = process.argv.slice(2);
const i = args.indexOf('--ingredient');
const ingredient = i >= 0 ? args[i + 1] : undefined;
const type = args.find((a) => ['dejeuner', 'dessert', 'gouter'].includes(a));
const catalogue = chargerCatalogue();

for (const r of catalogue.recettes) {
  if (type && r.type !== type && !r.aussi?.includes(type as never)) continue;
  if (ingredient && !r.ingredients.some((l) => l.id === ingredient)) continue;
  const principaux = r.ingredients.filter((l) => !l.secondaire && !catalogue.ingredients.get(l.id)?.placard).map((l) => l.id);
  const ages = Object.keys(r.ages).join(',');
  console.log(`${r.type.padEnd(8)} ${r.id.padEnd(40)} ${r.nom}  [${principaux.join(', ')}]  (${ages})`);
}
