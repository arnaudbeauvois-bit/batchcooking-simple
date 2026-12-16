// Après `vite build` : écrit dans dist les pages « sessions toutes prêtes », leurs assiettes, le plan du site,
// robots.txt et la page d'erreur. Le code du site est chargé par Vite, comme dans l'appli (catalogue compris).
// Usage : node scripts/seo.ts

import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const racine = fileURLToPath(new URL('..', import.meta.url));
const dist = new URL('../dist/', import.meta.url);

const police = (await readdir(new URL('assets/', dist))).find((f) => /^archivo-.*\.woff2$/.test(f));
if (!police) throw new Error('Police introuvable dans dist/assets : lancer vite build avant ce script.');

const maintenant = new Date();
const vite = await createServer({
  root: racine,
  appType: 'custom',
  logLevel: 'warn',
  server: { middlewareMode: true, hmr: false },
});
try {
  const { pagesDuSite } = await vite.ssrLoadModule('/src/seo/pages.ts') as typeof import('../src/seo/pages.ts');
  const fichiers = pagesDuSite({
    police: `assets/${police}`,
    date: maintenant.toISOString().slice(0, 10),
    mois: maintenant.getMonth() + 1,
  });
  for (const f of fichiers) {
    const cible = fileURLToPath(new URL(f.chemin, dist));
    await mkdir(dirname(cible), { recursive: true });
    await writeFile(cible, f.contenu);
  }
  const pages = fichiers.filter((f) => f.chemin.endsWith('.html')).length;
  console.log(`Pages publiques : ${pages} pages, ${fichiers.length - pages} autres fichiers.`);
} finally {
  await vite.close();
}
