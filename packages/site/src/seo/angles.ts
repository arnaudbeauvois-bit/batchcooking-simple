// Les sessions toutes prêtes : une page publique par recherche courante des parents.
// Le moteur calcule chaque session ; ici on ne décrit que la famille, la cuisine et le texte d'accroche.
// Une session sans `mois` suit le mois de la construction du site, refaite chaque mois.

import type { Equipement, Regime, TypeRepas } from '@batchcooking/engine';

export interface Categorie { id: string; titre: string }

export const CATEGORIES: Categorie[] = [
  { id: 'fratries', titre: 'Fratries' },
  { id: 'ages', titre: 'Par âge' },
  { id: 'cuisine', titre: 'Selon la cuisine' },
  { id: 'organisation', titre: 'Selon le temps et l’organisation' },
  { id: 'regimes', titre: 'Sans viande' },
  { id: 'saisons', titre: 'Selon la saison' },
  { id: 'pratique', titre: 'Gratuit et pratique' },
];

export interface Angle {
  /** Dernière partie de l'adresse : /sessions/<slug>/. */
  slug: string;
  categorie: Categorie['id'];
  /** Titre de la page, repris dans l'onglet et dans Google. */
  titre: string;
  /** Libellé court, dans les listes de liens. */
  lien: string;
  /** Pour qui : « un bébé de 8 mois et un enfant de 3 ans ». Sert à la description. */
  pourQui: string;
  /** Une ou deux phrases propres à cette recherche. */
  intro: string;
  ages: number[];
  repas?: Partial<Record<TypeRepas, number>>;
  equipement?: Equipement[];
  dureeMin?: number;
  cuisiniers?: number;
  regimes?: Regime[];
  /** Mois imposé (sessions de saison). */
  mois?: number;
  /** Appareil que la session doit vraiment utiliser, sinon la page ment. */
  exige?: string;
}

const SANS_FOUR: Equipement[] = ['plaques', 'micro-ondes', 'mixeur-plongeant'];

