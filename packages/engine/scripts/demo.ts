// Génère une session d'exemple et l'affiche de façon lisible.
// Usage : node scripts/demo.ts

import { chargerCatalogue } from '../src/charger.ts';
import { genererSession, type DemandeSession } from '../src/index.ts';

const demande: DemandeSession = {
  enfants: [
    { prenom: 'Léo', ageMois: 30, exclusions: { ingredients: ['epinards'] } },
    { prenom: 'Lou', ageMois: 7 },
  ],
  equipement: ['plaques', 'four', 'micro-ondes', 'cuiseur-vapeur', 'airfryer', 'mixeur-plongeant', 'moules-muffins', 'bacs-glacons'],
  repas: { dejeuner: 4, dessert: 4, gouter: 4 },
  dureeMaxMin: 180,
  mois: 12,
};

const session = genererSession(demande, chargerCatalogue());
const h = (min: number) => `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;

console.log('\n=== RECETTES ===');
for (const r of session.recettes) {
  console.log(`\n• ${r.recette.nom} [${r.type}] — ${r.variante.methode}${r.appareil ? ` (${r.appareil})` : ''}`);
  for (const p of r.parts) console.log(`    ${p.prenom} : ${p.repas} repas, ${p.texture}, ${p.portionG} g/portion${p.note ? ` — ${p.note}` : ''}`);
  for (const s of r.substitutions) console.log(`    ↺ ${s.de} → ${s.vers ?? 'retiré'}`);
}

console.log('\n=== COURSES ===');
let rayon = '';
for (const c of session.courses) {
  if (c.rayon !== rayon) console.log(`\n  [${(rayon = c.rayon)}]`);
  console.log(`  ${c.placard ? '( )' : '[ ]'} ${c.nom} : ${c.quantite} ${c.unite === 'piece' ? 'pièce(s)' : c.unite}`);
}

console.log(`\n=== PLANNING (${h(session.planning.dureeTotaleMin)}, ${session.planning.tientDansLeTemps ? 'tient' : 'NE TIENT PAS'} dans ${h(demande.dureeMaxMin)}) ===`);
for (const t of session.planning.taches) {
  console.log(`  ${h(t.debutMin)} → ${h(t.finMin)}  ${t.ressource.padEnd(15)} ${t.type === 'cuisson' ? `${t.recetteId} : ` : ''}${t.libelle}`);
}

console.log('\n=== RANGEMENT ===');
for (const r of session.rangement) {
  console.log(`  ${r.prenom} — ${r.nom} (${r.texture}, ${r.portionG} g) : ${r.frigo} au frigo, ${r.congelateur} au congélateur`);
}

if (session.avertissements.length) {
  console.log('\n=== AVERTISSEMENTS ===');
  for (const a of session.avertissements) console.log(`  ⚠ ${a}`);
}
