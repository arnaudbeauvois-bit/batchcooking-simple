# Mon Petit Batch

_Le batch cooking des bébés et des enfants._

Un générateur gratuit et sans compte de sessions de batchcooking pour les enfants, de la diversification jusqu'à l'âge de 3 ans et plus.

**Le site : https://arnaudbeauvois-bit.github.io/batchcooking-simple/**

Chaque envoi sur la branche `main` relance les tests et la validation du catalogue, puis publie le site s'ils passent.

## Structure

| Dossier | Contenu |
|---|---|
| `catalogue/ingredients.yaml` | Le référentiel des ingrédients : saisons, allergènes, âge minimum, substituts, rayon |
| `catalogue/recettes/*.yaml` | Les 419 recettes : variantes de cuisson, déclinaisons par âge, conservation. Pour en écrire une, voir [CONTRIBUER.md](catalogue/CONTRIBUER.md) |
| `catalogue/gestes/*.yaml` | Les recettes décrites geste par geste à la main, pour la cuisine pas à pas (quatre pour l'instant). Les autres ont des gestes rédigés par le moteur |
| `packages/site` | Le site (Vite + Preact), sans compte, qui appelle le moteur dans le navigateur. Le catalogue YAML y est compilé en JSON |
| `packages/engine` | Le moteur en TypeScript, sans dépendance au navigateur ni à Node (sauf `charger.ts`). Il est partagé par le site et le serveur MCP |
| `packages/mcp` | Le serveur MCP (Cloudflare Workers) : les assistants (Claude, ChatGPT…) y composent une session avec le même moteur et le même catalogue |

## Commandes

Il faut Node 24 ou plus récent : le TypeScript est exécuté directement, sans étape de compilation.

```powershell
npm install
npm run dev         # lance le site sur http://localhost:5173
npm run build       # compile le site dans packages/site/dist (hébergeable tel quel)
npm test            # tests du moteur
npm run typecheck   # vérification des types
npm run valider     # valide le catalogue et liste les points de sécurité à relire
npm run demo        # génère une session d'exemple (2 enfants, 3 h, décembre)
npm run pas         # déroule la session pas à pas d'essai, geste par geste
npm run relire      # cherche les aliments cités mais non déclarés (allergies) et les doublons
npm run couverture  # simule 3 000 familles et signale les manques du catalogue
npm run mutualisation # mesure le partage d'ingrédients entre les recettes d'une session
```

## Comment fonctionne le moteur

1. **L'éligibilité** (`eligibilite.ts`). Pour chaque enfant, le moteur vérifie la tranche d'âge, la saison, les appareils, les ustensiles, le mixage (textures lisses), les exclusions et l'équilibre des déjeuners. Un ingrédient **secondaire** exclu ou hors saison est remplacé par un substitut, ou simplement retiré.
2. **La sélection** (`selection.ts`). C'est un algorithme glouton qui favorise :
   - les recettes partagées entre enfants ;
   - les ingrédients déjà achetés pour d'autres recettes ;
   - la variété des protéines et des légumes ;
   - pour les desserts et les goûters, la variété des formes (fruits seuls, avec un laitage, avec une céréale) et des fruits, de saison de préférence.

   Il écarte deux desserts presque identiques (même forme, mêmes fruits et légumes) et pénalise les aliments « à réessayer ». Le résultat est reproductible grâce à une `graine`. « Tout changer » ne se contente pas de la graine suivante : il met de côté les plats affichés (`changer.ts`), tous si le catalogue le permet, sans perdre de plat.
3. **Le planning** (`planning.ts`). Une seule personne cuisine, et chaque appareil a une capacité (le four a 2 niveaux, les plaques 4 feux, etc.). Les cuissons longues sont lancées en premier, et la poêle mobilise la personne pendant toute la cuisson. Si la session dépasse la durée demandée, le moteur réduit le nombre de recettes différentes.
4. **La mise en place groupée** (`session.ts`). Un ingrédient frais utilisé dans plusieurs recettes est épluché et coupé une seule fois, juste avant la première recette qui en a besoin. Le temps gagné est déduit du planning.
5. **Les quantités** (`session.ts`). Les portions sont calculées selon l'âge. La viande, le poisson et l'œuf suivent un barème à part. Pour les moins de 2 ans, de la matière grasse est ajoutée au service. La liste de courses est calculée en poids brut, et le rangement est réparti entre le frigo et le congélateur selon le jour où chaque repas sera mangé.

## La cuisine pas à pas

Quand une seule personne cuisine, toute session se joue un geste à la fois, avec des minuteurs. À deux, le site garde le déroulé minuté (il reste aussi à portée depuis l'écran de départ).

- `gestes.ts` transforme les fiches en gestes, avec les quantités de la famille. Ce qui sert à plusieurs plats (éplucher, couper la viande, laver, étiqueter) n'apparaît qu'une fois.
- `fiches-auto.ts` rédige la fiche d'un plat qui n'en a pas d'écrite à la main : ses ingrédients et leur mise en place, la cuisson choisie par le planning et sa consigne, les étapes avant et après cuisson, le signe de cuisson (« jusqu'à ce que… »). Une fiche écrite reste prioritaire. Quand tous les plats ont la leur, c'est le pas à pas qui fait foi pour la durée ; sinon, le planning.
- `pas.ts` choisit le geste suivant. La même règle, `choisir`, prévoit la session et la conduit en vrai : le plan n'est pas un horaire, c'est une file d'attente recalculée à chaque geste fini.
- `mesures.ts` compte comme en cuisine : « 13 carottes », « ½ verre de riz (105 g) ».

Sept règles, vérifiées par `test/pas.test.ts` sur toutes les combinaisons des plats écrits à la main, de familles et de cuisines, et sur 160 sessions tirées dans tout le catalogue. `test/pas-auto.test.ts` fait cuisiner chaque recette dans plusieurs cuisines, et vérifie le retour en arrière :

1. Ce qui cuit seul part d'abord. Le four s'allume juste à temps.
2. Un aliment, une seule fois.
3. On coupe là où ça cuira, sans bol intermédiaire.
4. La viande crue en dernier, puis on lave.
5. Jamais deux urgences à la fois : pas de mains dans la pâte quand une cuisson pressée va finir.
6. Les temps morts sont pour la personne : on étiquette, puis on souffle.
7. On remplit du plus grand au plus petit, le mixeur en dernier (ou au réveil).

On peut revenir sur un geste déjà fait : la flèche du bas (ou glisser vers la droite) le montre, la barre d'avancement ouvre la liste de tous les gestes. « Je ne l'ai pas fait » le défait (événement `defait`) : il revient en premier, et la cuisson qu'il avait lancée s'arrête. Un geste dont dépend un geste déjà fait ne se défait pas seul (`bloquants`).

Côté site : `ecrans/PasAPas.tsx` (les écrans), `pas/suivi.ts` (la session en cours, gardée sur l'appareil), `pas/veille.ts` (écran allumé, sonnerie), `pas/dessins.ts` (les gestes dessinés ; un dessin par récipient pour les gestes rédigés). L'ancien menu d'essai à quatre plats reste à `#e=cuisine/essai`.

⚠️ Les durées des gestes sont des estimations. L'écran de fin permet de copier les temps réels pour les corriger dans les fiches (`min`).

## Le site, écran par écran

Le principe : un écran, une décision. Pas de barre d'onglets, mais un bouton « sommaire » toujours en bas à gauche.

| Fichier de `packages/site/src` | Rôle |
|---|---|
| `App.tsx` | Choisit l'écran, calcule la session et garde les réglages |
| `navigation.tsx` | Les écrans et l'historique : le bouton retour change d'écran sans perdre les réglages |
| `ecrans/Phrase.tsx`, `Reglages.tsx` | La phrase de départ et un écran par partie soulignée |
| `ecrans/Plats.tsx` | Un plat par écran, la recette, le menu complet |
| `ecrans/Courses.tsx` | Le magasin, un rayon par écran, le placard, et la liste à emporter (copiée, envoyée, imprimée ou en CSV) |
| `ecrans/Cuisine.tsx`, `PasAPas.tsx` | Le déroulé minuté, ou la cuisine pas à pas |
| `ecrans/Semaine.tsx` | La semaine et les étiquettes |
| `Impression.tsx` | La version papier, préparée seulement au moment d'imprimer |
| `vue.ts` | La mise en mots : jours, énumérations, « jamais d'arachide ni de poivron » |
| `seo/angles.ts`, `seo/pages.ts` | Les sessions toutes prêtes : la liste des angles et leurs pages statiques |

Chaque plat a sa couleur (`.teinte-1` à `.teinte-8` dans `styles.css`), toujours accompagnée de son nom ou de son numéro. La police Archivo est servie par le site lui-même : aucune requête vers Google.

Les réglages vivent dans le fragment de l'adresse (`#c=…`) et sur l'appareil. Ils ne sont jamais envoyés à l'hébergeur. La mesure d'audience (GoatCounter, sans cookie, hébergée en Europe) ne reçoit que l'adresse canonique de la page, jamais le fragment : la balise est dans `index.html` et dans `MESURE` de `src/seo/pages.ts`.

## Sessions toutes prêtes (pages publiques)

L'appli tient dans une seule page dont l'adresse change après le `#` : Google n'en voit que l'accueil. Les sessions toutes prêtes sont donc de vraies pages HTML, une par recherche courante des parents (« batch cooking bébé 8 mois », « jumeaux », « sans four »…), lisibles sans JavaScript.

| Adresse | Contenu |
|---|---|
| `/sessions/` | Toutes les sessions, par catégorie : fratries, âges, cuisine, organisation, régime, saison |
| `/sessions/<angle>/` | Une session calculée par le moteur : menu, portions par âge, courses, temps forts du déroulé, questions |
| `/sitemap.xml`, `/robots.txt`, `/404.html` | Le plan du site pour les moteurs, et la page d'erreur |

- **Ajouter un angle** : une entrée dans `packages/site/src/seo/angles.ts` (âges, cuisine, temps, régime ou mois). Le texte d'accroche ne doit promettre que ce que le moteur garantit.
- **Construction** : `npm run build` lance `vite build`, puis `packages/site/scripts/seo.ts`, qui charge le code du site par Vite et écrit les pages dans `dist`. Il s'arrête si une page contient un trou (`undefined`), si deux sessions ont le même menu, ou si une session n'utilise pas l'appareil qu'elle annonce.
- **Des menus différents** : quand une session ressemble trop à une page déjà faite (plus de la moitié des plats en commun), le générateur écarte une partie des plats communs et recompose.
- **« Adapter à mes enfants »** ouvre l'appli avec la même famille et le même menu, dans le fragment de l'adresse.
- **Fraîcheur** : les sessions sans saison imposée suivent le mois de construction. Le site est reconstruit le 1er de chaque mois (`.github/workflows/publier.yml`).
- **Adresse du site** : `SITE` dans `src/seo/pages.ts`, et les balises `canonical` et `og:` de `index.html`.
- **Illustration d'en-tête** : `public/illustrations/batch-cooking.svg`, dessinée pour le site en aplats, dans les couleurs de la marque (vue de dessus : assiette, bols de purée, bac de glaçons de purées).

## Appli installable, hors ligne

- `public/manifest.webmanifest` : mode « appli » (sans barre du navigateur), icônes, dont une version « masque » pour les formes rondes d'Android (`apercu.html?quoi=icone&taille=512&masque=1`).
- `dist/sw.js` est écrit à la construction par `scripts/hors-ligne.ts`. L'appli (page, scripts, styles, police, icônes) est gardée dès la première visite ; les pages passent par le réseau, puis par la mémoire si la connexion manque. Rien d'un autre site n'est gardé (mesure d'audience comprise). La version suit le contenu : chaque mise en ligne remplace l'ancienne mémoire.
- « Installer » dans le sommaire : l'invite du navigateur (Android, Chrome et Edge sur ordinateur), ou la consigne pour iPhone et iPad (Partager, puis « Sur l'écran d'accueil »). La ligne disparaît une fois l'appli installée.

## Pour les moteurs et les assistants

- La page d'accueil contient, avant que l'appli ne s'affiche, un texte qui décrit le site : la plupart des robots n'exécutent pas JavaScript. Elle déclare aussi une `WebApplication` gratuite (schema.org), sans note : on n'en invente pas.
- `/llms.txt` (format llmstxt.org) est généré avec les sessions toutes prêtes : une présentation factuelle, sans instruction cachée. Il ajoute le serveur MCP dès que `MCP_URL` (dans `src/seo/pages.ts`) est renseignée.
- `robots.txt` laisse passer tous les robots, assistants compris.

## Le serveur MCP

Quatre outils, en lecture seule, sans compte : `composer_session` (menu, portions par âge, courses, temps forts, lien pour ouvrir la session sur le site), `chercher_recettes`, `recette` et `sessions_toutes_pretes`. La logique est dans `packages/mcp/src/outils.ts`, testée par `npm test` ; `src/index.ts` l'expose en MCP (Streamable HTTP, `createMcpHandler` de Cloudflare, sans état).

```sh
npm run dev -w @batchcooking/mcp          # http://127.0.0.1:8787/mcp
npx wrangler login                        # une fois, avec le compte Cloudflare
npm run deploy -w @batchcooking/mcp       # https://mon-petit-batch-mcp.<compte>.workers.dev/mcp
```

En ligne : `https://mon-petit-batch-mcp.programmetvsimple.workers.dev/mcp` (à ajouter comme connecteur dans Claude). Le catalogue est compilé dans `src/donnees.json` (non versionné) à chaque lancement : redéployer après un changement de recettes.

Inscrit au registre officiel des serveurs MCP sous `io.github.arnaudbeauvois-bit/mon-petit-batch` (description : `packages/mcp/server.json`). Pour une nouvelle version : augmenter `version` dans `server.json`, puis, avec l'outil officiel `mcp-publisher` (version Windows sur la page des versions de github.com/modelcontextprotocol/registry, pas le paquet npm du même nom) : `mcp-publisher validate`, `mcp-publisher login github`, `mcp-publisher publish`. Le lien vers le site reprend le format des liens partagés de `src/etat.ts` ; il ne contient aucun prénom.

## Illustrations

Chaque plat est dessiné en SVG dans le navigateur par `packages/site/src/illustration.ts`, à partir de son nom (forme du plat) et de ses ingrédients (couleurs et morceaux). Un nouvel ingrédient visible dans l'assiette s'ajoute à `ASPECTS`. Pour tout voir d'un coup : `npm run dev`, puis http://localhost:5173/galerie.html (page non publiée).

L'image d'aperçu des liens partagés (`public/apercu.png`) et les icônes d'écran d'accueil sont dessinées par http://localhost:5173/apercu.html (page non publiée, mode d'emploi en tête du fichier). Elles sont à refaire si le nom, le slogan ou l'adresse du site change : l'adresse complète de l'image figure dans `index.html`.

## Bouton « Ajouter à mon Drive »

Aucune enseigne n'ouvre son panier aux sites tiers : le bouton ouvre la recherche du produit chez l'enseigne choisie. Les adresses et les termes de recherche sont dans `packages/site/src/drive.ts`. Ces adresses ne sont garanties par personne : si une enseigne change son site, c'est là qu'il faut corriger. Un nouvel ingrédient au nom trop précis (« Cacao en poudre non sucré ») mérite une entrée dans `TERMES`.

## Règles alimentaires

Elles sont dans `packages/engine/src/regles.ts` et s'appuient sur le guide [« Pas à pas, votre enfant mange comme un grand »](https://www.mangerbouger.fr/content/show/1500/file/Brochure-SPF-Mangerbougerfr.pdf) de Santé publique France. Les valeurs marquées ESTIMATION ne viennent pas d'une source officielle.

⚠️ Ni les règles ni les recettes n'ont été relues par un professionnel de santé.
