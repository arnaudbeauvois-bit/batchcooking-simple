// Rassemble dans public/ ce que la vidéo emprunte au site : la police, l'illustration, les assiettes du menu et
// les dessins du pas à pas (calculés par le code du site, comme dans l'appli), plus le « ding » du micro-ondes.
// Prérequis : `npm run build -w @batchcooking/site` à la racine (les assiettes sortent de packages/site/dist).
// Usage : npm run preparer

import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ici = dirname(dirname(fileURLToPath(import.meta.url)));
const depot = dirname(ici);
const site = join(depot, 'packages', 'site');
const public_ = join(ici, 'public');
mkdirSync(join(public_, 'assiettes'), { recursive: true });
mkdirSync(join(public_, 'dessins'), { recursive: true });

copyFileSync(join(depot, 'node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2'), join(public_, 'archivo.woff2'));
copyFileSync(join(site, 'public/illustrations/batch-cooking.svg'), join(public_, 'batch-cooking.svg'));

// Les huit plats de la session « bébé de 8 mois et enfant de 3 ans » (décembre), dans l'ordre du menu.
export const PLATS = [
  'boulettes-lentilles-corail-tomate', 'mafe-doux-dinde-carottes', 'daube-champignons-lentilles-vertes-polenta', 'blanquette-legere-veau',
  'compote-pomme-carotte', 'crumble-pomme-cannelle', 'smoothie-kiwi-pomme-yaourt', 'puree-kiwi-banane',
];
for (const id of PLATS) {
  const source = join(site, 'dist/assiettes', `${id}.svg`);
  if (!existsSync(source)) throw new Error(`${source} manque : construire le site d'abord (npm run build -w @batchcooking/site).`);
  copyFileSync(source, join(public_, 'assiettes', `${id}.svg`));
}

// Les dessins du pas à pas, par le module du site (chargé par Vite, comme l'appli).
const { createServer } = await import(pathToFileURL(join(depot, 'node_modules/vite/dist/node/index.js')).href);
const vite = await createServer({ root: site, appType: 'custom', logLevel: 'warn', server: { middlewareMode: true, hmr: false } });
try {
  const { dessinDuGeste } = await vite.ssrLoadModule('/src/pas/dessins.ts');
  const dessins = {
    carottes: ['eplucher/carotte', { nombre: 8 }],
    raper: ['boulettes-lentilles-corail-tomate/raper', {}],
    lentilles: ['boulettes-lentilles-corail-tomate/lentilles', {}],
    cubes: ['curry-coco-poulet-patate-douce/cubes', {}],
  };
  for (const [nom, [cle, details]] of Object.entries(dessins)) {
    const svg = dessinDuGeste(cle, undefined, details);
    if (!svg) throw new Error(`Pas de dessin pour ${cle}`);
    writeFileSync(join(public_, 'dessins', `${nom}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="12 2 384 304">${svg}</svg>\n`);
  }
} finally {
  await vite.close();
}

// Le « ding » : deux sinus qui s'éteignent, fabriqué ici (aucun son emprunté).
const taux = 44100;
const duree = 1.6;
const n = Math.round(taux * duree);
const donnees = Buffer.alloc(44 + n * 2);
donnees.write('RIFF', 0); donnees.writeUInt32LE(36 + n * 2, 4); donnees.write('WAVE', 8);
donnees.write('fmt ', 12); donnees.writeUInt32LE(16, 16); donnees.writeUInt16LE(1, 20); donnees.writeUInt16LE(1, 22);
donnees.writeUInt32LE(taux, 24); donnees.writeUInt32LE(taux * 2, 28); donnees.writeUInt16LE(2, 32); donnees.writeUInt16LE(16, 34);
donnees.write('data', 36); donnees.writeUInt32LE(n * 2, 40);
for (let i = 0; i < n; i++) {
  const t = i / taux;
  const attaque = Math.min(1, t / 0.004);
  const v = attaque * (0.55 * Math.sin(2 * Math.PI * 1318.5 * t) * Math.exp(-t * 3.2) + 0.25 * Math.sin(2 * Math.PI * 2637 * t) * Math.exp(-t * 5.5)
    + 0.12 * Math.sin(2 * Math.PI * 3955.5 * t) * Math.exp(-t * 9));
  donnees.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 30000), 44 + i * 2);
}
writeFileSync(join(public_, 'ding.wav'), donnees);

console.log('public/ prêt : police, illustration, 8 assiettes, 4 dessins, ding.wav');
