# Écrire une recette pour le catalogue

Chaque recette est une entrée YAML dans un fichier de `catalogue/recettes/`. Le moteur sélectionne et combine les recettes automatiquement. Une recette bien décrite, c'est-à-dire déclarée pour beaucoup d'âges, avec plusieurs cuissons possibles et des ingrédients secondaires marqués, sera proposée à beaucoup plus de familles.

Après chaque modification, lancez `npm run valider` à la racine du projet : la commande doit afficher « Catalogue valide. ». Lancez ensuite `npm run relire`, qui cherche les aliments cités mais absents des ingrédients.

## Format

```yaml
- id: carotte-poulet-riz             # kebab-case, unique dans tout le catalogue
  nom: Carotte, poulet et riz        # en français, majuscule initiale
  type: dejeuner                     # dejeuner | dessert | gouter
  aussi: [gouter]                    # facultatif : autres repas couverts (dessert ↔ goûter seulement)
  base: true                         # facultatif : préparation très simple pour les 4-6 mois
  matiereGrasseIncluse: true         # facultatif : plat déjà gras (avocat…), pas d'huile ajoutée au service
  ingredients:                       # identifiants de catalogue/ingredients.yaml UNIQUEMENT
    - { id: carotte, g: 120 }        # grammes (ou ml) par portion de RÉFÉRENCE (enfant de 12-24 mois)
    - { id: riz, g: 25 }             # féculents secs : poids cru
    - { id: poulet, g: 20 }
    - { id: oignon, g: 10, secondaire: true }   # remplaçable ou supprimable
  preparationMin: 12                 # temps ACTIF avant cuisson, pour 4 portions de référence
  finitionMin: 8                     # temps ACTIF après cuisson (mixage, portionnage), pour 4 portions
  cuissons:                          # au moins une variante, idéalement 2 ou 3
    - { methode: vapeur, cuissonMin: 25, consigne: "Carottes et poulet 20 min à la vapeur ; riz à part." }
    - { methode: casserole, cuissonMin: 25, consigne: "…" }
  ages:                              # toutes les tranches pour lesquelles la recette convient
    m6-8: {}                         # {} = texture et portion par défaut de la tranche
    m8-12: {}
    m12-24: {}
    m24-36: { texture: morceaux, note: "Poulet en petits dés." }
  ustensiles: [[moules-muffins, moule-cake]]   # facultatif, voir plus bas
  conservation: { frigoJours: 2, congelMois: 3 }
  etapes:
    - Éplucher les carottes…
```

### Valeurs autorisées
- **Tranches** : `m4-6`, `m6-8`, `m8-12`, `m12-24`, `m24-36`, `m36+`.
- **Textures par défaut** :

  | Tranche | Texture |
  |---|---|
  | m4-6 | lisse |
  | m6-8 | mixe-epais |
  | m8-12 | ecrase |
  | m12-24 | morceaux-fondants |
  | m24-36 et m36+ | morceaux |

  On ne change la texture d'une tranche que si la recette l'impose, par exemple une compote qui reste écrasée même pour les grands, ou des galettes servies en bâtonnets fondants dès 8 mois.
- **Méthodes de cuisson** : `vapeur`, `casserole`, `poele`, `four`, `airfryer`, `micro-ondes`, `autocuiseur`, `sans-cuisson`. La méthode `poele` demande une présence continue en cuisine : à utiliser avec parcimonie.
- **Ustensiles** : `moules-muffins`, `moule-cake`, `ramequins`. Ne les déclarer que pour une **cuisson** qui les exige (muffins, cakes, flans). Il faut toujours proposer des alternatives dans le même groupe, par exemple `[[moules-muffins, moule-cake, ramequins]]`.
  - Les contenants de conservation (pots, boîtes, bacs à glaçons), le plat à gratin et la plaque du four sont supposés disponibles : ne jamais les déclarer.

## Quantités par portion de référence (12-24 mois)
Le moteur adapte les quantités à chaque âge : il applique un facteur de portion, et un barème spécifique pour la viande, le poisson et l'œuf.

| Repas | Quantités de référence |
|---|---|
| **Déjeuner** (180 à 230 g au total) | Légumes 100 à 130 g. Féculent : riz, pâtes, semoule ou quinoa secs 20 à 30 g, ou pomme de terre / patate douce 50 à 80 g. Viande, poisson ou œuf **20 g**. Légumineuses sèches 25 à 35 g, ou en bocal 35 à 50 g |
| **Dessert** | 100 à 130 g |
| **Goûter** | 60 à 130 g |

