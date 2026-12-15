// Modèle de données du catalogue et des sessions de batchcooking.

import type { FicheGestes, PlanPas } from './gestes.ts';

// ---------- Référentiels ----------

export const TRANCHES = ['m4-6', 'm6-8', 'm8-12', 'm12-24', 'm24-36', 'm36+'] as const;
export type Tranche = (typeof TRANCHES)[number];

export const TEXTURES = ['lisse', 'mixe-epais', 'ecrase', 'morceaux-fondants', 'morceaux'] as const;
export type Texture = (typeof TEXTURES)[number];

export const TYPES_REPAS = ['dejeuner', 'dessert', 'gouter'] as const;
export type TypeRepas = (typeof TYPES_REPAS)[number];
/** Une « base » est une préparation simple (purée d'un seul légume, compote nature…) utilisable telle quelle. */
export type TypeRecette = TypeRepas;

export const CATEGORIES = ['legume', 'fruit', 'feculent', 'proteine', 'laitage', 'matiere-grasse', 'autre'] as const;
export type Categorie = (typeof CATEGORIES)[number];

/** Les 14 allergènes à déclaration obligatoire (règlement UE 1169/2011). */
export const ALLERGENES = [
  'gluten', 'crustaces', 'oeufs', 'poissons', 'arachides', 'soja', 'lait',
  'fruits-a-coque', 'celeri', 'moutarde', 'sesame', 'sulfites', 'lupin', 'mollusques',
] as const;
export type Allergene = (typeof ALLERGENES)[number];

export const RAYONS = ['fruits-legumes', 'boucherie-poisson', 'cremerie', 'epicerie', 'surgeles'] as const;
export type Rayon = (typeof RAYONS)[number];

/** Méthodes de cuisson décrites dans les recettes. Voir APPAREILS_PAR_METHODE. */
export const METHODES = ['vapeur', 'casserole', 'poele', 'four', 'airfryer', 'micro-ondes', 'autocuiseur', 'sans-cuisson'] as const;
export type Methode = (typeof METHODES)[number];

export const APPAREILS = [
  'plaques', 'four', 'micro-ondes', 'cuiseur-vapeur', 'airfryer', 'autocuiseur', 'robot-cuiseur', 'robot-bebe',
] as const;
export type Appareil = (typeof APPAREILS)[number];

export const MIXAGE = ['mixeur-plongeant', 'blender', 'moulin-legumes', 'presse-puree'] as const;
export type OutilMixage = (typeof MIXAGE)[number];

export const USTENSILES = [
  'moules-muffins', 'moule-cake', 'plaque-patisserie', 'ramequins', 'bacs-glacons', 'pots-verre', 'sacs-congelation',
] as const;
export type Ustensile = (typeof USTENSILES)[number];

export type Equipement = Appareil | OutilMixage | Ustensile;

export type Regime = 'sans-porc' | 'vegetarien' | 'sans-gluten' | 'sans-lactose';

// ---------- Catalogue ----------

export interface Ingredient {
  id: string;
  nom: string;
  categorie: Categorie;
  /** Famille pour les exclusions groupées (ex. « poisson-gras », « legume-vert »). */
  famille: string;
  rayon: Rayon;
  /** Mois de pleine saison (1-12). Absent = disponible toute l'année. */
  saisons?: number[];
  /** Hors saison, s'achète surgelé (proposé avec une légère pénalité). */
  surgeleHorsSaison?: boolean;
  /** Surgelé, ne se mange jamais cru (fruits rouges : risque hépatite A / norovirus). */
  cuireSiSurgele?: boolean;
  allergenes?: Allergene[];
  /** Âge minimum en mois (ex. miel : 12). Défaut : 4. */
  ageMinMois?: number;
  /** Unité d'achat. « piece » nécessite gParPiece. */
  unite?: 'g' | 'ml' | 'piece';
  gParPiece?: number;
  /** Poids net / poids brut (épluchage). Défaut : 1. */
  rendement?: number;
  /** Ingrédients de remplacement possibles, par ordre de préférence. */
  substituts?: string[];
  /** Préparation avant cuisson (épluchage…). Défaut selon la catégorie ; false = aucune. */
  miseEnPlace?: MiseEnPlace | false;
  /** Produit de placard présent dans la plupart des cuisines : compte peu dans les recoupements. */
  placard?: boolean;
  /** Comment on le compte en cuisine (« 5 carottes », « ½ verre de riz »). Absent : on le pèse. */
  mesure?: Mesure;
  /** Porc, viande : utilisé par les régimes. */
  viande?: boolean;
  porc?: boolean;
}

