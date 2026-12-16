import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chargerCatalogue } from '../src/charger.ts';
import { type Contexte, resoudreIngredients } from '../src/eligibilite.ts';
import { empreinte, formeDe } from '../src/selection.ts';
import { platsAEcarter } from '../src/changer.ts';
import {
  CAPACITE_APPAREIL, genererSession, genreDe, menuDeLaSession, profilsDesEnfants, raisonInadaptee, trancheDeLAge, type Appareil, type DemandeSession, type Recette, type Session,
} from '../src/index.ts';

const catalogue = chargerCatalogue();

const cuisineStandard: DemandeSession['equipement'] = [
  'plaques', 'four', 'micro-ondes', 'cuiseur-vapeur', 'airfryer', 'mixeur-plongeant',
  'moules-muffins', 'ramequins', 'plaque-patisserie', 'pots-verre', 'bacs-glacons',
];

function demande(partielle: Partial<DemandeSession> = {}): DemandeSession {
  return {
    enfants: [{ prenom: 'Grand', ageMois: 30 }, { prenom: 'Petite', ageMois: 7 }],
    equipement: cuisineStandard,
    repas: { dejeuner: 4, dessert: 4, gouter: 4 },
    dureeMaxMin: 240,
    mois: 11,
    ...partielle,
  };
}

const ingredientsServis = (s: Session, enfant: number) =>
  s.recettes.filter((r) => r.parts.some((p) => p.enfant === enfant)).flatMap((r) => r.ingredients.map((i) => i.id));

describe('règles', () => {
  it('classe les âges par tranche', () => {
    assert.equal(trancheDeLAge(3), null);
    assert.equal(trancheDeLAge(4), 'm4-6');
    assert.equal(trancheDeLAge(7), 'm6-8');
    assert.equal(trancheDeLAge(30), 'm24-36');
    assert.equal(trancheDeLAge(50), 'm36+');
  });
});

