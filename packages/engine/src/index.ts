// API publique du moteur, sans dépendance à Node : utilisable dans le navigateur et dans le serveur MCP.
export * from './types.ts';
export * from './regles.ts';
export { validerCatalogue } from './validation.ts';
export { catalogueDepuisDonnees, donneesDuCatalogue, type DonneesCatalogue } from './catalogue.ts';
export {
  genreDe, profilsDesEnfants, raisonInadaptee, servitPour, horsSaison, type ProfilEnfant, type Contexte,
} from './eligibilite.ts';
export { candidats } from './selection.ts';
export { genererSession, menuDeLaSession } from './session.ts';
export { platsAEcarter } from './changer.ts';
export { etapesParPhase, phrases, type EtapesParPhase } from './etapes.ts';
export { quantiteIngredient } from './deroule.ts';
export {
  validerFiches, type ASortir, type Cuisson, type FicheGestes, type Geste, type GesteFiche, type PartARemplir, type PlanPas,
} from './gestes.ts';
export {
  acteDe, aFaire, alertes, bloquants, choisir, cuissonsDuGeste, DELAI_FROID_MIN, etatInitial, limiteFroid, PAUSE_MIN, prevoir, rejouer, simuler,
  viandeDehors,
  type Alerte, type CuissonEnCours, type EtatPas, type Etape, type Evenement, type Suite,
} from './pas.ts';
export { menuEssai } from './essai.ts';
export { ficheAuto, nomDuPlat, signeDeCuisson } from './fiches-auto.ts';