export interface Mesure {
  /** Poids brut d'une unité, en grammes. */
  g: number;
  un: string;
  des: string;
  /** Plus petite fraction utile. Défaut : 1. */
  pas?: number;
  /** Ce que contient l'unité : « verre » de « riz ». */
  de?: string;
  /** Rappeler les grammes entre parenthèses. */
  poids?: boolean;
}

export interface MiseEnPlace {
  /** Geste, à l'infinitif : « Laver, éplucher et couper ». */
  consigne: string;
  /** Minutes par kilo (poids brut). */
  minParKg: number;
}

export interface LigneIngredient {
  id: string;
  /** Grammes (ou ml) par portion de référence (tranche 12-24 mois, facteur 1). */
  g: number;
  /** Ingrédient secondaire : peut être remplacé par un substitut s'il est exclu. */
  secondaire?: boolean;
}

export interface VarianteCuisson {
  methode: Methode;
  /** Minutes pendant lesquelles l'appareil est occupé. */
  cuissonMin: number;
  /** Unités de capacité occupées (four : 2 niveaux, vapeur : 2 étages…). Défaut 1. */
  capacite?: number;
  consigne: string;
}

export interface DeclinaisonAge {
  /** Texture finale. Défaut : texture par défaut de la tranche. */
  texture?: Texture;
  /** Multiplicateur de portion. Défaut : facteur de la tranche. */
  facteur?: number;
  note?: string;
}

export interface Recette {
  id: string;
  nom: string;
  type: TypeRecette;
  /** Autres types de repas que la recette peut couvrir (ex. une compote en dessert ou en goûter). */
  aussi?: TypeRepas[];
  /** Préparation simple, utile pour les premières découvertes (4-6 mois). */
  base?: boolean;
  /** Déjà riche en matières grasses (avocat…) : pas d'huile ajoutée au service. */
  matiereGrasseIncluse?: boolean;
  ingredients: LigneIngredient[];
  /** Préparation active avant cuisson (épluchage, découpe), pour 4 portions. */
  preparationMin: number;
  /** Finition active après cuisson (mixage, portionnage), pour 4 portions. */
  finitionMin: number;
  cuissons: VarianteCuisson[];
  /** Tranches d'âge pour lesquelles la recette est proposée. */
  ages: Partial<Record<Tranche, DeclinaisonAge>>;
  /** Groupes « l'un ou l'autre » d'ustensiles nécessaires : [[moules-muffins, ramequins]]. */
  ustensiles?: Ustensile[][];
  conservation: { frigoJours: number; congelMois: number };
  etapes: string[];
}

export interface Catalogue {
  ingredients: Map<string, Ingredient>;
  recettes: Recette[];
  /** Recettes décrites geste par geste, pour la cuisine pas à pas. */
  fiches: Map<string, FicheGestes>;
}

// ---------- Demande ----------

export interface Exclusions {
  ingredients?: string[];
  familles?: string[];
  allergenes?: Allergene[];
}

export interface Enfant {
  prenom?: string;
  ageMois: number;
  /** Aliments refusés : jamais proposés (substitution possible s'ils sont secondaires). */
  exclusions?: Exclusions;
  /** Aliments « pas aimés, à réessayer » : évités tant que possible, sans être interdits. */
  evitements?: string[];
}

/** Avec ou sans viande, poisson ou œuf. */
export type Genre = 'animal' | 'vegetal';

/**
 * Place dans un menu déjà composé. `id` nul : place à pourvoir (plat à remplacer), avec un genre
 * souhaité. `enfants` : positions, dans la demande, des enfants servis.
 */
export interface PlaceMenu {
  type: TypeRepas;
  id: string | null;
  enfants: number[];
  genre?: Genre;
}

