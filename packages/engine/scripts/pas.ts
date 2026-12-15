// Déroule une session pas à pas dans le terminal, pour relire l'ordre et les textes des fiches de gestes.
// Usage : npm run pas -- [recette…] [--ordinaire | --feu]   (sans recette : le menu d'essai complet)

import { chargerCatalogue } from '../src/charger.ts';
import { genererSession, menuEssai, prevoir, type Equipement } from '../src/index.ts';

const args = process.argv.slice(2);
const voulues = args.filter((a) => !a.startsWith('--'));
const cuisine: Equipement[] = args.includes('--feu') ? ['plaques', 'four', 'mixeur-plongeant']
  : args.includes('--ordinaire') ? ['plaques', 'four', 'micro-ondes', 'mixeur-plongeant']
    : ['plaques', 'four', 'micro-ondes', 'cuiseur-vapeur', 'mixeur-plongeant'];
const catalogue = chargerCatalogue();
const demande = {
  enfants: [{ prenom: 'Nina', ageMois: 60 }, { prenom: 'Léo', ageMois: 30 }, { prenom: 'Lou', ageMois: 8 }],
  equipement: cuisine, dureeMaxMin: 120, mois: new Date().getMonth() + 1,
};
const menu = menuEssai({ ...demande, repas: {} }, catalogue).filter((p) => !voulues.length || voulues.includes(p.id!));
const a = (type: string) => menu.some((p) => p.type === type);
const { pas } = genererSession({ ...demande, menu, repas: { dejeuner: a('dejeuner') ? 4 : 0, dessert: a('dessert') ? 3 : 0 } }, catalogue);
if (!pas) {
  console.error(`Pas de session pas à pas pour : ${voulues.join(', ') || 'ce menu'}. Recettes décrites : ${[...catalogue.fiches.keys()].join(', ')}`);
  process.exit(1);
}
const { etapes, dureeMin, casseroles } = prevoir(pas);
const gestes = new Map(pas.gestes.map((g) => [g.cle, g]));
for (const e of etapes) {
  const g = gestes.get(e.cle);
  console.log(`${String(e.debut).padStart(4)} → ${String(e.fin).padEnd(4)} temps ${e.acte}  ${g ? g.titre : '— on souffle —'}${g?.reglages.length ? ` (${g.reglages.join(', ')})` : ''}`);
  if (g?.quoi) console.log(`                       ${g.quoi} ${g.bon}`);
  for (const p of g?.parts ?? []) console.log(`                       - ${p.prenom} : ${p.boites} × ${p.g} g, ${p.texte}`);
}
console.log(`\n${dureeMin} min, ${pas.boites} boîtes, ${casseroles} casserole${casseroles > 1 ? 's' : ''}.`);
