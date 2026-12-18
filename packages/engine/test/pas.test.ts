// La cuisine pas à pas : les sept règles, vérifiées sur toutes les combinaisons de plats, de familles et de cuisines,
// puis des sessions jouées à des rythmes réels (plus lents, plus rapides, interrompus).

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chargerCatalogue } from '../src/charger.ts';
import {
  aFaire, alertes, catalogueDepuisDonnees, donneesDuCatalogue, genererSession, limiteFroid, menuEssai, PAUSE_MIN, prevoir, rejouer,
  validerFiches, viandeDehors, type Equipement, type Etape, type Evenement, type Geste, type PlanPas, type Session,
} from '../src/index.ts';
import { quantiteEnCuisine, rediger } from '../src/mesures.ts';
import { casserolesOccupees, CASSEROLES_MAX } from '../src/pas.ts';
import { aleatoire } from '../src/selection.ts';

const catalogue = chargerCatalogue();
const NINA = { prenom: 'Nina', ageMois: 60 };
const LEO = { prenom: 'Léo', ageMois: 30 };
const LOU = { prenom: 'Lou', ageMois: 8 };
const COMPLETE: Equipement[] = ['plaques', 'four', 'micro-ondes', 'cuiseur-vapeur', 'mixeur-plongeant'];
const CUISINES: Record<string, Equipement[]> = {
  complete: COMPLETE, ordinaire: ['plaques', 'four', 'micro-ondes', 'mixeur-plongeant'], 'sans micro-ondes': ['plaques', 'four', 'mixeur-plongeant'],
};
const FAMILLES = [
  [NINA, LEO, LOU], [LEO], [LEO, { prenom: 'Lou', ageMois: 7 }], [NINA], [LOU],
  [NINA, LEO, { prenom: 'Max', ageMois: 18 }, { prenom: 'Lou', ageMois: 5 }],
];

function session(enfants = FAMILLES[0]!, equipement = COMPLETE, dejeuner = 4, garder: (id: string) => boolean = () => true): Session {
  const demande = { enfants, equipement, repas: { dejeuner, dessert: 3 }, dureeMaxMin: 120, mois: 12 };
  const menu = menuEssai(demande, catalogue).filter((p) => garder(p.id!));
  const repas = { dejeuner: menu.some((p) => p.type === 'dejeuner') ? dejeuner : 0, dessert: menu.some((p) => p.type === 'dessert') ? 3 : 0 };
  // Chaque enfant ne garde que ses plats : sans cela, le moteur compléterait avec d'autres recettes.
  return genererSession({ ...demande, repas, menu }, catalogue);
}

/** Toutes les sessions couvertes par le pilote : sous-ensembles de plats × familles × cuisines × quantités. */
const CAS: { nom: string; plan: PlanPas; s: Session }[] = [];
{
  const ids = [...catalogue.fiches.keys()];
  for (const [f, famille] of FAMILLES.entries()) {
    for (const [cuisine, equipement] of Object.entries(CUISINES)) {
      for (const dejeuner of [2, 4, 7]) {
        for (let masque = 1; masque < 1 << ids.length; masque++) {
          const gardes = ids.filter((_, i) => masque & (1 << i));
          const s = session(famille, equipement, dejeuner, (id) => gardes.includes(id));
          if (s.pas) CAS.push({ nom: `famille ${f}, cuisine ${cuisine}, ${dejeuner} déjeuners, ${s.recettes.map((r) => r.recette.id.split('-')[0]).join('+')}`, plan: s.pas, s });
        }
      }
    }
  }
}
/** Et des sessions tirées dans tout le catalogue : la plupart de leurs plats ont des gestes rédigés par le moteur. */
const HASARD: typeof CAS = [];
{
  const hasard = aleatoire(2026);
  const tirer = <T>(l: T[]) => l[Math.floor(hasard() * l.length)]!;
  const cuisines: Equipement[][] = [
    COMPLETE, CUISINES.ordinaire!, ['plaques', 'micro-ondes', 'mixeur-plongeant'], ['plaques', 'four', 'airfryer', 'autocuiseur', 'mixeur-plongeant'],
    ['micro-ondes', 'airfryer', 'mixeur-plongeant'], ['plaques', 'cuiseur-vapeur', 'robot-bebe', 'mixeur-plongeant'],
  ];
  for (let k = 0; k < 160; k++) {
    const repas = { dejeuner: 2 + Math.floor(hasard() * 5), dessert: Math.floor(hasard() * 4), gouter: Math.floor(hasard() * 3) };
    const s = genererSession({ enfants: tirer(FAMILLES), equipement: tirer(cuisines), repas, dureeMaxMin: 180, mois: 1 + Math.floor(hasard() * 12), graine: k }, catalogue);
    if (s.pas) HASARD.push({ nom: `tirage ${k}, ${s.recettes.map((r) => r.recette.id).join(' + ')}`, plan: s.pas, s });
  }
  CAS.push(...HASARD);
}
const parCle = (plan: PlanPas) => new Map(plan.gestes.map((g) => [g.cle, g]));
const chaque = (verifier: (plan: PlanPas, etapes: Etape[], g: Map<string, Geste>, s: Session) => void) => {
  for (const { nom, plan, s } of CAS) {
    try { verifier(plan, prevoir(plan).etapes, parCle(plan), s); } catch (e) { (e as Error).message = `${nom} : ${(e as Error).message}`; throw e; }
  }
};