export interface DemandeSession {
  enfants: Enfant[];
  foyer?: { exclusions?: Exclusions; regimes?: Regime[] };
  equipement: Equipement[];
  /** Nombre de repas à couvrir **par enfant**, par type. */
  repas: Partial<Record<TypeRepas, number>>;
  dureeMaxMin: number;
  /** Mois de la session (1-12). */
  mois: number;
  /** Nombre de recettes différentes par type. Défaut : calculé à partir de `repas`. */
  recettesParType?: Partial<Record<TypeRepas, number>>;
  /** Graine pour varier les propositions de façon reproductible. */
  graine?: number;
  /** Recettes à ne pas proposer (« remplacer cette recette »). */
  recettesExclues?: string[];
  /** Menu déjà composé : seuls les plats à pourvoir sont choisis, les autres ne bougent pas. */
  menu?: PlaceMenu[];
  /** Nombre de personnes en cuisine (1 à 3). Défaut : 1. */
  cuisiniers?: number;
}

// ---------- Résultat ----------

export interface PartEnfant {
  enfant: number;
  prenom?: string;
  tranche: Tranche;
  texture: Texture;
  repas: number;
  /** Poids d'une portion pour cet enfant, en grammes. */
  portionG: number;
  note?: string;
}

export interface RecetteRetenue {
  recette: Recette;
  /** Type de repas couvert dans cette session. */
  type: TypeRepas;
  variante: VarianteCuisson;
  appareil: Appareil | null;
  /** Ingrédients après substitutions et quantités totales (grammes nets). */
  ingredients: { id: string; nom: string; g: number }[];
  /** Ingrédients secondaires remplacés (vers = null : simplement retiré). */
  substitutions: { de: string; vers: string | null }[];
  parts: PartEnfant[];
}

export interface LigneCourse {
  id: string;
  nom: string;
  rayon: Rayon;
  quantite: number;
  unite: 'g' | 'ml' | 'piece';
  /** Produit de placard : à vérifier avant d'acheter. */
  placard: boolean;
  /** Acheté surgelé parce que hors saison. */
  surgele: boolean;
  /** Recettes qui utilisent cet ingrédient. */
  recettes: string[];
}

export type Ressource = Appareil | 'vous';

export interface Tache {
  debutMin: number;
  finMin: number;
  ressource: Ressource;
  recetteId: string;
  type: 'mise-en-place' | 'preparation' | 'cuisson' | 'finition' | 'rangement';
  libelle: string;
  /** Pour une mise en place groupée : l'ingrédient préparé. */
  ingredientId?: string;
  /** Personne qui fait la tâche (ou lance la cuisson), à partir de 0. */
  cuisinier?: number;
  /** Gestes concrets à faire, avec les quantités de la session. */
  details?: string[];
}

/** Ingrédient frais préparé une seule fois pour plusieurs recettes. */
export interface MiseEnPlaceGroupee {
  ingredientId: string;
  nom: string;
  /** Poids brut à préparer, en grammes. */
  quantiteG: number;
  minutes: number;
  /** Minutes gagnées par rapport à une préparation recette par recette. */
  gainMin: number;
  consigne: string;
  recettes: string[];
}

export interface Planning {
  taches: Tache[];
  cuisiniers: number;
  dureeTotaleMin: number;
  tientDansLeTemps: boolean;
}

export interface Rangement {
  recetteId: string;
  nom: string;
  type: TypeRepas;
  /** Jours où ces portions sont mangées (1 = lendemain de la session). */
  jours: number[];
  enfant: number;
  prenom?: string;
  texture: Texture;
  portionG: number;
  frigo: number;
  congelateur: number;
  frigoJours: number;
  congelMois: number;
}

export interface Session {
  recettes: RecetteRetenue[];
  misesEnPlace: MiseEnPlaceGroupee[];
  courses: LigneCourse[];
  planning: Planning;
  rangement: Rangement[];
  avertissements: string[];
  /** La session geste par geste, si tous ses plats sont décrits ainsi. Elle remplace alors le déroulé minuté. */
  pas: PlanPas | null;
  /** Durée annoncée : celle du pas à pas s'il existe, sinon celle du planning. */
  dureeMin: number;
  tientDansLeTemps: boolean;
}
