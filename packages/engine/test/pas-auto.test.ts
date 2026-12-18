// La cuisine pas à pas pour toutes les recettes : les gestes rédigés par le moteur (fiches-auto.ts), et le retour
// sur un geste déjà fait.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chargerCatalogue } from '../src/charger.ts';
import {
  aFaire, bloquants, cuissonsDuGeste, genererSession, nomDuPlat, prevoir, rejouer, signeDeCuisson,
  type Equipement, type Evenement, type PlanPas, type TypeRepas,
} from '../src/index.ts';

const catalogue = chargerCatalogue();
const CUISINES: Record<string, Equipement[]> = {
  complete: ['plaques', 'four', 'micro-ondes', 'cuiseur-vapeur', 'airfryer', 'autocuiseur', 'mixeur-plongeant'],
  plaques: ['plaques', 'mixeur-plongeant'],
  'micro-ondes et airfryer': ['micro-ondes', 'airfryer', 'mixeur-plongeant'],
};
const ENFANTS = [{ prenom: 'Nina', ageMois: 60 }, { prenom: 'Lou', ageMois: 10 }];
/** Un trou dans un texte : valeur manquante, accolade non remplie. */
const TROU = /undefined|NaN|\{|\}|\[object|\bnull\b/;

function seul(id: string, equipement: Equipement[]) {
  const r = catalogue.recettes.find((x) => x.id === id)!;
  const type: TypeRepas = r.type;
  return genererSession({ enfants: ENFANTS, equipement, repas: { [type]: 2 }, dureeMaxMin: 240, mois: 12, menu: [{ type, id, enfants: [0, 1] }] }, catalogue);
}

describe('pas à pas : toutes les recettes', () => {
  it('chaque recette se cuisine pas à pas, du premier geste aux boîtes, dans chaque cuisine où elle se fait', () => {
    let essais = 0;
    for (const r of catalogue.recettes) {
      for (const [cuisine, equipement] of Object.entries(CUISINES)) {
        const s = seul(r.id, equipement);
        if (!s.recettes.some((x) => x.recette.id === r.id)) continue;
        essais++;
        const ou = `${r.id}, cuisine ${cuisine}`;
        assert.ok(s.pas, `${ou} : pas de pas à pas`);
        for (const g of s.pas.gestes) {
          assert.ok(g.titre && g.court && g.bouton, `${ou}, ${g.cle} : titre, nom court ou bouton vide`);
          if (!['remplir', 'mixer', 'fin'].includes(g.genre)) assert.ok(g.quoi && g.bon, `${ou}, ${g.cle} : quoi ou signe vide`);
          for (const t of [g.titre, g.court, g.quoi, g.bon, g.pourquoi, ...g.reglages]) assert.doesNotMatch(t, TROU, `${ou}, ${g.cle} : « ${t} »`);
        }
        const { etapes } = prevoir(s.pas);
        const faits = new Set(etapes.map((e) => e.cle));
        assert.deepEqual(s.pas.gestes.filter((g) => !faits.has(g.cle)).map((g) => g.cle), [], `${ou} : gestes jamais faits`);
        assert.equal(etapes.at(-1)?.cle, 'fin', ou);
      }
    }
    assert.ok(essais > 700, `${essais} sessions`);
  });

  it('chaque cuisson qui sonne a son geste, et le feu se coupe d\'une main', () => {
    for (const r of catalogue.recettes) {
      const s = seul(r.id, CUISINES.complete!);
      const plan = s.pas!;
      for (const c of plan.gestes.flatMap((g) => g.lance)) {
        if (c.muette || c.sur === 'vapeur' || !plan.auto.includes(c.recetteId)) continue;
        const suite = plan.gestes.find((g) => g.genre === 'suite' && g.quand.includes(c.id));
        assert.ok(suite, `${r.id} : personne ne s'occupe de ${c.id}`);
        if (c.sur === 'feu') assert.ok(suite.reflexe && c.reflexe, `${r.id} : couper le feu doit se faire d'une main`);
      }
    }
  });

  it('la viande se coupe après les légumes et ne se coupe pas avec eux', () => {
    const s = seul('mafe-doux-dinde-carottes', CUISINES.complete!);
    const plan = s.pas!;
    const couper = plan.gestes.find((g) => g.cle === 'mafe-doux-dinde-carottes/couper')!;
    assert.doesNotMatch(couper.quoi, /dinde/i);
    assert.ok(plan.gestes.some((g) => g.genre === 'viande' && g.cle === 'viande/dinde'));
    const lancer = plan.gestes.find((g) => g.cle === 'mafe-doux-dinde-carottes/lancer')!;
    assert.ok(lancer.apres.includes('viande/dinde'));
  });

  it('dit le signe de cuisson tiré des étapes, et les noms courts tiennent sur une pastille', () => {
    assert.equal(signeDeCuisson(['Cuire jusqu\'à ce que les carottes s\'écrasent très facilement entre deux doigts.']), 'Les carottes s\'écrasent très facilement entre deux doigts.');
    assert.equal(signeDeCuisson(['Cuire jusqu\'à ce qu\'elles soient très fondantes, puis les égoutter.']), 'Elles sont très fondantes.');
    assert.equal(signeDeCuisson(['Mixer finement.']), null);
    assert.equal(nomDuPlat('Mafé doux de dinde aux carottes, riz'), 'Mafé doux de dinde');
    assert.equal(nomDuPlat('Riz au lait'), 'Riz au lait');
    for (const r of catalogue.recettes) assert.ok(nomDuPlat(r.nom).length <= 34, `${r.id} : « ${nomDuPlat(r.nom)} »`);
  });
});

describe('pas à pas : revenir sur un geste', () => {
  /** Joue la session en faisant chaque geste dans les temps, jusqu'à `n` gestes faits. */
  function jouer(plan: PlanPas, n: number): Evenement[] {
    const ev: Evenement[] = [];
    let t = 0;
    for (let k = 0; k < 400 && ev.filter((x) => x.type === 'fait').length < n; k++) {
      const e = rejouer(plan, ev);
      const suite = aFaire(plan, e, t);
      if (suite.type === 'fini') break;
      if (suite.type === 'attendre') { t = suite.jusque; continue; }
      t = Math.max(t, suite.depuis) + suite.geste.min;
      ev.push({ type: 'fait', cle: suite.geste.cle, a: t, depuis: t - suite.geste.min });
    }
    return ev;
  }
  const plan = seul('mafe-doux-dinde-carottes', CUISINES.complete!).pas!;

  it('défaire un geste le remet en premier, puis on reprend le geste en cours', () => {
    const ev = jouer(plan, 3);
    const faits = ev.flatMap((x) => (x.type === 'fait' ? [x.cle] : []));
    const t = ev.at(-1)!.a;
    const encours = aFaire(plan, rejouer(plan, ev), t);
    assert.equal(encours.type, 'geste');
    const cle = faits.at(-1)!;
    assert.deepEqual(bloquants(plan, rejouer(plan, ev), cle), []);
    const apres = [...ev, { type: 'defait' as const, cle, a: t + 0.5 }];
    const e = rejouer(plan, apres);
    assert.ok(!e.faits.has(cle));
    const maintenant = aFaire(plan, e, t + 0.5);
    assert.ok(maintenant.type === 'geste' && maintenant.geste.cle === cle, 'le geste défait revient en premier');
    const refait = rejouer(plan, [...apres, { type: 'fait', cle, a: t + 2, depuis: t + 0.5 }]);
    const ensuite = aFaire(plan, refait, t + 2);
    assert.ok(encours.type === 'geste' && ensuite.type === 'geste' && ensuite.geste.cle === encours.geste.cle, 'puis le geste en cours');
  });

  it('défaire un lancement arrête sa cuisson ; on ne défait pas un geste dont un autre dépend', () => {
    let ev = jouer(plan, 40);
    const lancer = 'mafe-doux-dinde-carottes/lancer';
    const i = ev.findIndex((x) => x.type === 'fait' && x.cle === lancer);
    assert.ok(i >= 0);
    // Juste après le lancement, la cuisson tourne : la défaire l'arrête.
    ev = ev.slice(0, i + 1);
    const t = ev.at(-1)!.a + 1;
    const e = rejouer(plan, ev);
    assert.equal(cuissonsDuGeste(plan, e, lancer).length, 1);
    const sans = rejouer(plan, [...ev, { type: 'defait', cle: lancer, a: t }]);
    assert.equal(cuissonsDuGeste(plan, sans, lancer).length, 0);
    assert.ok(!sans.cuissons.has('mafe-doux-dinde-carottes/cuisson'));
    // La viande coupée précède le lancement : on ne peut pas la défaire tant que le plat est lancé.
    assert.ok(bloquants(plan, e, 'viande/dinde').some((g) => g.cle === lancer));
  });

  it('défaire ne fait pas oublier une pause en cours ni un feu coupé', () => {
    const ev = jouer(plan, 4);
    const t = ev.at(-1)!.a;
    const arret: Evenement[] = [...ev, { type: 'arret', a: t + 1 }];
    const cle = ev.filter((x) => x.type === 'fait').at(-1)!.type === 'fait' ? (ev.filter((x) => x.type === 'fait').at(-1) as { cle: string }).cle : '';
    const e = rejouer(plan, [...arret, { type: 'defait', cle, a: t + 2 }]);
    assert.equal(e.arret, t + 1);
    assert.ok(!e.faits.has(cle));
  });
});