describe('cuisine pas à pas : les sept règles', () => {
  it('couvre de nombreuses sessions, et chaque geste y est fait une fois et une seule', () => {
    assert.ok(CAS.length > 300, `${CAS.length} sessions`);
    assert.ok(HASARD.filter((c) => c.plan.auto.length > 0).length > 150, 'les tirages passent par les gestes rédigés');
    chaque((plan, etapes) => {
      const faits = etapes.filter((e) => e.cle !== 'pause').map((e) => e.cle);
      assert.deepEqual([...faits].sort(), plan.gestes.map((g) => g.cle).sort());
      assert.equal(etapes.at(-1)!.cle, 'fin');
    });
  });

  it('1. ce qui cuit seul part d\'abord, et le four tombe juste', () => {
    chaque((plan, etapes) => {
      const debut = new Map(etapes.map((e) => [e.cle, e.debut]));
      const fin = new Map(etapes.map((e) => [e.cle, e.fin]));
      for (const g of plan.gestes) {
        if (g.genre !== 'lancer') continue;
        if (!g.pour) {
          if (!g.apres.length) assert.ok(debut.get(g.cle)! <= 3 * plan.gestes.filter((x) => x.genre === 'lancer' && !x.apres.length).length, `${g.cle} part à ${debut.get(g.cle)} min`);
          continue;
        }
        const chaud = fin.get(g.cle)! + g.lance[0]!.min;
        const besoin = fin.get(g.pour)!;
        // Un seul four pour deux plats : celui qui doit tomber juste attend que l'autre en sorte.
        const partage = plan.gestes.some((x) => x.plats[0] !== g.plats[0] && x.lance.some((c) => c.sur === 'four'));
        if (!partage) assert.ok(chaud - besoin <= 3, `le four est en retard de ${chaud - besoin} min`);
        // Deux plaques à rouler : le four part un peu plus tôt, pendant qu'on a encore les mains propres.
        const marge = plan.gestes.some((x) => x.cle === `${g.pour}-1`) ? 15 : 10;
        assert.ok(besoin - chaud <= marge, `le four chauffe à vide ${besoin - chaud} min de trop`);
      }
    });
  });

  it('2. un aliment, une seule fois', () => {
    chaque((plan) => {
      for (const genre of ['eplucher', 'viande'] as const) {
        const cles = plan.gestes.filter((g) => g.genre === genre).map((g) => g.cle);
        assert.equal(new Set(cles).size, cles.length);
      }
      assert.ok(plan.gestes.filter((g) => g.genre === 'laver').length <= 1);
    });
  });

  it('3. on coupe là où ça cuira : la fiche dit toujours dans quoi', () => {
    chaque((plan) => {
      for (const g of plan.gestes) if (g.genre === 'couper') assert.match(g.quoi, /\bdans\b/i, g.cle);
    });
  });

  it('4. la viande crue après tous les légumes, puis on lave tout de suite', () => {
    chaque((plan, etapes, gestes) => {
      const ordre = etapes.filter((e) => e.cle !== 'pause').map((e) => gestes.get(e.cle)!.genre);
      const viande = ordre.lastIndexOf('viande');
      if (viande < 0) return;
      assert.ok(!ordre.slice(viande).some((g) => ['eplucher', 'raper', 'couper'].includes(g)), 'on recoupe après la viande');
      assert.equal(ordre[viande + 1], 'laver');
    });
  });

  it('5. jamais deux urgences à la fois : rien ne brûle pendant qu\'on a les mains prises', () => {
    chaque((plan, etapes, gestes) => {
      for (const g of plan.gestes) {
        for (const c of g.lance) {
          if (c.muette) continue;
          const pris = plan.gestes.find((x) => x.genre === 'suite' && x.quand.includes(c.id));
          if (!pris) continue;
          const lance = etapes.find((e) => e.cle === g.cle)!.fin;
          // Une cuisson qui en prolonge une autre (le four qui finit de chauffer) commence quand l'autre finit.
          const avant = plan.gestes.find((x) => x.lance.some((y) => y.id === c.prolonge));
          const finAvant = avant ? etapes.find((e) => e.cle === avant.cle)!.fin + avant.lance.find((y) => y.id === c.prolonge)!.min : 0;
          const fin = lance + c.min + Math.max(0, finAvant - lance);
          const suite = etapes.find((e) => e.cle === pris.cle)!;
          // Une cuisson avec un geste réflexe (couper le feu) est en sécurité dès qu'une main se libère.
          const mains = etapes.find((e) => e.debut < fin + c.patience && fin + c.patience < e.fin && ['viande', 'laver', 'facon'].includes(gestes.get(e.cle)?.genre ?? ''));
          assert.ok(!mains || pris.apres.includes(mains.cle) || suite.debut <= fin + c.patience, `${c.id} finit pendant « ${mains?.cle} »`);
          if (!c.reflexe) assert.ok(suite.debut - fin <= c.patience + 3, `${c.id} attend ${suite.debut - fin} min, patience ${c.patience}`);
        }
      }
    });
  });

  it('6. on étiquette avant de souffler, et on souffle avant de remplir', () => {
    chaque((plan, etapes) => {
      const etiquettes = etapes.findIndex((e) => e.cle === 'etiquettes');
      const pause = etapes.findIndex((e) => e.cle === 'pause' && e.fin - e.debut >= PAUSE_MIN);
      if (pause >= 0) assert.ok(etiquettes < pause, 'une pause avant les étiquettes');
      const remplir = etapes.findIndex((e) => e.cle.endsWith('/remplir') || e.cle === 'mixer');
      assert.ok(etiquettes < remplir, 'on remplit des boîtes sans étiquette');
      assert.ok(plan.boites > 0);
    });
  });

  it('7. on remplit du plus grand au plus petit, le bruit en dernier', () => {
    const textures = ['morceaux', 'morceaux-fondants', 'ecrase', 'mixe-epais', 'lisse'];
    chaque((plan, etapes) => {
      for (const g of plan.gestes) {
        const rangs = g.parts.map((p) => textures.indexOf(p.texture));
        if (g.genre === 'remplir') {
          assert.deepEqual(rangs, [...rangs].sort((a, b) => a - b));
          assert.ok(rangs.every((r) => r <= 2), 'un mixage au milieu du remplissage');
        }
      }
      const cles = etapes.map((e) => e.cle);
      if (cles.includes('mixer')) assert.equal(cles.indexOf('mixer'), cles.length - 2);
    });
  });

  it('remplit exactement les boîtes prévues', () => {
    chaque((plan, _, __, s) => {
      const boites = plan.gestes.flatMap((g) => g.parts).reduce((n, p) => n + p.boites, 0);
      assert.equal(boites, plan.boites);
      assert.equal(boites, s.recettes.flatMap((r) => r.parts).reduce((n, p) => n + p.repas, 0));
    });
  });

  it('tient dans une cuisine ordinaire : quatre casseroles, un four, un micro-ondes', () => {
    chaque((plan) => assert.ok(prevoir(plan).casseroles <= CASSEROLES_MAX));
  });

  it('fait gagner du temps sur le déroulé minuté pour la famille de référence', () => {
    const s = session();
    assert.ok(s.pas);
    assert.ok(s.dureeMin < s.planning.dureeTotaleMin - 15, `${s.dureeMin} min contre ${s.planning.dureeTotaleMin}`);
    assert.ok(s.tientDansLeTemps);
  });
});

