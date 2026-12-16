// Compile le catalogue YAML en JSON pour le serveur MCP (src/donnees.json, non versionné).
// Usage : node scripts/catalogue.ts

import { writeFile } from 'node:fs/promises';
import { donneesDuCatalogue } from '@batchcooking/engine';
import { chargerCatalogue } from '@batchcooking/engine/node';

const catalogue = chargerCatalogue(new URL('../../../catalogue/', import.meta.url));
await writeFile(new URL('../src/donnees.json', import.meta.url), JSON.stringify(donneesDuCatalogue(catalogue)));
console.log(`Catalogue du serveur MCP : ${catalogue.recettes.length} recettes.`);
