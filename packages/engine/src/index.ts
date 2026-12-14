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
export { etapesParPhase, phrases, type EtapesParPhase } from './etapes.ts';
export { quantiteIngredient } from './deroule.ts';
