import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { genererSession } from '@batchcooking/engine';
import { aliments, catalogue, chercherRecettes, composerSession, demandeDe, lienAppli, recette, sessionsToutesPretes } from '../src/outils.ts';

const decembre = new Date(2026, 11, 16);
const decoder = (lien: string) => {
  const code = new URLSearchParams(lien.split('#')[1]).get('c')!;
  const binaire = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(binaire, (c) => c.charCodeAt(0))));
};

describe('serveur MCP', () => {
  it('compose une session pour deux enfants, avec menu, courses, déroulé et lien', () => {
    const t = composerSession({ enfants: [{ age_mois: 8 }, { age_mois: 36 }] }, decembre);
    for (const titre of ['## Menu', '## Courses', '## Déroulé, temps forts', '## Ouvrir dans Mon Petit Batch']) assert.ok(t.includes(titre), titre);
    assert.match(t, /8 mois : \d+ × \d+ g/);
    assert.match(t, /https:\/\/monpetitbatch\.fr\/#e=menu&c=/);
    assert.doesNotMatch(t, /undefined|NaN/);
  });

  it('le lien rouvre exactement la même session dans l’appli, sans prénom', () => {
    const { demande } = demandeDe({ enfants: [{ age_mois: 10, allergies: ['arachides'], sans: ['épinards'] }], desserts: 3 }, decembre);
    const session = genererSession(demande, catalogue);
    const config = decoder(lienAppli(demande, session));
    assert.deepEqual(config.menu.map((p: string) => p.split('|')[1]).sort(), session.recettes.map((r) => r.recette.id).sort());
    assert.equal(config.enfants[0].prenom, '');
    assert.deepEqual(config.enfants[0].allergenes, ['arachides']);
    assert.ok(config.enfants[0].refus.some((r: { cle: string }) => r.cle === 'i:epinards'));
    assert.equal(config.repas.dessert, 3);
  });

  it('reconnaît les aliments refusés écrits en clair', () => {
    assert.ok(aliments(['Épinards']).ids.includes('epinards'));
    assert.deepEqual(aliments(['xyzzy']).inconnus, ['xyzzy']);
    const t = composerSession({ enfants: [{ age_mois: 24, sans: ['épinards'] }] }, decembre);
    const menu = t.split('## Courses')[0]!;
    assert.doesNotMatch(menu, /épinard/i);
  });

  it('cherche des recettes et détaille une recette pour un âge', () => {
    const liste = chercherRecettes({ age_mois: 8, type: 'dessert', mois: 12 }, decembre);
    const id = /`([a-z0-9-]+)`/.exec(liste)?.[1];
    assert.ok(id, liste);
    const fiche = recette(id!, 8);
    assert.match(fiche, /## Ingrédients/);
    assert.match(fiche, /À 8 mois : une portion de \d+ g/);
    assert.match(recette('n-existe-pas'), /Recette inconnue/);
  });

  it('liste les sessions toutes prêtes avec leurs adresses', () => {
    assert.match(sessionsToutesPretes(), /https:\/\/monpetitbatch\.fr\/sessions\/bebe-8-mois-et-enfant-3-ans\//);
  });
});
