# La vidéo de présentation

Une vidéo verticale (1080 × 1920, environ 37 s) en motion design, pour Reels, TikTok et Shorts. Elle est faite en
code avec [Remotion](https://www.remotion.dev), gratuit pour un particulier. Ce dossier est hors des workspaces du site :
il a ses propres dépendances et n'entre pas dans la construction de monpetitbatch.fr.

Le storyboard est dans la maquette Claude Design, page « La vidéo ». Les chiffres viennent d'une vraie session du site
(bébé de 8 mois et enfant de 3 ans, décembre). Pas de musique dans le fichier : elle s'ajoute dans Instagram ou TikTok.
Le seul son, le « ding » du micro-ondes, est fabriqué par `scripts/preparer.mjs`.

```sh
npm install
npm run build -w @batchcooking/site --prefix ..   # les assiettes du menu sortent de la construction du site
npm run preparer    # police, illustration, assiettes, dessins du pas à pas, ding → public/
npm run studio      # aperçu dans le navigateur
npm run rendre      # out/mon-petit-batch.mp4
node scripts/images.mjs 70 230 360   # quelques images de contrôle, dans out/images/
```

Les scènes sont dans `src/scenes.tsx`, leur enchaînement dans `src/Promo.tsx`, les briques (mots qui montent, bandes,
formes, compteurs) dans `src/outils.tsx`.