Au total, la viande, le poisson et l'œuf d'une portion ne doivent pas dépasser 26 g, y compris l'œuf utilisé pour lier une préparation. La validation le vérifie.

## Écrire des étapes utiles
Le déroulé de la session découpe les étapes **phrase par phrase** et les range en trois temps : avant, pendant et après la cuisson.
- **Une phrase = un geste**, dans l'ordre chronologique, avec un verbe d'action et la taille de coupe : « Couper les carottes en dés de 1 cm. »
- Ne pas mélanger préparation et cuisson dans une même phrase : écrire « Éplucher la courge et la couper en cubes. », puis « Cuire jusqu'à ce qu'elle soit fondante. »
- **Nommer l'ingrédient** plutôt que d'utiliser un pronom : « Couper le saumon en dés », et non « Le couper en dés ».
- Ne pas répéter les quantités : le site les affiche déjà.
- Terminer par l'adaptation : qui a la part mixée, écrasée ou en morceaux.
- **Tout ce qui est cité doit figurer dans `ingredients`** (beurre, lait, farine…). C'est vital pour les allergies.
- Mettre entre guillemets une étape qui contient « : », sinon YAML la lit comme un objet.

## Équilibre
- Un **déjeuner** à partir de 6 mois doit contenir un légume **et** une protéine : viande, poisson, œuf, légumineuse ou tofu. Ajouter un féculent dès que possible.
- Les **bases** pour 4-6 mois sont des purées d'un ou deux légumes, sans protéine, ou des purées de fruits.
- Jamais de sel, de sucre ni de miel ajoutés. La douceur vient des fruits, y compris des fruits secs mixés.

## Sécurité alimentaire (non négociable)
- La viande, le poisson et l'œuf sont toujours **cuits à cœur**, avec l'œuf bien pris. Pour chaque recette de poisson, indiquer de vérifier les arêtes.
- **Pas de soja (tofu…) ni de cacao avant 3 ans.** Avant 1 an, pas d'œuf au dessert ni au goûter : le déjeuner couvre déjà le repère de 10 g par jour.
- **Pas d'aliment petit, dur et rond avant 5 ans**, et avant 3 ans :
  - pas de fruits à coque entiers ni en morceaux : seulement en poudre ou en purée ;
  - pas de crudités dures en morceaux : râper finement, ou cuire avant 3 ans ;
  - les aliments ronds (tomates cerises…) sont coupés en quatre dans la longueur.
- Pas de fromage au lait cru, pas de poisson prédateur (thon, espadon…), pas de boisson végétale avant 1 an. Le référentiel d'ingrédients applique déjà ces règles d'âge : n'utiliser que ses ingrédients.
- Les épices sont douces et en très petite quantité.
- Les « morceaux fondants » des 12-24 mois s'écrasent entre deux doigts.

## Pour que la recette soit souvent proposée
1. **Déclarer toutes les tranches adaptées.** Un déjeuner mixable convient en général de `m6-8` à `m36+`. Un plat en morceaux (galettes, boulettes) convient de `m8-12` (avec la texture `ecrase` ou une note) jusqu'à `m36+`.
2. **Proposer 2 ou 3 variantes de cuisson**, parmi lesquelles une variante plaques (`casserole`/`poele`) ou `micro-ondes`. Il y a des familles sans four ni cuiseur vapeur.
3. **Marquer en `secondaire`** les aromates, épices, herbes, fromages de finition, ainsi que le second légume quand le plat tient sans lui. Le moteur peut alors les remplacer s'ils sont bannis ou hors saison. Une allergie, elle, écarte toujours la recette entière.
4. **Varier les saisons.** Environ un tiers des recettes doit n'utiliser que des ingrédients disponibles toute l'année : carotte, pomme de terre, patate douce, betterave, champignon, avocat, petits pois et épinards surgelés, pomme, banane, fruits rouges surgelés, légumineuses. Les ingrédients `surgeleHorsSaison` restent disponibles toute l'année.
5. **Utiliser `aussi`** pour les desserts qui font de bons goûters, et inversement : compotes, laitages, fruits.

## Ingrédients pivots : penser « batch »

Le moteur favorise les recettes qui **partagent des ingrédients**. On achète alors moins de produits, et chaque légume n'est épluché qu'une fois pour plusieurs recettes : c'est la « mise en place groupée ». Une nouvelle recette rend le plus de services quand elle réutilise des pivots, surtout **d'un type de repas à l'autre**. Par exemple, la carotte du déjeuner se retrouve dans le cake du goûter, la courge du velouté dans les muffins, la pomme du dessert dans le porridge.

