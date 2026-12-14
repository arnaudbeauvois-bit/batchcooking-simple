// Valide le catalogue : erreurs de structure, puis déclinaisons d'âge « inatteignables »
// (déclarées mais jamais proposables, même avec une cuisine complète et le meilleur mois).
// Usage : node scripts/valider.ts

import { readdirSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { chargerCatalogue, DOSSIER_CATALOGUE } from '../src/charger.ts';
import {
  APPAREILS, APPAREILS_PAR_METHODE, MIXAGE, USTENSILES, profilsDesEnfants, raisonInadaptee,
  type Catalogue, type Contexte, type Equipement, type Recette, type Tranche,
} from '../src/index.ts';

let catalogue: Catalogue;
try {
  catalogue = chargerCatalogue();
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}

const AGE_TYPE: Record<Tranche, number> = { 'm4-6': 5, 'm6-8': 7, 'm8-12': 10, 'm12-24': 18, 'm24-36': 30, 'm36+': 48 };
const tout = new Set<Equipement>([...APPAREILS, ...MIXAGE, ...USTENSILES]);
const problemes: string[] = [];

for (const recette of catalogue.recettes) {
  for (const tranche of Object.keys(recette.ages) as Tranche[]) {
    const [profil] = profilsDesEnfants({
      enfants: [{ ageMois: AGE_TYPE[tranche] }], equipement: [], repas: {}, dureeMaxMin: 0, mois: 1,
    });
    const raisons = new Set<string>();
    let possible = false;
    for (let mois = 1; mois <= 12 && !possible; mois++) {
      const ctx: Contexte = { catalogue, mois, equipement: tout };
      const raison = raisonInadaptee(recette, profil!, ctx);
      if (raison === null) possible = true;
      else raisons.add(raison);
    }
    if (!possible) problemes.push(`${recette.id} [${tranche}] jamais proposable : ${[...raisons].join(', ')}`);
  }
}

// Points de sécurité et de cohérence à relire par un humain (avertissements, non bloquants).
const A_CUIRE = new Set([
  'poulet', 'dinde', 'boeuf-hache', 'veau', 'porc', 'agneau', 'saumon', 'cabillaud', 'colin', 'merlu', 'truite', 'lieu-noir',
  'maquereau', 'oeuf', 'lentilles-corail', 'lentilles-vertes', 'pomme-de-terre', 'patate-douce', 'riz', 'pates',
  'petites-pates', 'semoule', 'quinoa', 'polenta', 'boulgour', 'farine', 'farine-riz', 'maizena', 'potiron',
  'butternut', 'potimarron', 'panais', 'navet', 'celeri-rave', 'topinambour', 'brocoli', 'chou-fleur', 'haricot-vert',
  'petits-pois', 'epinards', 'poireau', 'aubergine', 'champignon', 'blette',
]);
const DURS_CRUS = new Set(['carotte', 'pomme', 'poire', 'concombre', 'poivron', 'fenouil', 'chou-fleur', 'navet']);
const POISSONS = new Set(['saumon', 'cabillaud', 'colin', 'merlu', 'truite', 'maquereau', 'sardine', 'lieu-noir']);
const BORNES: Record<string, [number, number]> = { dejeuner: [140, 270], dessert: [70, 170], gouter: [40, 170] };
const TRANCHES_PETITS: Tranche[] = ['m4-6', 'm6-8', 'm8-12', 'm12-24', 'm24-36'];
const aRelire: string[] = [];

for (const r of catalogue.recettes) {
  const ids = r.ingredients.map((l) => l.id);
  const cru = r.cuissons.every((c) => c.methode === 'sans-cuisson');
  if (cru) {
    const aCuire = ids.filter((id) => A_CUIRE.has(id));
    if (aCuire.length) aRelire.push(`${r.id} : sans cuisson mais contient ${aCuire.join(', ')}`);
    const durs = ids.filter((id) => DURS_CRUS.has(id));
    const petits = TRANCHES_PETITS.filter((t) => r.ages[t] && !['lisse', 'mixe-epais'].includes(r.ages[t]!.texture ?? ''));
    const rape = /r[âa]p/i.test(r.etapes.join(' '));
    if (durs.length && petits.length && !rape) {
      aRelire.push(`${r.id} : ${durs.join(', ')} cru(s) pour ${petits.join(', ')} — risque d'étouffement si non râpé finement`);
    }
  }
  if (ids.some((id) => POISSONS.has(id)) && !/ar[êe]te/i.test([...r.etapes, ...r.cuissons.map((c) => c.consigne)].join(' '))) {
    aRelire.push(`${r.id} : poisson sans consigne de vérification des arêtes`);
  }
  if (ids.includes('miel')) aRelire.push(`${r.id} : contient du miel`);
  const total = r.ingredients.reduce((s, l) => s + l.g, 0);
  const [min, max] = BORNES[r.type]!;
  if (total < min || total > max) aRelire.push(`${r.id} : ${Math.round(total)} g par portion de référence (attendu ${min}-${max} g pour un ${r.type})`);
  if (r.type === 'dejeuner' && r.ages['m6-8'] && r.ages['m6-8'].texture && !['lisse', 'mixe-epais'].includes(r.ages['m6-8'].texture)) {
    aRelire.push(`${r.id} : texture « ${r.ages['m6-8'].texture} » déclarée pour 6-8 mois`);
  }
}

// Statistiques par fichier.
const dossier = new URL('recettes/', DOSSIER_CATALOGUE);
console.log('Recettes par fichier :');
for (const f of readdirSync(dossier).filter((x) => x.endsWith('.yaml')).sort()) {
  const liste = parse(readFileSync(new URL(f, dossier), 'utf8')) as Recette[];
  const parType = new Map<string, number>();
  for (const r of liste) parType.set(r.type, (parType.get(r.type) ?? 0) + 1);
  console.log(`  ${f.padEnd(32)} ${String(liste.length).padStart(3)}  (${[...parType].map(([t, n]) => `${t} ${n}`).join(', ')})`);
}
const simples = catalogue.recettes.filter((r) =>
  r.cuissons.some((c) => c.methode === 'sans-cuisson' || APPAREILS_PAR_METHODE[c.methode].some((a) => a === 'plaques' || a === 'micro-ondes')));
console.log(`\nTotal : ${catalogue.recettes.length} recettes, ${catalogue.ingredients.size} ingrédients`);
console.log(`Faisables avec plaques ou micro-ondes seulement : ${simples.length} (${Math.round((100 * simples.length) / catalogue.recettes.length)} %)`);

if (aRelire.length) {
  console.log(`\n${aRelire.length} point(s) à relire (non bloquants) :`);
  for (const p of aRelire) console.log(`  ? ${p}`);
}

if (problemes.length) {
  console.log(`\n${problemes.length} déclinaison(s) inatteignable(s) :`);
  for (const p of problemes) console.log(`  - ${p}`);
  process.exit(1);
}
console.log('\nCatalogue valide.');
