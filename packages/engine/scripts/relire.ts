// Relecture automatique du contenu des recettes : ce que la validation de structure ne voit pas.
// - allergène cité dans une étape, une consigne ou une note mais absent des ingrédients ;
// - aliment cité mais absent des ingrédients ;
// - quasi-doublons entre recettes d'un même type.
// Usage : node scripts/relire.ts

import { chargerCatalogue } from '../src/charger.ts';

const catalogue = chargerCatalogue();
const simple = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').toLowerCase();

/** Mots qui désignent un aliment, et ingrédients qui les justifient. */
const ALIMENTS: [RegExp, string[]][] = [
  [/\b(lait|beurre|beurrer|beurrees?|creme fraiche|yaourts?|fromages?|emmental|comte|mozzarella|ricotta|bechamel)\b/, ['@lait', 'lait-coco']],
  [/\boeufs?\b|\bomelettes?\b|\bjaunes? d.oeuf/, ['@oeufs']],
  [/\b(farine|fariner|farinees?|chapelure|pain|croutons?)\b/, ['@gluten', 'farine-riz', 'farine-sarrasin', 'farine-pois-chiche', 'maizena']],
  [/\b(pates|semoule|boulgour|coquillettes|macaronis)\b/, ['@gluten']],
  [/\b(cacahuetes?|arachide)\b/, ['@arachides']],
  [/\b(amandes?|noisettes?)\b|\bnoix\b(?! de (coco|muscade))/, ['@fruits-a-coque']],
  [/\b(sesame|tahin)\b/, ['@sesame']],
  [/\bceleri\b/, ['@celeri']],
  [/\b(soja|tofu)\b/, ['@soja']],
  [/\bmoutarde\b/, ['@moutarde']],
  [/\b(poisson|saumon|cabillaud|colin|merlu|truite|maquereau|sardines?|lieu noir)\b/, ['@poissons']],
  [/\b(poulet|dinde|boeuf|veau|porc|agneau|jambon|viande)\b/, ['poulet', 'dinde', 'boeuf-hache', 'veau', 'porc', 'agneau', 'jambon']],
  [/\bcitron\b/, ['citron']], [/\bail\b/, ['ail']], [/\boignons?\b/, ['oignon']], [/\bechalotes?\b/, ['echalote']],
  [/\bpersil\b/, ['persil']], [/\bbasilic\b/, ['basilic']], [/\bmenthe\b/, ['menthe']], [/\bciboulette\b/, ['ciboulette']], [/\baneth\b/, ['aneth']],
  [/\bthym\b/, ['thym', 'herbes-provence']], [/\blaurier\b/, ['laurier']], [/\bcumin\b/, ['cumin']], [/\bcurcuma\b/, ['curcuma']], [/\bpaprika\b/, ['paprika']],
  [/\bcannelle\b/, ['cannelle']], [/\bmuscade\b/, ['muscade']], [/\bhuile d.olive\b/, ['huile-olive']], [/\bmiel\b|\bsucre (?!ajoute)|\bbouillon cube\b/, []],
];

const manques: string[] = [];
for (const r of catalogue.recettes) {
  const ids = new Set(r.ingredients.map((l) => l.id));
  const allergenes = new Set<string>(r.ingredients.flatMap((l) => catalogue.ingredients.get(l.id)!.allergenes ?? []));
  for (const texte of [...r.etapes, ...r.cuissons.map((c) => c.consigne), ...Object.values(r.ages).map((d) => d?.note ?? '')]) {
    const t = simple(texte)
      // « lait infantile », « papier beurré », « sans sucre » et les remarques d'achat ne désignent pas un ajout.
      .replace(/lait infantile|beurre (?=de cacahuete)|papier (cuisson )?beurre|(sans|ni|jamais de|aucun|pas de) (lait|beurre|farine|oeufs?|sucre|miel|viande|fromage)[a-z ]{0,12}|blanc d.oeuf|dattes?/g, ' ');
    for (const [mot, admis] of ALIMENTS) {
      const m = mot.exec(t);
      if (m && !admis.some((a) => (a.startsWith('@') ? allergenes.has(a.slice(1)) : ids.has(a)))) {
        manques.push(`${r.id} : « ${m[0].trim()} » — …${t.slice(Math.max(0, m.index - 40), m.index + 40)}…`);
      }
    }
  }
}
console.log(`Aliments cités mais absents des ingrédients : ${manques.length}`);
for (const m of manques) console.log(`  ? ${m}`);

const cle = (i: number) => new Set(catalogue.recettes[i]!.ingredients.filter((l) => !l.secondaire).map((l) => l.id));
const doublons: string[] = [];
for (let i = 0; i < catalogue.recettes.length; i++) {
  for (let j = i + 1; j < catalogue.recettes.length; j++) {
    const [a, b] = [catalogue.recettes[i]!, catalogue.recettes[j]!];
    if (a.type !== b.type || a.type !== 'dejeuner' || a.base || b.base) continue;
    const [x, y] = [cle(i), cle(j)];
    const communs = [...x].filter((k) => y.has(k)).length;
    const ratio = communs / new Set([...x, ...y]).size;
    if (ratio >= 0.8) doublons.push(`${ratio.toFixed(2)}  ${a.nom}  ~  ${b.nom}`);
  }
}
console.log(`\nPlats aux ingrédients presque identiques : ${doublons.length}`);
for (const d of doublons.sort().reverse()) console.log(`  ${d}`);

// Un aliment non déclaré met en danger un enfant allergique : on bloque la publication.
if (manques.length) process.exit(1);
