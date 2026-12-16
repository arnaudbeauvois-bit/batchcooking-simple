// Serveur MCP public de Mon Petit Batch (Cloudflare Workers, sans compte ni authentification, en lecture seule).
// Les assistants (Claude, ChatGPT…) y composent une session de batch cooking avec le même moteur que le site.

import { McpServer } from '@modelcontextprotocol/server';
import { createMcpHandler } from 'agents/mcp/server';
import { z } from 'zod';
import {
  ALLERGIES, chercherRecettes, composerSession, EQUIPEMENTS, PRESENTATION, recette, sessionsToutesPretes, SITE, TYPES,
} from './outils.ts';

const LECTURE = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;
const texte = (t: string) => ({ content: [{ type: 'text' as const, text: t }] });

const enfant = z.object({
  age_mois: z.number().int().min(4).max(72).describe('Âge en mois, de 4 à 72 (6 ans).'),
  allergies: z.array(z.enum(ALLERGIES)).optional().describe('Allergènes à exclure strictement.'),
  sans: z.array(z.string()).optional().describe('Aliments refusés, en clair : « épinards », « poisson », « porc »…'),
});

function creerServeur(): McpServer {
  const serveur = new McpServer(
    { name: 'mon-petit-batch', title: 'Mon Petit Batch', version: '0.1.0', websiteUrl: SITE },
    { instructions: `${PRESENTATION} Utilisez composer_session pour une famille donnée ; le résultat contient un lien vers le site pour l’adapter, imprimer et cuisiner.` },
  );

  serveur.registerTool('composer_session', {
    title: 'Composer une session de batch cooking',
    description: 'Compose une session de batch cooking pour un ou plusieurs enfants de 4 mois à 6 ans : menu équilibré, '
      + 'portions et textures par âge, liste de courses par rayon, temps forts du déroulé minuté, et un lien pour l’ouvrir sur monpetitbatch.fr.',
    inputSchema: z.object({
      enfants: z.array(enfant).min(1).max(6).describe('Les enfants qui mangent. Pas de prénom : seulement l’âge et les exclusions.'),
      dejeuners: z.number().int().min(0).max(14).optional().describe('Nombre de déjeuners par enfant (défaut 4).'),
      desserts: z.number().int().min(0).max(14).optional().describe('Nombre de desserts par enfant (défaut 4).'),
      gouters: z.number().int().min(0).max(14).optional().describe('Nombre de goûters par enfant (défaut 0).'),
      duree_max_min: z.number().int().min(30).max(480).optional().describe('Temps disponible en cuisine, en minutes (défaut 150).'),
      appareils: z.array(z.enum(EQUIPEMENTS)).optional().describe('Appareils disponibles (défaut : plaques, four, micro-ondes, mixeur plongeant).'),
      cuisiniers: z.number().int().min(1).max(2).optional().describe('Personnes en cuisine : 1 ou 2.'),
      mois: z.number().int().min(1).max(12).optional().describe('Mois de la session, pour la saison (défaut : mois en cours).'),
      vegetarien: z.boolean().optional().describe('Sans viande ni poisson.'),
    }),
    annotations: LECTURE,
  }, async (args) => texte(composerSession(args)));

  serveur.registerTool('chercher_recettes', {
    title: 'Chercher des recettes pour un âge',
    description: 'Liste les recettes du catalogue adaptées à un âge, un type de repas et une saison, en excluant des aliments ou des allergènes.',
    inputSchema: z.object({
      age_mois: z.number().int().min(4).max(72).describe('Âge en mois.'),
      type: z.enum(TYPES).optional().describe('dejeuner, dessert ou gouter.'),
      mois: z.number().int().min(1).max(12).optional().describe('Mois, pour la saison (défaut : mois en cours).'),
      texte: z.string().optional().describe('Mot à chercher dans le nom : « lentilles », « compote »…'),
      sans: z.array(z.string()).optional().describe('Aliments à exclure, en clair.'),
      allergies: z.array(z.enum(ALLERGIES)).optional().describe('Allergènes à exclure.'),
      appareils: z.array(z.enum(EQUIPEMENTS)).optional().describe('Appareils disponibles (défaut : tous).'),
    }),
    annotations: LECTURE,
  }, async (args) => texte(chercherRecettes(args)));

  serveur.registerTool('recette', {
    title: 'Détail d’une recette',
    description: 'Ingrédients, cuissons, étapes et conservation d’une recette du catalogue ; avec un âge, la portion et la texture pour cet âge.',
    inputSchema: z.object({
      id: z.string().describe('Identifiant donné par chercher_recettes ou composer_session.'),
      age_mois: z.number().int().min(4).max(72).optional().describe('Âge de l’enfant, pour la portion et la texture.'),
    }),
    annotations: LECTURE,
  }, async ({ id, age_mois }) => texte(recette(id, age_mois)));

  serveur.registerTool('sessions_toutes_pretes', {
    title: 'Sessions toutes prêtes',
    description: 'Liste les sessions toutes prêtes publiées sur monpetitbatch.fr (par âge, fratrie, cuisine, saison), avec leurs liens.',
    inputSchema: z.object({}),
    annotations: LECTURE,
  }, async () => texte(sessionsToutesPretes()));

  return serveur;
}

const ACCUEIL = `Serveur MCP de Mon Petit Batch.\n\n${PRESENTATION}\n\nAjoutez l'adresse de ce serveur, terminée par /mcp, comme connecteur dans votre assistant.\nSite : ${SITE}\n`;

export default {
  fetch(requete, env, ctx) {
    const { pathname } = new URL(requete.url);
    if (pathname === '/' || pathname === '') {
      return new Response(ACCUEIL, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    return createMcpHandler(creerServeur)(requete, env, ctx);
  },
} satisfies ExportedHandler;
