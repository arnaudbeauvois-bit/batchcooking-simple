// Après la construction : écrit dist/sw.js, le service worker qui rend l'appli installable et utilisable sans réseau.
// - L'appli (page, scripts, styles, police, icônes) est mise en mémoire dès l'installation.
// - Les pages : réseau d'abord, mémoire si la connexion manque (en cuisine, au supermarché).
// - Les fichiers à empreinte (assets/) : mémoire d'abord, ils ne changent jamais.
// - Rien d'un autre site n'est mis en mémoire (mesure d'audience comprise).
// Usage : node scripts/hors-ligne.ts

import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);

const assets = (await readdir(new URL('assets/', dist))).map((f) => `assets/${f}`);
const fixes = ['index.html', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png', 'icone-masque-512.png', 'apple-touch-icon.png'];
const aGarder = [...fixes, ...assets];

// Version = empreinte du contenu : une nouvelle mise en ligne remplace l'ancienne mémoire.
const empreinte = createHash('sha256');
for (const f of aGarder) empreinte.update(f).update(await readFile(new URL(f, dist)));
const version = empreinte.digest('hex').slice(0, 12);

const precache = aGarder.map((f) => (f === 'index.html' ? './' : `./${f}`));

const sw = `// Généré par scripts/hors-ligne.ts. Ne pas modifier à la main.
const CACHE = 'mpb-${version}';
const PRECACHE = ${JSON.stringify(precache)};

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((k) => k.startsWith('mpb-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const garder = (requete, reponse) => {
  if (reponse.ok && reponse.type === 'basic') {
    const copie = reponse.clone();
    caches.open(CACHE).then((c) => c.put(requete, copie));
  }
  return reponse;
};

self.addEventListener('fetch', (e) => {
  const requete = e.request;
  if (requete.method !== 'GET') return;
  const url = new URL(requete.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/assets/')) {
    e.respondWith(caches.match(requete).then((r) => r || fetch(requete).then((rep) => garder(requete, rep))));
    return;
  }
  e.respondWith(
    fetch(requete)
      .then((rep) => garder(requete, rep))
      .catch(() => caches.match(requete, { ignoreSearch: true })
        .then((r) => r || (requete.mode === 'navigate' ? caches.match('./') : Response.error()))),
  );
});
`;

await writeFile(new URL('sw.js', dist), sw);
console.log(`Hors ligne : sw.js ${version}, ${precache.length} fichiers gardés.`);
