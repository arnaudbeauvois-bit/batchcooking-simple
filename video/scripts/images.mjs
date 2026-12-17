// Images de contrôle : quelques instants de la vidéo, en demi-taille, dans out/images/.
// Usage : node scripts/images.mjs 40 150 300 …   (numéros d'image, à 30 images par seconde)

import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';

const ici = dirname(dirname(fileURLToPath(import.meta.url)));
const sortie = join(ici, 'out', 'images');
mkdirSync(sortie, { recursive: true });
const images = process.argv.slice(2).map(Number).filter((n) => Number.isFinite(n));

const serveUrl = await bundle({ entryPoint: join(ici, 'src', 'index.ts') });
const composition = await selectComposition({ serveUrl, id: 'Promo' });
for (const frame of images) {
  const fichier = join(sortie, `image-${String(frame).padStart(4, '0')}.png`);
  await renderStill({ serveUrl, composition, frame, output: fichier, scale: 0.5 });
  console.log(fichier);
}
