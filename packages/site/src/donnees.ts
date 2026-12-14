// Catalogue et libellés affichés.

import donnees from 'virtual:catalogue';
import {
  catalogueDepuisDonnees, type Allergene, type Equipement, type Rayon, type Regime, type Ressource, type Texture,
  type TypeRepas,
} from '@batchcooking/engine';

export const catalogue = catalogueDepuisDonnees(donnees.ingredients, donnees.recettes);

export const OPTIONS_AGE: { mois: number; libelle: string }[] = [
  { mois: 2, libelle: 'Moins de 4 mois' },
  ...[4, 5, 6, 7, 8, 9, 10, 11].map((m) => ({ mois: m, libelle: `${m} mois` })),
  { mois: 12, libelle: '1 an' },
  { mois: 15, libelle: '1 an et 3 mois' },
  { mois: 18, libelle: '1 an ½' },
  { mois: 21, libelle: '1 an et 9 mois' },
  { mois: 24, libelle: '2 ans' },
  { mois: 30, libelle: '2 ans ½' },
  { mois: 36, libelle: '3 ans' },
  { mois: 42, libelle: '3 ans ½' },
  { mois: 48, libelle: '4 ans' },
  { mois: 60, libelle: '5 ans' },
  { mois: 72, libelle: '6 ans et plus' },
];

export const GROUPES_EQUIPEMENT: { titre: string; items: { id: Equipement; libelle: string; icone: string }[] }[] = [
  {
    titre: 'Pour cuire',
    items: [
      { id: 'plaques', libelle: 'Plaques', icone: '🍳' },
      { id: 'four', libelle: 'Four', icone: '🔥' },
      { id: 'micro-ondes', libelle: 'Micro-ondes', icone: '📻' },
      { id: 'cuiseur-vapeur', libelle: 'Cuiseur vapeur', icone: '♨️' },
      { id: 'airfryer', libelle: 'Airfryer', icone: '🌀' },
      { id: 'autocuiseur', libelle: 'Autocuiseur, Cookeo', icone: '🥘' },
      { id: 'robot-cuiseur', libelle: 'Robot cuiseur (Thermomix…)', icone: '🤖' },
      { id: 'robot-bebe', libelle: 'Robot bébé (Babycook…)', icone: '🍼' },
    ],
  },
  {
    titre: 'Pour mixer',
    items: [
      { id: 'mixeur-plongeant', libelle: 'Mixeur plongeant', icone: '🥄' },
      { id: 'blender', libelle: 'Blender', icone: '🥤' },
      { id: 'moulin-legumes', libelle: 'Moulin à légumes', icone: '⚙️' },
      { id: 'presse-puree', libelle: 'Presse-purée', icone: '🥔' },
    ],
  },
  {
    titre: 'Moules',
    items: [
      { id: 'moules-muffins', libelle: 'Moules à muffins', icone: '🧁' },
      { id: 'moule-cake', libelle: 'Moule à cake', icone: '🍞' },
      { id: 'ramequins', libelle: 'Ramequins', icone: '🍮' },
    ],
  },
];

export const LIBELLE_RESSOURCE: Record<Ressource, string> = {
  vous: 'Vous',
  plaques: 'Plaques',
  four: 'Four',
  'micro-ondes': 'Micro-ondes',
  'cuiseur-vapeur': 'Cuiseur vapeur',
  airfryer: 'Airfryer',
  autocuiseur: 'Autocuiseur',
  'robot-cuiseur': 'Robot cuiseur',
  'robot-bebe': 'Robot bébé',
};

export const LIBELLE_TEXTURE: Record<Texture, string> = {
  lisse: 'lisse',
  'mixe-epais': 'mixé épais',
  ecrase: 'écrasé',
  'morceaux-fondants': 'petits morceaux fondants',
  morceaux: 'en morceaux',
};

export const LIBELLE_REPAS: Record<TypeRepas, { un: string; plusieurs: string; court: string }> = {
  dejeuner: { un: 'Déjeuner', plusieurs: 'Déjeuners', court: 'Déj.' },
  dessert: { un: 'Dessert', plusieurs: 'Desserts', court: 'Dessert' },
  gouter: { un: 'Goûter', plusieurs: 'Goûters', court: 'Goûter' },
};