export const ANGLES: Angle[] = [
  // ---------- Fratries ----------
  {
    slug: 'bebe-8-mois-et-enfant-3-ans', categorie: 'fratries', ages: [8, 36],
    titre: 'Batch cooking pour un bébé de 8 mois et un enfant de 3 ans', lien: 'Un bébé de 8 mois et un enfant de 3 ans',
    pourQui: 'un bébé de 8 mois et un enfant de 3 ans',
    intro: 'Le bébé découvre les textures, le grand mange presque comme vous : une seule session suffit. Les mêmes plats sont écrasés pour l’un, servis en morceaux pour l’autre.',
  },
  {
    slug: 'bebe-6-mois-et-enfant-2-ans', categorie: 'fratries', ages: [6, 24],
    titre: 'Batch cooking pour un bébé de 6 mois et un enfant de 2 ans', lien: 'Un bébé de 6 mois et un enfant de 2 ans',
    pourQui: 'un bébé de 6 mois et un enfant de 2 ans',
    intro: 'Le bébé commence la diversification pendant que l’aîné a déjà ses habitudes. Une seule session : mixé pour l’un, en morceaux pour l’autre, à partir des mêmes légumes.',
  },
  {
    slug: 'enfants-2-et-5-ans', categorie: 'fratries', ages: [24, 60],
    titre: 'Batch cooking pour deux enfants de 2 et 5 ans', lien: 'Deux enfants de 2 et 5 ans',
    pourQui: 'deux enfants de 2 et 5 ans',
    intro: 'Deux enfants qui mangent comme les grands, mais pas les mêmes quantités. Les plats sont communs, les portions calculées pour chacun.',
  },
  {
    slug: 'jumeaux-10-mois', categorie: 'fratries', ages: [10, 10],
    titre: 'Batch cooking pour des jumeaux de 10 mois', lien: 'Jumeaux de 10 mois',
    pourQui: 'des jumeaux de 10 mois',
    intro: 'Deux bébés du même âge : les mêmes plats, la même texture, deux fois plus de boîtes. Le déroulé tient compte des quantités.',
  },
  {
    slug: 'trois-enfants', categorie: 'fratries', ages: [9, 36, 60], dureeMin: 180,
    titre: 'Batch cooking pour trois enfants : 9 mois, 3 ans et 5 ans', lien: 'Trois enfants : 9 mois, 3 et 5 ans',
    pourQui: 'trois enfants de 9 mois, 3 ans et 5 ans',
    intro: 'Un bébé et deux grands : une seule session pour les trois. Les plats sont communs, seules la texture et la portion changent.',
  },

  // ---------- Par âge ----------
  {
    slug: 'premieres-purees-4-6-mois', categorie: 'ages', ages: [5],
    titre: 'Batch cooking des premières purées, de 4 à 6 mois', lien: 'Premières purées, 4 à 6 mois',
    pourQui: 'un bébé de 5 mois',
    intro: 'Des purées de légumes et des compotes mixées lisses, préparées d’un coup pour la semaine. De petites quantités, faciles à congeler en portions.',
  },
  {
    slug: 'bebe-6-mois', categorie: 'ages', ages: [6],
    titre: 'Batch cooking pour un bébé de 6 mois', lien: 'Un bébé de 6 mois',
    pourQui: 'un bébé de 6 mois',
    intro: 'Le début de la diversification : des purées un peu plus épaisses, et les premières protéines en petite quantité, dosées pour son âge.',
  },
  {
    slug: 'bebe-8-mois', categorie: 'ages', ages: [8],
    titre: 'Batch cooking pour un bébé de 8 mois', lien: 'Un bébé de 8 mois',
    pourQui: 'un bébé de 8 mois',
    intro: 'À 8 mois, on écrase plutôt qu’on ne mixe : la texture évolue, les portions aussi. Une session le week-end couvre ses repas de la semaine.',
  },
  {
    slug: 'bebe-10-mois', categorie: 'ages', ages: [10],
    titre: 'Batch cooking pour un bébé de 10 mois', lien: 'Un bébé de 10 mois',
    pourQui: 'un bébé de 10 mois',
    intro: 'À 10 mois, les plats sont écrasés à la fourchette et les portions augmentent. Le menu varie les légumes et les protéines sur la semaine.',
  },
  {
    slug: 'bebe-1-an', categorie: 'ages', ages: [12],
    titre: 'Batch cooking pour un bébé d’1 an', lien: 'Un bébé d’1 an',
    pourQui: 'un bébé d’1 an',
    intro: 'À 1 an, place aux petits morceaux fondants. Les plats se rapprochent de ceux des grands, toujours sans sel ajouté.',
  },
  {
    slug: 'enfant-18-mois', categorie: 'ages', ages: [18],
    titre: 'Batch cooking pour un enfant de 18 mois', lien: 'Un enfant de 18 mois',
    pourQui: 'un enfant de 18 mois',
    intro: 'À 18 mois, il mange des petits morceaux fondants et goûte à presque tout. Une session couvre ses déjeuners et ses desserts de la semaine.',
  },
  {
    slug: 'enfant-2-ans', categorie: 'ages', ages: [24],
    titre: 'Batch cooking pour un enfant de 2 ans', lien: 'Un enfant de 2 ans',
    pourQui: 'un enfant de 2 ans',
    intro: 'À 2 ans, l’enfant mange presque comme vous, en morceaux, en petites portions et sans sel ajouté.',
  },
  {
    slug: 'enfant-3-ans', categorie: 'ages', ages: [36],
    titre: 'Batch cooking pour un enfant de 3 ans', lien: 'Un enfant de 3 ans',
    pourQui: 'un enfant de 3 ans',
    intro: 'À 3 ans, les plats sont en morceaux et les portions grandissent. Ce menu prépare ses déjeuners et ses desserts pour la semaine.',
  },
  {
    slug: 'enfant-4-ans', categorie: 'ages', ages: [48],
    titre: 'Batch cooking pour un enfant de 4 ans', lien: 'Un enfant de 4 à 6 ans',
    pourQui: 'un enfant de 4 ans',
    intro: 'Entre 4 et 6 ans, l’enfant mange en morceaux, comme vous. Le batch cooking garde des repas variés sans cuisiner tous les jours.',
  },

  // ---------- Selon la cuisine ----------
  {
    slug: 'sans-four', categorie: 'cuisine', ages: [18], equipement: SANS_FOUR,
    titre: 'Batch cooking pour bébé sans four', lien: 'Sans four',
    pourQui: 'un enfant de 18 mois, sans four',
    intro: 'Pas de four ? Le menu se compose avec les plaques et le micro-ondes, et tous les plats s’y préparent.',
  },
  {
    slug: 'airfryer', categorie: 'cuisine', ages: [18], equipement: ['plaques', 'airfryer', 'micro-ondes', 'mixeur-plongeant'], exige: 'airfryer',
    titre: 'Batch cooking pour bébé avec un airfryer', lien: 'Avec un airfryer',
    pourQui: 'un enfant de 18 mois, avec un airfryer',
    intro: 'Pas de four, mais un airfryer : le menu s’en sert, avec les plaques et le micro-ondes, et le déroulé les fait tourner en même temps.',
  },
  {
    slug: 'robot-bebe', categorie: 'cuisine', ages: [8], equipement: ['robot-bebe', 'micro-ondes'], exige: 'robot-bebe',
    titre: 'Batch cooking avec un robot bébé', lien: 'Avec un robot bébé',
    pourQui: 'un bébé de 8 mois, avec un robot bébé',
    intro: 'Un robot bébé cuit à la vapeur et mixe dans le même bol. Ce menu est pensé pour lui et pour le micro-ondes, sans plaques ni four.',
  },

  // ---------- Selon le temps et l'organisation ----------
  {
    slug: 'a-deux', categorie: 'organisation', ages: [8, 36], cuisiniers: 2, dureeMin: 120,
    titre: 'Batch cooking à deux, pour un bébé et un enfant de 3 ans', lien: 'À deux en cuisine',
    pourQui: 'deux enfants de 8 mois et 3 ans, à deux en cuisine',
    intro: 'Deux personnes en cuisine : le déroulé partage les gestes entre vous et fait tourner les appareils en même temps.',
  },
  {
    slug: 'semaine-complete', categorie: 'organisation', ages: [18], repas: { dejeuner: 7, dessert: 7 }, dureeMin: 210,
    titre: 'Batch cooking bébé : toute la semaine en une session', lien: 'Toute la semaine, 7 jours',
    pourQui: 'un enfant de 18 mois, sept jours sur sept',
    intro: 'Sept déjeuners et sept desserts préparés en une fois. Les premiers jours au frigo, la suite au congélateur.',
  },
  {
    slug: 'dejeuners-et-gouters', categorie: 'organisation', ages: [24], repas: { dejeuner: 4, dessert: 0, gouter: 4 },
    titre: 'Batch cooking enfant : déjeuners et goûters', lien: 'Déjeuners et goûters',
    pourQui: 'un enfant de 2 ans, déjeuners et goûters',
    intro: 'Pour les enfants qui goûtent à la maison : quatre déjeuners et quatre goûters, prêts pour la semaine.',
  },

  // ---------- Régimes ----------
  {
    slug: 'vegetarien', categorie: 'regimes', ages: [18], regimes: ['vegetarien'],
    titre: 'Batch cooking végétarien pour bébé', lien: 'Végétarien',
    pourQui: 'un enfant de 18 mois, sans viande ni poisson',
    intro: 'Sans viande ni poisson : les protéines viennent des œufs, des légumineuses et des laitages.',
  },

  // ---------- Saisons ----------
  {
    slug: 'printemps', categorie: 'saisons', ages: [12], mois: 4,
    titre: 'Batch cooking bébé au printemps', lien: 'Au printemps',
    pourQui: 'un bébé d’1 an, au printemps',
    intro: 'Les légumes et les fruits du printemps, préparés en une fois pour la semaine.',
  },
  {
    slug: 'ete', categorie: 'saisons', ages: [12], mois: 7,
    titre: 'Batch cooking bébé en été', lien: 'En été',
    pourQui: 'un bébé d’1 an, en été',
    intro: 'Les légumes et les fruits de l’été, préparés en une fois pour la semaine.',
  },
  {
    slug: 'automne', categorie: 'saisons', ages: [12], mois: 10,
    titre: 'Batch cooking bébé en automne', lien: 'En automne',
    pourQui: 'un bébé d’1 an, en automne',
    intro: 'Les légumes et les fruits de l’automne, préparés en une fois pour la semaine.',
  },
  {
    slug: 'hiver', categorie: 'saisons', ages: [12], mois: 1,
    titre: 'Batch cooking bébé en hiver', lien: 'En hiver',
    pourQui: 'un bébé d’1 an, en hiver',
    intro: 'Les légumes et les fruits de l’hiver, préparés en une fois pour la semaine.',
  },

  // ---------- Gratuit et pratique ----------
  {
    slug: 'gratuit-sans-compte', categorie: 'pratique', ages: [12],
    titre: 'Batch cooking bébé gratuit et sans compte', lien: 'Gratuit et sans compte',
    pourQui: 'un bébé d’1 an, gratuitement et sans compte',
    intro: 'Pas d’abonnement ni d’inscription : le menu, la liste de courses et le déroulé minuté sont gratuits, sans créer de compte. Vos choix restent sur votre appareil.',
  },
  {
    slug: 'sans-application', categorie: 'pratique', ages: [10, 48],
    titre: 'Batch cooking bébé sans application à installer', lien: 'Sans appli à installer',
    pourQui: 'un bébé de 10 mois et un enfant de 4 ans, sans rien installer',
    intro: 'Rien à télécharger : tout se passe dans le navigateur du téléphone ou de l’ordinateur. Pour le retrouver d’un geste, ajoutez-le à l’écran d’accueil.',
  },
  {
    slug: 'sans-publicite', categorie: 'pratique', ages: [24],
    titre: 'Batch cooking enfant sans publicité', lien: 'Sans publicité',
    pourQui: 'un enfant de 2 ans, sans publicité',
    intro: 'Pas de publicité ni de produit mis en avant : les menus ne servent aucune marque. Des plats faits maison, calculés pour l’âge de l’enfant.',
  },
  {
    slug: 'a-imprimer', categorie: 'pratique', ages: [18],
    titre: 'Batch cooking bébé à imprimer', lien: 'À imprimer',
    pourQui: 'un enfant de 18 mois, sur papier',
    intro: 'Le menu, les recettes, la liste de courses à cocher, le déroulé et les étiquettes des boîtes s’impriment, ou s’enregistrent en PDF pour la cuisine.',
  },
  {
    slug: 'planning-minute', categorie: 'pratique', ages: [6, 30],
    titre: 'Planning de batch cooking bébé, minute par minute', lien: 'Le planning minute par minute',
    pourQui: 'un bébé de 6 mois et un enfant de 2 ans ½',
    intro: 'Le déroulé dit quoi lancer et quand : quel appareil démarrer, quoi éplucher pendant que ça cuit. Il se suit sur le téléphone ou sur papier.',
  },
];