describe('cuisine pas à pas : jouée pour de vrai', () => {
  /** Une personne au rythme capricieux, qui suit l'écran. Renvoie les événements. */
  function jouer(plan: PlanPas, graine: number, arrets = false): { ev: Evenement[]; fin: number } {
    const hasard = aleatoire(graine);
    const ev: Evenement[] = [];
    let t = 0;
    for (let tours = 0; tours < 300; tours++) {
      const e = rejouer(plan, ev);
      const suite = aFaire(plan, e, t);
      if (suite.type === 'fini') return { ev, fin: t };
      if (suite.type === 'attendre') { t = Math.max(t + 0.5, Math.min(suite.jusque, t + 2)); continue; }
      const depuis = t;
      const g = suite.geste;
      t += g.min * (0.4 + 2.2 * hasard());
      // Ce qui sonne pendant ce temps : on coupe le feu, ou on s'en occupe et on reprend.
      for (const a of alertes(plan, e, t, g.cle)) {
        if (!a.pressee) continue;
        if (a.suite?.reflexe) ev.push({ type: 'fait', cle: a.suite.cle, a: t, depuis: t });
        else if (a.x.c.reflexe) ev.push({ type: 'reflexe', cuisson: a.x.c.id, a: t });
        else if (a.suite) {
          ev.push({ type: 'urgence', cle: a.suite.cle, a: t });
          const urgence = aFaire(plan, rejouer(plan, ev), t);
          assert.ok(urgence.type === 'geste' && urgence.geste.cle === a.suite.cle, 'l\'urgence s\'affiche');
          t += 1;
          ev.push({ type: 'fait', cle: a.suite.cle, a: t, depuis: t - 1 });
          const retour = aFaire(plan, rejouer(plan, ev), t);
          assert.ok(retour.type === 'geste' && retour.geste.cle === g.cle, `on reprend ${g.cle}, pas ${JSON.stringify(retour)}`);
        }
      }
      if (arrets && hasard() < 0.15) {
        ev.push({ type: 'arret', a: t });
        t += 1 + 20 * hasard();
        ev.push({ type: 'reprise', a: t });
        continue;
      }
      ev.push({ type: 'fait', cle: g.cle, a: t, depuis });
    }
    throw new Error('la session ne finit jamais');
  }

  it('arrive au bout quel que soit le rythme, sans rien oublier ni recouper après la viande', () => {
    for (const [i, { nom, plan }] of CAS.entries()) {
      if (i % 3) continue;
      for (const arrets of [false, true]) {
        const { ev } = jouer(plan, i + 1, arrets);
        const faits = ev.filter((x) => x.type === 'fait').map((x) => x.cle);
        assert.equal(new Set(faits).size, plan.gestes.length, `${nom} : il manque des gestes`);
        const genres = faits.map((cle) => parCle(plan).get(cle)!.genre);
        const viande = genres.lastIndexOf('viande');
        if (viande >= 0) assert.ok(!genres.slice(viande).some((g) => ['eplucher', 'raper', 'couper'].includes(g)), nom);
      }
    }
  });

  it('au rythme prévu, la session suit le plan à la lettre', () => {
    for (const [i, { nom, plan }] of CAS.entries()) {
      if (i % 7) continue;
      const ev: Evenement[] = [];
      let t = 0;
      const ordre: string[] = [];
      for (let tours = 0; tours < 200; tours++) {
        const suite = aFaire(plan, rejouer(plan, ev), t);
        if (suite.type === 'fini') break;
        if (suite.type === 'attendre') { t = suite.jusque; continue; }
        ordre.push(suite.geste.cle);
        t += suite.geste.min;
        ev.push({ type: 'fait', cle: suite.geste.cle, a: t, depuis: suite.depuis });
      }
      const prevu = prevoir(plan).etapes.filter((e) => e.cle !== 'pause').map((e) => e.cle);
      // Le plan peut glisser une urgence au milieu d'un geste ; ici on ne s'interrompt pas. Les autres ne bougent pas.
      const emboites = new Set(prevoir(plan).etapes.filter((e, k, l) => l.some((x, j) => j !== k && x.debut < e.debut && e.fin <= x.fin)).map((e) => e.cle));
      if (!emboites.size) assert.deepEqual(ordre, prevu, nom);
      assert.equal(ordre.length, prevu.length, nom);
    }
  });

  it('ne change pas le geste affiché tant qu\'il n\'est pas fait', () => {
    const plan = session().pas!;
    const { ev } = jouer(plan, 4);
    for (let n = 0; n < ev.length; n++) {
      const e = rejouer(plan, ev.slice(0, n));
      const a = aFaire(plan, e, e.dernier);
      if (a.type !== 'geste') continue;
      const b = aFaire(plan, e, e.dernier + 30);
      assert.ok(b.type === 'geste' && b.geste.cle === a.geste.cle);
    }
  });

  it('coupe le feu pendant un arrêt, puis reprend où l\'on en était', () => {
    const plan = session().pas!;
    const ev: Evenement[] = [{ type: 'fait', cle: 'boulettes-lentilles-corail-tomate/lentilles', a: 3, depuis: 0 }, { type: 'arret', a: 8 }, { type: 'reprise', a: 30 }];
    const x = rejouer(plan, ev).cuissons.get('boulettes-lentilles-corail-tomate/lentilles')!;
    assert.equal(x.fin, 37, 'il restait 7 minutes');
  });

  it('prévient que la viande coupée attend hors du frigo', () => {
    const plan = session().pas!;
    const { ev } = jouer(plan, 2);
    const i = ev.findIndex((x) => x.type === 'fait' && x.cle === 'viande/poulet');
    assert.equal(viandeDehors(plan, rejouer(plan, ev.slice(0, i))), false);
    assert.equal(viandeDehors(plan, rejouer(plan, ev.slice(0, i + 1))), true);
    assert.equal(viandeDehors(plan, rejouer(plan, ev)), false);
  });

  it('donne deux heures pour mettre au froid, à partir du premier plat cuit', () => {
    const plan = session().pas!;
    const { ev } = jouer(plan, 3);
    const compote = ev.find((x) => x.type === 'fait' && x.cle === 'compote-pomme-carotte/pommes')!.a;
    const limite = limiteFroid(rejouer(plan, ev))!;
    assert.ok(limite >= compote + 15 + 120 && limite <= compote + 15 + 120 + 5, `${limite} pour une compote lancée à ${compote}`);
  });

  it('« c\'est déjà prêt » et « encore 3 minutes » déplacent la fin d\'une cuisson', () => {
    const plan = session().pas!;
    const id = 'boulettes-lentilles-corail-tomate/lentilles';
    const ev: Evenement[] = [{ type: 'fait', cle: id, a: 3, depuis: 0 }];
    assert.equal(rejouer(plan, [...ev, { type: 'pret', cuisson: id, a: 9 }]).cuissons.get(id)!.fin, 9);
    assert.equal(rejouer(plan, [...ev, { type: 'encore', cuisson: id, a: 16, min: 3 }]).cuissons.get(id)!.fin, 19);
  });

  it('peut laisser le mixeur pour le réveil', () => {
    const plan = session(FAMILLES[2]).pas!;
    assert.ok(plan.gestes.some((g) => g.genre === 'mixer'));
    const { ev } = jouer(plan, 5);
    const i = ev.findIndex((x) => x.type === 'fait' && x.cle === 'mixer');
    const suite = aFaire(plan, rejouer(plan, [...ev.slice(0, i), { type: 'plusTard', cle: 'mixer', a: ev[i]!.a }]), ev[i]!.a);
    assert.ok(suite.type === 'geste' && suite.geste.genre === 'fin');
  });

  it('libère les casseroles une fois les boîtes remplies', () => {
    const plan = session().pas!;
    assert.equal(casserolesOccupees(plan, rejouer(plan, jouer(plan, 6).ev)).size, 0);
  });
});