| Famille | Pivots |
|---|---|
| Légumes | carotte, courgette, courges (potiron, butternut, potimarron), brocoli, petits pois, poireau, épinards (dès 6 mois), panais, haricots verts, chou-fleur, tomate ou pulpe de tomate |
| Féculents | pomme de terre, patate douce, riz, petites pâtes ou pâtes, semoule, quinoa, flocons d'avoine |
| Protéines | poulet, dinde, bœuf haché, saumon, cabillaud, lieu noir, œuf, lentilles corail, pois chiches |
| Fruits | pomme, poire, banane, plus les fruits de saison |
| Laitages | yaourt, fromage blanc, lait, emmental ou comté |

Avant d'écrire, regardez ce qui existe avec `npm run lister -w @batchcooking/engine -- gouter --ingredient carotte`. Mesurez ensuite l'effet avec `npm run mutualisation`.

## Conservation
Indiquez ce que le plat supporte. Le moteur applique ensuite les limites officielles selon l'âge : **avant 3 ans, 24 h au réfrigérateur et 2 mois au congélateur au maximum** (guide « Pas à pas », Santé publique France).

- `frigoJours` : 1 pour le poisson et les fruits crus, 2 pour la plupart des plats, 3 pour les compotes et les biscuits.
- `congelMois` : 2 à 3. Mettre `0` pour ce qui supporte mal la congélation (yaourt, fromage blanc, flans).

## Décrire une recette geste par geste

Une fiche dans `catalogue/gestes/` permet de cuisiner la recette pas à pas. Elle porte l'identifiant de la recette. `npm run valider` vérifie qu'aucun ingrédient n'est oublié, et `npm run pas -- <recette>` déroule le résultat.

Mettez-vous à la place de la personne : seule, les mains mouillées, l'écran à un mètre. **Un geste = un écran = un verbe.**

```yaml
compote-pomme-carotte:
  court: Compote                  # dans les minuteurs
  pour: la compote                # « 5 carottes pour la compote »
  plat: Compote pomme-carotte     # titre de l'écran de remplissage
  facultatifs: [cannelle]         # ingrédients secondaires dont les textes peuvent se passer
  remplir: { textures: { ecrase: écrasée } }
  variantes:                      # la première que la cuisine permet (d'après `sur`)
    - ustensiles: [Presse-purée]
      gestes:
        - id: pommes
          genre: couper           # lancer | raper | couper | viande | facon | suite
          apres: [rondelles]      # gestes de la fiche à faire avant
          min: { fixe: 1, parKg: { pomme: 8 } }    # ou un nombre de minutes
          court: Pommes en dés
          titre: "{pomme} en dés"                  # « 6 pommes en dés »
          reglages: [Feu doux, "{min} min"]
          quoi: Épluchées, sans le cœur. Jetez-les dans la casserole au fur et à mesure.
          bon: La compote est lancée.              # à quoi on voit que c'est bon
          pourquoi: Pas de bol entre les deux.
          lance: [{ id: compote, nom: Compote, sur: feu, min: 15, patience: 10, cuit: true }]
```

- **Genres.** `lancer` met à cuire sans rien couper. `suite` répond à une cuisson finie (`quand: <cuisson>`). `viande` ne donne que `ingredient` et `vers` (où on la met) : la découpe est commune à tous les plats. `facon` : mélanger, rouler, les mains prises.
- **L'épluchage** des ingrédients cités dans `epluche` est commun à tous les plats : ne pas le redemander.
- **Les quantités** s'écrivent `{carotte}` et se règlent seules. `{liste a b c}` énumère les ingrédients présents. Un passage sur un ingrédient facultatif se met entre crochets : `[ et {cumin}]`. Si l'ingrédient se compte (pièces, verres, cuillères), ajoutez-lui une `mesure` dans `ingredients.yaml`.
- **`patience`** : minutes pendant lesquelles la cuisson finie peut attendre sans dommage. 1 pour des pâtes, 10 pour une compote à feu doux, 30 au micro-ondes. C'est elle qui évite deux urgences à la fois.
- **`cuit: true`** sur la dernière cuisson du plat : le délai de deux heures avant le froid commence là.
- Un geste de coupe dit toujours **dans quoi** tombent les morceaux : la casserole, le panier, le plat. Jamais un bol intermédiaire.
- Le geste s'arrête à ce qui se voit : « une rondelle s'écrase entre deux doigts », pas « cuire suffisamment ».