describe('genererSession', () => {
  it('couvre tous les repas demandés pour chaque enfant', () => {
    const s = genererSession(demande(), catalogue);
    for (const type of ['dejeuner', 'dessert', 'gouter'] as const) {
      for (const enfant of [0, 1]) {
        const repas = s.recettes
          .filter((r) => r.type === type)
          .flatMap((r) => r.parts.filter((p) => p.enfant === enfant))
          .reduce((n, p) => n + p.repas, 0);
        assert.equal(repas, 4, `${type} pour l'enfant ${enfant}`);
      }
    }
  });

  it('partage des recettes entre enfants avec des textures différentes', () => {
    const s = genererSession(demande(), catalogue);
    const partagee = s.recettes.find((r) => r.parts.length === 2);
    assert.ok(partagee, 'au moins une recette commune');
    const [a, b] = partagee.parts;
    assert.notEqual(a!.texture, b!.texture);
    assert.ok(a!.portionG > b!.portionG, 'le grand a une portion plus grosse');
  });

  it('dose la viande et le poisson selon l\'âge', () => {
    const s = genererSession(demande({ enfants: [{ ageMois: 7 }], repas: { dejeuner: 4 } }), catalogue);
    let verifies = 0;
    for (const r of s.recettes) {
      for (const i of r.ingredients) {
        if (['poulet', 'dinde', 'cabillaud', 'saumon', 'boeuf-hache', 'colin'].includes(i.id)) {
          const repas = r.parts.reduce((n, p) => n + p.repas, 0);
          assert.equal(i.g / repas, 10, `${r.recette.id} : 10 g par repas à 7 mois`);
          verifies++;
        }
      }
    }
    assert.ok(verifies > 0, 'au moins une protéine animale vérifiée');
  });

  it('ne propose jamais un aliment banni', () => {
    const s = genererSession(demande({
      enfants: [{ ageMois: 30, exclusions: { ingredients: ['carotte', 'courgette'], familles: ['poisson-blanc'] } }],
    }), catalogue);
    const ids = ingredientsServis(s, 0);
    assert.ok(!ids.includes('carotte'));
    assert.ok(!ids.includes('courgette'));
    assert.ok(!ids.includes('cabillaud') && !ids.includes('colin'));
  });

  it('exclut strictement un allergène', () => {
    const s = genererSession(demande({ foyer: { exclusions: { allergenes: ['oeufs', 'lait'] } } }), catalogue);
    for (const id of [...ingredientsServis(s, 0), ...ingredientsServis(s, 1)]) {
      const allergenes = catalogue.ingredients.get(id)!.allergenes ?? [];
      assert.ok(!allergenes.includes('oeufs') && !allergenes.includes('lait'), id);
    }
  });

  it('écarte toute recette dont un ingrédient, même secondaire, contient l\'allergène', () => {
    for (const allergene of ['lait', 'oeufs', 'gluten', 'arachides', 'fruits-a-coque', 'sesame', 'poissons', 'celeri'] as const) {
      for (const graine of [1, 2, 3]) {
        const s = genererSession(demande({
          graine, enfants: [{ prenom: 'Allergique', ageMois: 30, exclusions: { allergenes: [allergene] } }, { prenom: 'Autre', ageMois: 7 }],
        }), catalogue);
        for (const r of s.recettes) {
          const presents = r.recette.ingredients.flatMap((l) => catalogue.ingredients.get(l.id)!.allergenes ?? []);
          if (!presents.includes(allergene)) continue;
          assert.ok(!r.parts.some((p) => p.enfant === 0), `${r.recette.id} contient ${allergene}`);
          assert.ok(s.avertissements.some((a) => a.includes('Allergique') && a.includes(r.recette.nom)), 'plat signalé');
        }
      }
    }
  });

  it('remplace un ingrédient secondaire banni plutôt que d\'écarter la recette', () => {
    const recette = catalogue.recettes.find((r) => r.id === 'lentilles-corail-carotte')!;
    const [profil] = profilsDesEnfants(demande({ enfants: [{ ageMois: 30, exclusions: { ingredients: ['oignon'] } }] }));
    const ctx = { catalogue, mois: 11, equipement: new Set(cuisineStandard) };
    assert.equal(raisonInadaptee(recette, profil!, ctx), null, 'la recette reste proposée');
    const resolution = resoudreIngredients(recette, [profil!], ctx)!;
    assert.deepEqual(resolution.substitutions, [{ de: 'oignon', vers: 'poireau' }]);
    assert.ok(!resolution.lignes.some((l) => l.ingredient.id === 'oignon'));
  });

  it('écarte la recette si l\'ingrédient banni est principal', () => {
    const recette = catalogue.recettes.find((r) => r.id === 'lentilles-corail-carotte')!;
    const [profil] = profilsDesEnfants(demande({ enfants: [{ ageMois: 30, exclusions: { ingredients: ['lentilles-corail'] } }] }));
    const ctx = { catalogue, mois: 11, equipement: new Set(cuisineStandard) };
    assert.equal(raisonInadaptee(recette, profil!, ctx), 'ingrédients');
  });

  it('ne sert jamais de fruits rouges surgelés crus', () => {
    const crue = {
      ...catalogue.recettes.find((r) => r.id === 'puree-mangue-banane')!,
      id: 'test-fraises-crues',
      ingredients: [{ id: 'fraise', g: 60 }, { id: 'banane', g: 40 }],
    };
    const [profil] = profilsDesEnfants(demande({ enfants: [{ ageMois: 30 }] }));
    const ctx = (mois: number) => ({ catalogue, mois, equipement: new Set(cuisineStandard) });
    assert.equal(raisonInadaptee(crue, profil!, ctx(6)), null, 'fraises fraîches en juin');
    assert.equal(raisonInadaptee(crue, profil!, ctx(1)), 'ingrédients', 'fraises surgelées crues en janvier');
  });

  it('respecte l\'âge minimum des ingrédients (jambon, miel…)', () => {
    const s = genererSession(demande({ enfants: [{ ageMois: 9 }] }), catalogue);
    const ids = ingredientsServis(s, 0);
    assert.ok(!ids.includes('jambon'));
    assert.ok(!ids.includes('miel'));
  });

  it('n\'utilise que les appareils disponibles', () => {
    const equipement: DemandeSession['equipement'] = ['micro-ondes', 'mixeur-plongeant', 'pots-verre'];
    const s = genererSession(demande({ equipement }), catalogue);
    for (const r of s.recettes) assert.ok(r.appareil === null || equipement.includes(r.appareil), r.recette.id);
  });

  it('sans mixeur, rien de lisse pour un bébé de 5 mois', () => {
    const s = genererSession(demande({ enfants: [{ ageMois: 5 }], equipement: ['plaques', 'four'] }), catalogue);
    assert.equal(s.recettes.length, 0);
    assert.ok(s.avertissements.some((a) => a.includes('Aucune recette de déjeuner')));
  });

  it('produit un planning sans chevauchement pour la personne ni dépassement de capacité', () => {
    const s = genererSession(demande(), catalogue);
    const vous = s.planning.taches.filter((t) => t.ressource === 'vous');
    for (let i = 1; i < vous.length; i++) assert.ok(vous[i]!.debutMin >= vous[i - 1]!.finMin, 'tâches actives successives');
    const parAppareil = new Map<Appareil, typeof s.planning.taches>();
    for (const t of s.planning.taches) {
      if (t.ressource === 'vous') continue;
      parAppareil.set(t.ressource, [...(parAppareil.get(t.ressource) ?? []), t]);
    }
    for (const [appareil, taches] of parAppareil) {
      for (const t of taches) {
        const simultanees = taches.filter((u) => u.debutMin <= t.debutMin && t.debutMin < u.finMin).length;
        assert.ok(simultanees <= CAPACITE_APPAREIL[appareil], `${appareil} surchargé`);
      }
    }
    for (const r of s.recettes) {
      const prep = s.planning.taches.find((t) => t.recetteId === r.recette.id && t.type === 'preparation')!;
      const fin = s.planning.taches.find((t) => t.recetteId === r.recette.id && t.type === 'finition')!;
      assert.ok(prep.finMin <= fin.debutMin);
    }
  });

  it('prépare une seule fois un ingrédient frais commun à plusieurs recettes', () => {
    let verifies = 0;
    for (const graine of [1, 2, 3, 4, 5]) {
      const s = genererSession(demande({ graine }), catalogue);
      for (const g of s.misesEnPlace) {
        const taches = s.planning.taches.filter((t) => t.type === 'mise-en-place' && t.ingredientId === g.ingredientId);
        assert.equal(taches.length, 1, `${g.ingredientId} préparé une seule fois`);
        assert.ok(g.recettes.length >= 2 && g.gainMin >= 0);
        for (const id of g.recettes) {
          const prep = s.planning.taches.find((t) => t.recetteId === id && t.type === 'preparation')!;
          assert.ok(taches[0]!.finMin <= prep.debutMin, `${g.ingredientId} prêt avant ${id}`);
        }
        verifies++;
      }
    }
    assert.ok(verifies > 0, 'au moins une mise en place groupée');
  });

  it('détaille concrètement chaque tâche du déroulé', () => {
    const s = genererSession(demande(), catalogue);
    for (const t of s.planning.taches) {
      assert.ok(t.details && t.details.length > 0, `${t.type} ${t.recetteId} sans détail`);
    }
    for (const t of s.planning.taches.filter((x) => x.type === 'preparation')) {
      assert.ok(t.details!.some((d) => /\d+ (g|ml|kg)|½|pincée/.test(d)), `quantités absentes : ${t.recetteId}`);
    }
    for (const t of s.planning.taches.filter((x) => x.type === 'finition')) {
      const r = s.recettes.find((x) => x.recette.id === t.recetteId)!;
      for (const p of r.parts) assert.ok(t.details!.some((d) => d.startsWith(`${p.prenom} :`)), `part de ${p.prenom}`);
    }
  });

  it('répartit le travail entre deux cuisiniers sans chevauchement', () => {
    for (const graine of [1, 2, 3, 4]) {
      const seul = genererSession(demande({ graine, dureeMaxMin: 600 }), catalogue);
      const deux = genererSession(demande({ graine, dureeMaxMin: 600, cuisiniers: 2 }), catalogue);
      assert.equal(deux.planning.cuisiniers, 2);
      assert.ok(deux.planning.dureeTotaleMin < seul.planning.dureeTotaleMin, `graine ${graine} : à deux, c'est plus court`);
      for (const c of [0, 1]) {
        const siennes = deux.planning.taches.filter((t) => t.ressource === 'vous' && t.cuisinier === c);
        assert.ok(siennes.length > 0, `le cuisinier ${c + 1} a des tâches`);
        for (let i = 1; i < siennes.length; i++) assert.ok(siennes[i]!.debutMin >= siennes[i - 1]!.finMin, 'pas deux tâches à la fois');
      }
      // Un seul mixeur : deux finitions mixées ne démarrent pas pendant la phase de mixage de l'autre.
      const mixees = deux.planning.taches
        .filter((t) => t.type === 'finition' && t.libelle.startsWith('Mixer'))
        .sort((a, b) => a.debutMin - b.debutMin);
      for (let i = 1; i < mixees.length; i++) {
        const a = mixees[i - 1]!;
        assert.ok(mixees[i]!.debutMin >= a.debutMin + Math.ceil((a.finMin - a.debutMin) / 2), 'mixeur partagé');
      }
    }
  });

  it('réduit la variété pour tenir dans un temps court', () => {
    const large = genererSession(demande({ dureeMaxMin: 600 }), catalogue);
    const court = genererSession(demande({ dureeMaxMin: 90 }), catalogue);
    assert.ok(court.recettes.length < large.recettes.length);
    assert.ok(court.avertissements.length > 0);
  });

  it('varie les desserts : pas de quasi-doublon, pas trois fois la même forme ni le même fruit', () => {
    const ctx = { catalogue } as Contexte;
    const fruitPrincipal = (r: Recette) =>
      r.ingredients.find((l) => !l.secondaire && catalogue.ingredients.get(l.id)?.categorie === 'fruit')?.id;
    for (let mois = 1; mois <= 12; mois++) {
      for (const graine of [1, 2, 3]) {
        const s = genererSession(demande({ enfants: [{ ageMois: 30 }], repas: { dejeuner: 4, dessert: 4, gouter: 0 }, mois, graine }), catalogue);
        const desserts = s.recettes.filter((r) => r.type === 'dessert').map((r) => r.recette);
        const cas = `mois ${mois}, graine ${graine} : ${desserts.map((r) => r.id).join(', ')}`;
        assert.equal(new Set(desserts.map((r) => empreinte(r, ctx))).size, desserts.length, cas);
        for (const compter of [(r: Recette) => formeDe(r, ctx), fruitPrincipal]) {
          const n = new Map<string | undefined, number>();
          for (const r of desserts) n.set(compter(r), (n.get(compter(r)) ?? 0) + 1);
          assert.ok(Math.max(...[...n].filter(([k]) => k).map(([, v]) => v), 0) <= 2, cas);
        }
      }
    }
  });

  it('« Tout changer » compose un autre menu, aussi complet', () => {
    let identiques = 0;
    let change = 0;
    let total = 0;
    for (const ageMois of [8, 18, 30]) {
      for (const mois of [1, 4, 7, 10, 12]) {
        for (const graine of [1, 2, 3]) {
          const d = demande({ enfants: [{ ageMois }], repas: { dejeuner: 4, dessert: 4, gouter: 0 }, mois, graine, dureeMaxMin: 150 });
          const avant = genererSession(d, catalogue);
          const apres = genererSession({ ...d, graine: graine + 1, recettesExclues: platsAEcarter(d, avant, catalogue) }, catalogue);
          const vus = new Set(avant.recettes.map((r) => r.recette.id));
          const communs = apres.recettes.filter((r) => vus.has(r.recette.id)).length;
          assert.ok(apres.recettes.length >= avant.recettes.length, `${ageMois} mois, mois ${mois}, graine ${graine}`);
          total++;
          if (communs === vus.size) identiques++;
          change += 1 - communs / vus.size;
        }
      }
    }
    assert.equal(identiques, 0);
    assert.ok(change / total >= 0.5, `seulement ${Math.round((100 * change) / total)} % des plats changent`);
  });

  it('ne retient pas de recette non congelable qui serait périmée', () => {
    for (const graine of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const s = genererSession(demande({ graine, mois: 1 }), catalogue);
      assert.ok(!s.avertissements.some((a) => a.includes('ne se congèle pas')), `graine ${graine}`);
    }
  });

  it('applique les repères officiels avant 3 ans', () => {
    for (const ageMois of [7, 10, 20, 30]) {
      for (const graine of [1, 2, 3]) {
        const s = genererSession(demande({ enfants: [{ ageMois }], graine, dureeMaxMin: 600 }), catalogue);
        for (const r of s.rangement) {
          assert.ok(r.frigoJours <= 1, '24 h au frigo au maximum');
          assert.ok(r.congelMois <= 2, '2 mois au congélateur au maximum');
        }
        const ids = ingredientsServis(s, 0);
        assert.ok(!ids.includes('tofu') && !ids.includes('cacao'), 'ni soja ni cacao avant 3 ans');
        const familles = (r: Session['recettes'][number]) => r.ingredients.map((i) => catalogue.ingredients.get(i.id)!.famille);
        const poisson = s.recettes.filter((r) => familles(r).some((f) => f.startsWith('poisson')))
          .reduce((n, r) => n + r.parts.reduce((m, p) => m + p.repas, 0), 0);
        assert.ok(poisson <= 2, `poisson ${poisson} fois`);
        if (ageMois < 12) {
          assert.ok(!s.recettes.some((r) => r.type !== 'dejeuner' && familles(r).includes('oeuf')), 'pas d\'œuf en plus du déjeuner');
        }
      }
    }
  });

  it('retrouve une session à l\'identique à partir de son menu', () => {
    for (const graine of [1, 2, 3, 4, 5, 6]) {
      for (const dureeMaxMin of [90, 240]) {
        const d = demande({ graine, dureeMaxMin });
        const avant = genererSession(d, catalogue);
        const apres = genererSession({ ...d, graine: 999, menu: menuDeLaSession(avant) }, catalogue);
        assert.deepEqual(apres, avant, `graine ${graine}, ${dureeMaxMin} min`);
      }
    }
  });

  it('remplace un seul plat, du genre demandé, sans toucher aux autres', () => {
    for (const graine of [1, 2, 3]) {
      for (const genre of ['animal', 'vegetal', undefined] as const) {
        const d = demande({ graine, dureeMaxMin: 240 });
        const avant = genererSession(d, catalogue);
        const menu = menuDeLaSession(avant);
        menu.forEach((place, rang) => {
          if (place.type !== 'dejeuner') return;
          const nouveau = menu.map((p, i) => (i === rang ? { ...p, id: null, genre } : p));
          const apres = genererSession({ ...d, menu: nouveau, recettesExclues: [place.id!] }, catalogue);
          const ids = apres.recettes.map((r) => r.recette.id);
          assert.ok(!ids.includes(place.id!), 'le plat écarté ne revient pas');
          for (const p of menu) if (p.id !== place.id) assert.ok(ids.includes(p.id!), `${p.id} conservé`);
          const choisis = apres.recettes.filter((r) => !menu.some((p) => p.id === r.recette.id));
          assert.ok(choisis.length >= 1);
          assert.equal(ids.indexOf(choisis[0]!.recette.id), rang, 'même rang');
          if (genre) for (const c of choisis) assert.equal(genreDe(c.recette, catalogue), genre);
          for (const e of place.enfants) assert.ok(choisis.some((c) => c.parts.some((p) => p.enfant === e)), 'chaque enfant est servi');
        });
      }
    }
  });

  it('est reproductible pour une même graine', () => {
    const a = genererSession(demande({ graine: 42 }), catalogue);
    const b = genererSession(demande({ graine: 42 }), catalogue);
    assert.deepEqual(a.recettes.map((r) => r.recette.id), b.recettes.map((r) => r.recette.id));
  });

  it('liste chaque ingrédient utilisé dans les courses', () => {
    const s = genererSession(demande(), catalogue);
    const courses = new Set(s.courses.map((c) => c.id));
    for (const r of s.recettes) for (const i of r.ingredients) if (i.g > 0) assert.ok(courses.has(i.id), i.id);
    assert.ok(s.courses.every((c) => c.quantite > 0));
  });

  it('ignore les enfants de moins de 4 mois avec un avertissement', () => {
    const s = genererSession(demande({ enfants: [{ prenom: 'Bébé', ageMois: 2 }] }), catalogue);
    assert.equal(s.recettes.length, 0);
    assert.ok(s.avertissements[0]!.includes('moins de 4 mois'));
  });
});
