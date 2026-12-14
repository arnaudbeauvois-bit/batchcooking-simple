# Batchcooking Simple

Un générateur gratuit et sans compte de sessions de batchcooking pour les enfants, de la diversification jusqu'à l'âge de 3 ans et plus.

**Le site : https://arnaudbeauvois-bit.github.io/batchcooking-simple/**

Chaque envoi sur la branche `main` relance les tests et la validation du catalogue, puis publie le site s'ils passent.

## Structure

| Dossier | Contenu |
|---|---|
| `catalogue/ingredients.yaml` | Le référentiel des ingrédients : saisons, allergènes, âge minimum, substituts, rayon |
| `catalogue/recettes/*.yaml` | Les 419 recettes : variantes de cuisson, déclinaisons par âge, conservation. Pour en écrire une, voir [CONTRIBUER.md](catalogue/CONTRIBUER.md) |
| `packages/site` | Le site (Vite + Preact) : une page unique, sans compte, qui appelle le moteur dans le navigateur. Le catalogue YAML y est compilé en JSON |
| `packages/engine` | Le moteur en TypeScript, sans dépendance au navigateur ni à Node (sauf `charger.ts`). Il est partagé par le futur site et le futur serveur MCP |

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
npm run relire      # cherche les aliments cités mais non déclarés (allergies) et les doublons
npm run couverture  # simule 3 000 familles et signale les manques du catalogue
npm run mutualisation # mesure le partage d'ingrédients entre les recettes d'une session
```

## Comment fonctionne le moteur

1. **L'éligibilité** (`eligibilite.ts`). Pour chaque enfant, le moteur vérifie la tranche d'âge, la saison, les appareils, les ustensiles, le mixage (textures lisses), les exclusions et l'équilibre des déjeuners. Un ingrédient **secondaire** exclu ou hors saison est remplacé par un substitut, ou simplement retiré.
2. **La sélection** (`selection.ts`). C'est un algorithme glouton qui favorise :
   - les recettes partagées entre enfants ;
   - les ingrédients déjà achetés pour d'autres recettes ;
   - la variété des protéines et des légumes.

   Il pénalise les aliments « à réessayer ». Le résultat est reproductible grâce à une `graine`.
3. **Le planning** (`planning.ts`). Une seule personne cuisine, et chaque appareil a une capacité (le four a 2 niveaux, les plaques 4 feux, etc.). Les cuissons longues sont lancées en premier, et la poêle mobilise la personne pendant toute la cuisson. Si la session dépasse la durée demandée, le moteur réduit le nombre de recettes différentes.
4. **La mise en place groupée** (`session.ts`). Un ingrédient frais utilisé dans plusieurs recettes est épluché et coupé une seule fois, juste avant la première recette qui en a besoin. Le temps gagné est déduit du planning.
5. **Les quantités** (`session.ts`). Les portions sont calculées selon l'âge. La viande, le poisson et l'œuf suivent un barème à part. Pour les moins de 2 ans, de la matière grasse est ajoutée au service. La liste de courses est calculée en poids brut, et le rangement est réparti entre le frigo et le congélateur selon le jour où chaque repas sera mangé.

## Illustrations

Chaque plat est dessiné en SVG dans le navigateur par `packages/site/src/illustration.ts`, à partir de son nom (forme du plat) et de ses ingrédients (couleurs et morceaux). Un nouvel ingrédient visible dans l'assiette s'ajoute à `ASPECTS`. Pour tout voir d'un coup : `npm run dev`, puis http://localhost:5173/galerie.html (page non publiée).

## Règles alimentaires

Elles sont dans `packages/engine/src/regles.ts` et s'appuient sur le guide [« Pas à pas, votre enfant mange comme un grand »](https://www.mangerbouger.fr/content/show/1500/file/Brochure-SPF-Mangerbougerfr.pdf) de Santé publique France. Les valeurs marquées ESTIMATION ne viennent pas d'une source officielle.

⚠️ Ni les règles ni les recettes n'ont été relues par un professionnel de santé.