export const LIBELLE_RAYON: Record<Rayon, string> = {
  'fruits-legumes': 'Fruits et légumes',
  'boucherie-poisson': 'Boucherie et poissonnerie',
  cremerie: 'Crèmerie',
  surgeles: 'Surgelés',
  epicerie: 'Épicerie',
};

export const LIBELLE_ALLERGENE: Record<Allergene, string> = {
  gluten: 'Gluten',
  crustaces: 'Crustacés',
  oeufs: 'Œufs',
  poissons: 'Poissons',
  arachides: 'Arachide',
  soja: 'Soja',
  lait: 'Lait',
  'fruits-a-coque': 'Fruits à coque',
  celeri: 'Céleri',
  moutarde: 'Moutarde',
  sesame: 'Sésame',
  sulfites: 'Sulfites',
  lupin: 'Lupin',
  mollusques: 'Mollusques',
};

export const REGIMES: { id: Regime; libelle: string }[] = [
  { id: 'sans-porc', libelle: 'Sans porc' },
  { id: 'vegetarien', libelle: 'Végétarien' },
  { id: 'sans-gluten', libelle: 'Sans gluten' },
  { id: 'sans-lactose', libelle: 'Sans lait de vache' },
];

export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre',
  'octobre', 'novembre', 'décembre'];

/** Groupes d'aliments qu'on peut refuser d'un coup. */
export const GROUPES_ALIMENTS: { cle: string; libelle: string; familles: string[] }[] = [
  { cle: 'poissons', libelle: 'Tous les poissons', familles: ['poisson-blanc', 'poisson-gras'] },
  { cle: 'viande-rouge', libelle: 'Viande rouge (bœuf, agneau)', familles: ['boeuf', 'agneau'] },
  { cle: 'porc', libelle: 'Porc', familles: ['porc'] },
  { cle: 'volaille', libelle: 'Volaille', familles: ['volaille'] },
  { cle: 'legumes-verts', libelle: 'Légumes verts', familles: ['legume-vert', 'legume-feuille'] },
  { cle: 'courges', libelle: 'Courges', familles: ['courge'] },
  { cle: 'choux', libelle: 'Choux', familles: ['chou'] },
  { cle: 'legumineuses', libelle: 'Légumineuses (lentilles, pois chiches…)', familles: ['legumineuse'] },
  { cle: 'champignons', libelle: 'Champignons', familles: ['champignon'] },
  { cle: 'fruits-rouges', libelle: 'Fruits rouges', familles: ['fruit-rouge'] },
  { cle: 'agrumes', libelle: 'Agrumes', familles: ['agrume'] },
  { cle: 'fromages', libelle: 'Fromages', familles: ['fromage'] },
  { cle: 'fruits-secs', libelle: 'Fruits secs', familles: ['fruit-sec'] },
  { cle: 'epices', libelle: 'Épices', familles: ['epice'] },
];

/** Nom court d'un ingrédient, sans précision entre parenthèses. */
export const nomCourt = (nom: string) => nom.replace(/\s*\(.*\)\s*/, '').trim();

export interface AlimentProposable { cle: string; libelle: string; recherche: string }

export const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Aliments et groupes d'aliments proposés dans « n'aime pas ». */
export const ALIMENTS: AlimentProposable[] = [
  ...GROUPES_ALIMENTS.map((g) => ({ cle: `f:${g.cle}`, libelle: g.libelle })),
  ...[...catalogue.ingredients.values()]
    .filter((i) => !['levure-chimique', 'maizena', 'huile-colza', 'vanille'].includes(i.id))
    .map((i) => ({ cle: `i:${i.id}`, libelle: nomCourt(i.nom) })),
]
  .map((a) => ({ ...a, recherche: sansAccents(a.libelle) }))
  .sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr'));

export const libelleAliment = (cle: string) => ALIMENTS.find((a) => a.cle === cle)?.libelle ?? cle;