describe('cuisine pas à pas : quand elle s\'applique', () => {
  it('s\'applique à tous les menus, seul : les plats sans fiche ont des gestes rédigés, et le planning garde sa durée', () => {
    const s = genererSession({ enfants: [LEO], equipement: COMPLETE, repas: { dejeuner: 4, dessert: 4 }, dureeMaxMin: 240, mois: 12 }, catalogue);
    assert.ok(s.pas);
    assert.ok(s.pas.auto.length > 0);
    assert.equal(s.dureeMin, s.planning.dureeTotaleMin);
    for (const r of s.recettes) assert.equal(s.pas.methodes[r.recette.id], s.pas.auto.includes(r.recette.id) ? r.variante.methode : s.pas.methodes[r.recette.id]);
  });

  it('ne s\'applique pas à deux ; un ingrédient remplacé fait passer le plat aux gestes rédigés', () => {
    const demande = { enfants: [LEO], equipement: COMPLETE, repas: { dejeuner: 2 }, dureeMaxMin: 120, mois: 12, menu: [{ type: 'dejeuner' as const, id: 'boulettes-lentilles-corail-tomate', enfants: [0] }] };
    assert.deepEqual(genererSession(demande, catalogue).pas?.auto, []);
    assert.equal(genererSession({ ...demande, cuisiniers: 2 }, catalogue).pas, null);
    const sansCarotte = { ...demande, enfants: [{ ...LEO, exclusions: { ingredients: ['carotte'] } }] };
    assert.deepEqual(genererSession(sansCarotte, catalogue).pas?.auto, ['boulettes-lentilles-corail-tomate']);
    const sansCumin = genererSession({ ...demande, enfants: [{ ...LEO, exclusions: { ingredients: ['cumin'] } }] }, catalogue);
    assert.ok(sansCumin.pas, 'une épice en moins ne change pas les gestes');
    assert.ok(!sansCumin.pas.gestes.some((g) => /cumin/i.test(g.quoi)), 'et elle n\'est plus citée');
  });

  it('le menu d\'essai respecte les allergies et les âges', () => {
    const base = { equipement: COMPLETE, repas: {}, dureeMaxMin: 120, mois: 12 };
    const gluten = menuEssai({ ...base, enfants: [{ ...LEO, exclusions: { allergenes: ['gluten'] } }] }, catalogue);
    assert.ok(gluten.length > 0 && !gluten.some((p) => p.id!.startsWith('boulettes')));
    const bebe = menuEssai({ ...base, enfants: [{ ageMois: 5 }] }, catalogue);
    assert.deepEqual(bebe.map((p) => p.id), ['compote-pomme-carotte']);
    assert.deepEqual(menuEssai({ ...base, enfants: [{ ageMois: 2 }] }, catalogue), []);
  });

  it('refuse une fiche qui oublie un ingrédient ou cite un aliment étranger à la recette', () => {
    const donnees = structuredClone(donneesDuCatalogue(catalogue));
    const fiche = donnees.gestes!['compote-pomme-carotte']!;
    fiche.variantes[0]!.gestes[1]!.titre = '{poulet} en dés';
    const erreurs = validerFiches(catalogueDepuisDonnees(donnees.ingredients, donnees.recettes, donnees.gestes));
    assert.ok(erreurs.some((e) => e.includes('poulet')));
    assert.ok(erreurs.some((e) => e.includes('« pomme » n\'est cité')));
  });
});

describe('les quantités comme on les compte', () => {
  const dire = (id: string, g: number) => quantiteEnCuisine(catalogue.ingredients.get(id)!, g);
  it('compte en pièces, en verres et en cuillères', () => {
    assert.equal(dire('carotte', 504), '5 carottes');
    assert.equal(dire('lentilles-corail', 210), '1 verre de lentilles corail (210 g)');
    assert.equal(dire('riz', 105), '½ verre de riz (105 g)');
    assert.equal(dire('riz', 320), '1 ½ verre de riz (320 g)');
    assert.equal(dire('oignon', 22), '¼ d\'oignon');
    assert.equal(dire('cumin', 1.4), '½ cuillère à café de cumin');
    assert.equal(dire('curcuma', 0.6), '1 pincée de curcuma');
    assert.equal(dire('epinards', 196), '200 g d\'épinards hachés surgelés');
  });
  it('retire les passages sur un ingrédient absent', () => {
    const trous = (x: string) => (x === 'riz' ? 'du riz' : null);
    assert.equal(rediger('avec {riz}[ et {cumin}].', trous), 'Avec du riz.');
    assert.equal(rediger('{liste cumin riz}', trous), 'Du riz');
    assert.throws(() => rediger('{cumin}', trous));
  });
});
