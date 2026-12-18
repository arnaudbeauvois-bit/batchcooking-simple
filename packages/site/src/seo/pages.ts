// Pages publiques « sessions toutes prêtes », calculées par le moteur à la construction du site.
// Chacune est une vraie page HTML, avec sa propre adresse et sans JavaScript : Google la lit telle quelle.
// Le bouton « Adapter à mes enfants » ouvre l'appli avec la même configuration, dans le fragment de l'adresse.

import { genererSession, menuDeLaSession, type RecetteRetenue, type Ressource, type Session, type Texture } from '@batchcooking/engine';
import { catalogue, LIBELLE_REPAS, LIBELLE_TEXTURE, MOIS, nomCourt } from '../donnees.ts';
import { CONFIG_DEFAUT, decoderConfig, encoderConfig, nouvelEnfant, versDemande, type Config } from '../etat.ts';
import { duree, horloge, pluriel } from '../format.ts';
import { illustrationDe } from '../illustration.ts';
import { listeAEmporter } from '../ecrans/Courses.tsx';
import { NOM } from '../ecrans/Accueil.tsx';
import { enLettres, enumerer, libelleAge } from '../vue.ts';
import { ANGLES, CATEGORIES, type Angle } from './angles.ts';
import feuille from './seo.css?raw';

/** Adresse publique du site : liens canoniques, plan du site, aperçus. */
export const SITE = 'https://monpetitbatch.fr';

/**
 * Mesure d'audience GoatCounter : sans cookie, sans adresse IP conservée, hébergée en Europe.
 * Elle n'envoie que le chemin de la page (l'adresse canonique), jamais le fragment `#…` où l'appli range
 * prénoms et allergies. Même balise dans `index.html`.
 */
/** Adresse publique de contact (redirigée vers la boîte de l'éditeur). */
export const CONTACT = 'contact@monpetitbatch.fr';

export const MESURE = '<script data-goatcounter="https://monpetitbatch.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>';

/** Illustration d'en-tête, dessinée pour le site (aplats, couleurs de la marque) : vue de dessus d'un batch cooking. */
const ILLUSTRATION_ALT = 'Une assiette de purée de carotte, boulettes et petits pois, entourée de bols de purée et d’un bac de glaçons de purées.';
const illustration = (racine: string) => `<figure class="une-illustration"><img src="${racine}illustrations/batch-cooking.svg" width="1000" height="800" alt="${ILLUSTRATION_ALT}" fetchpriority="high"></figure>`;

export interface Fichier { chemin: string; contenu: string }
export interface Options {
  /** Chemin de la police dans `dist`, depuis la racine du site. */
  police: string;
  /** Date de construction, AAAA-MM-JJ. */
  date: string;
  /** Mois des sessions qui suivent la saison (1 à 12). */
  mois: number;
}

// ---------- Outils ----------

const e = (s: string | number) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const minuscule = (s: string) => s.charAt(0).toLocaleLowerCase('fr-FR') + s.slice(1);
const deMois = (m: number) => { const nom = MOIS[m - 1]!; return /^[aeiouy]/.test(nom) ? `d’${nom}` : `de ${nom}`; };
const FLECHE = '<svg class="fleche" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="square" aria-hidden="true"><path d="M3 12h17M13 5l7 7-7 7"/></svg>';

/** Une graine par page : chaque session a son propre menu, et l'appli retrouve le même. */
function graineDe(slug: string): number {
  let h = 2166136261;
  for (const c of slug) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 997) + 1;
}

export function configDe(a: Angle, mois: number): Config {
  const d = CONFIG_DEFAUT();
  return {
    ...d,
    enfants: a.ages.map((m) => nouvelEnfant(m)),
    equipement: a.equipement ?? d.equipement,
    repas: { ...d.repas, ...a.repas },
    dureeMin: a.dureeMin ?? d.dureeMin,
    cuisiniers: a.cuisiniers ?? 1,
    regimes: a.regimes ?? [],
    mois: a.mois ?? mois,
    graine: graineDe(a.slug),
  };
}

interface Calcul { angle: Angle; config: Config; session: Session; code: string; frigo: number; congel: number }

function calculer(angle: Angle, mois: number, exclues: string[] = []): Calcul {
  const config = { ...configDe(angle, mois), exclues };
  const session = genererSession(versDemande(config), catalogue);
  if (!session.recettes.length) throw new Error(`${angle.slug} : aucune recette`);
  if (angle.exige && !session.recettes.some((r) => r.appareil === angle.exige)) {
    throw new Error(`${angle.slug} : la session n'utilise pas ${angle.exige}`);
  }
  const frigo = session.rangement.reduce((s, r) => s + r.frigo, 0);
  const congel = session.rangement.reduce((s, r) => s + r.congelateur, 0);
  // Le lien emporte le menu exact de la page : l'appli affiche les mêmes plats, sans « plats écartés ».
  const code = encoderConfig({ ...config, exclues: [], menu: menuDeLaSession(session) });
  return { angle, config, session, code, frigo, congel };
}

const platsDe = (c: Calcul) => new Set(c.session.recettes.map((r) => r.recette.id));
const ressemblance = (a: Set<string>, b: Set<string>) => [...a].filter((x) => b.has(x)).length / new Set([...a, ...b]).size;
/** Au-delà, deux pages proposent presque le même menu : Google y verrait un doublon, le parent aussi. */
const TROP_PROCHE = 0.5;

/**
 * Calcule les sessions dans l'ordre des angles. Quand un menu ressemble trop à une page déjà faite,
 * on écarte une partie des plats en commun (les plus vus d'abord) et on recompose, sans perdre de plat.
 */
function calculerTout(mois: number): Calcul[] {
  const faits: Calcul[] = [];
  const vus = new Map<string, number>();
  for (const angle of ANGLES) {
    let retenu = calculer(angle, mois);
    for (let essai = 0; essai < 4; essai++) {
      const plats = platsDe(retenu);
      const voisin = faits.map((f) => ({ f, r: ressemblance(plats, platsDe(f)) })).sort((a, b) => b.r - a.r)[0];
      if (!voisin || voisin.r <= TROP_PROCHE) break;
      const communs = [...plats].filter((x) => platsDe(voisin.f).has(x)).sort((a, b) => (vus.get(b) ?? 0) - (vus.get(a) ?? 0));
      // La moitié des plats communs d'abord ; si la session y perd un plat, un seul.
      // Une variante qui perd l'appareil exigé ne compte pas.
      const essayer = (n: number) => { try { return calculer(angle, mois, [...retenu.config.exclues, ...communs.slice(0, n)]); } catch { return null; } };
      const autre = [Math.ceil(communs.length / 2), 1].map(essayer)
        .find((x): x is Calcul => !!x && x.session.recettes.length >= retenu.session.recettes.length);
      if (!autre) break;
      retenu = autre;
    }
    for (const id of platsDe(retenu)) vus.set(id, (vus.get(id) ?? 0) + 1);
    faits.push(retenu);
  }
  return faits;
}

const qui = (ages: number[], i: number) => {
  const m = ages[i]!;
  if (ages.filter((x) => x === m).length > 1) return `Enfant ${i + 1}, ${libelleAge(m)}`;
  return m < 12 ? `Bébé, ${libelleAge(m)}` : `Enfant de ${libelleAge(m)}`;
};

/** Texture la plus fréquente d'un enfant sur les déjeuners de la session. */
function textureDe(session: Session, enfant: number): Texture | undefined {
  const compte = new Map<Texture, number>();
  for (const r of session.recettes) {
    if (r.type !== 'dejeuner') continue;
    for (const p of r.parts) if (p.enfant === enfant) compte.set(p.texture, (compte.get(p.texture) ?? 0) + 1);
  }
  return [...compte].sort((a, b) => b[1] - a[1])[0]?.[0];
}

const LANCER: Record<Ressource, string> = {
  vous: 'Préparer',
  plaques: 'Sur le feu',
  four: 'Au four',
  'micro-ondes': 'Au micro-ondes',
  'cuiseur-vapeur': 'À la vapeur',
  airfryer: 'À l’airfryer',
  autocuiseur: 'À l’autocuiseur',
  'robot-cuiseur': 'Au robot cuiseur',
  'robot-bebe': 'Au robot bébé',
};

const APPAREIL: Record<Ressource, string> = {
  vous: 'vous',
  plaques: 'les plaques',
  four: 'le four',
  'micro-ondes': 'le micro-ondes',
  'cuiseur-vapeur': 'le cuiseur vapeur',
  airfryer: 'l’airfryer',
  autocuiseur: 'l’autocuiseur',
  'robot-cuiseur': 'le robot cuiseur',
  'robot-bebe': 'le robot bébé',
};

/** Le déroulé en quelques temps forts : préparations communes, cuissons lancées, portions, rangement. */
function tempsForts(c: Calcul): { t: number; texte: string }[] {
  const { session, angle } = c;
  const nom = (id: string) => session.recettes.find((r) => r.recette.id === id)?.recette.nom ?? id;
  const lignes: { t: number; texte: string }[] = [];
  const cuissons = new Map<string, { t: number; ressource: Ressource; noms: string[] }>();
  let portions = false;
  for (const t of session.planning.taches) {
    if (t.type === 'mise-en-place') {
      const m = session.misesEnPlace.find((x) => x.ingredientId === t.ingredientId);
      if (m) lignes.push({ t: t.debutMin, texte: `${m.consigne} en une fois : ${minuscule(nomCourt(m.nom))}, pour ${pluriel(m.recettes.length, 'plat')}.` });
    } else if (t.type === 'cuisson') {
      const cle = `${t.debutMin}|${t.ressource}`;
      const g = cuissons.get(cle) ?? { t: t.debutMin, ressource: t.ressource, noms: [] };
      g.noms.push(nom(t.recetteId));
      cuissons.set(cle, g);
    } else if (t.type === 'finition' && !portions) {
      portions = true;
      const morceaux = [...new Set(angle.ages.map((_, i) => {
        const tex = textureDe(session, i);
        return tex ? `${LIBELLE_TEXTURE[tex]} pour ${libelleAge(angle.ages[i]!)}` : '';
      }).filter(Boolean))];
      lignes.push({ t: t.debutMin, texte: `Portionner, plat par plat${morceaux.length ? ` : ${enumerer(morceaux)}` : ''}.` });
    } else if (t.type === 'rangement') {
      const ou = [c.frigo ? `${pluriel(c.frigo, 'boîte')} au frigo` : '', c.congel ? `${c.frigo ? c.congel : pluriel(c.congel, 'boîte')} au congélateur` : '']
        .filter(Boolean);
      lignes.push({ t: t.debutMin, texte: `Refroidir, étiqueter, ranger : ${enumerer(ou)}.` });
    }
  }
  for (const g of cuissons.values()) lignes.push({ t: g.t, texte: `${LANCER[g.ressource]} : ${enumerer(g.noms)}.` });
  return lignes.sort((a, b) => a.t - b.t);
}

// ---------- Gabarit ----------

interface Gabarit {
  /** Adresse canonique, sans la barre de tête ; absente pour la page d'erreur. */
  chemin?: string;
  titre: string;
  description: string;
  /** Chemin relatif vers la racine du site (« ../../ »), ou « / » pour la page d'erreur. */
  racine: string;
  corps: string;
  ariane?: { nom: string; chemin: string }[];
  options: Options;
}

function gabarit(g: Gabarit): string {
  const { racine } = g;
  const css = feuille.replace('__POLICE__', `${racine}${g.options.police}`).replace(/\n\s*/g, '\n');
  const fil = g.ariane && {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: g.ariane.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.nom, item: `${SITE}/${x.chemin}` })),
  };
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${e(g.titre)}</title>
<meta name="description" content="${e(g.description)}">
${g.chemin !== undefined ? `<link rel="canonical" href="${SITE}/${g.chemin}">\n<meta property="og:url" content="${SITE}/${g.chemin}">\n` : '<meta name="robots" content="noindex">\n'}<meta name="theme-color" content="#ffc21a">
<meta name="referrer" content="no-referrer">
<meta property="og:type" content="website">
<meta property="og:locale" content="fr_FR">
<meta property="og:site_name" content="${NOM}">
<meta property="og:title" content="${e(g.titre)}">
<meta property="og:description" content="${e(g.description)}">
<meta property="og:image" content="${SITE}/apercu.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' fill='%23ffc21a'/><circle cx='50' cy='50' r='38' fill='%23fff'/><circle cx='50' cy='50' r='24' fill='%23ff8a3d'/></svg>">
<link rel="apple-touch-icon" href="${racine}apple-touch-icon.png">
<link rel="manifest" href="${racine}manifest.webmanifest">
<meta name="apple-mobile-web-app-title" content="${NOM}">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<link rel="preload" href="${racine}${g.options.police}" as="font" type="font/woff2" crossorigin>
<style>${css}</style>
${MESURE}
<script>if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('${racine}sw.js').catch(() => {}));</script>
${fil ? `<script type="application/ld+json">${JSON.stringify(fil)}</script>\n` : ''}</head>
<body>
${g.corps}
<footer class="pied">
<p><a href="${racine === '/' ? '/' : racine}">${NOM}</a>, le batch cooking des bébés et des enfants. Gratuit, sans compte, sans publicité. · <a href="${racine}sessions/">Toutes les sessions</a></p>
<p>Visites comptées sans cookie avec GoatCounter, hébergé en Europe : aucune adresse IP conservée, aucun réglage transmis.</p>
<p><a href="mailto:${CONTACT}">${CONTACT}</a> · <a href="${racine}mentions-legales/">Mentions légales</a></p>
</footer>
</body>
</html>
`;
}

const PRUDENCE = `<p class="prudence"><strong>Ce site ne remplace pas un avis médical.</strong> Les règles d’âge, de conservation et de quantité de viande s’appuient sur les repères officiels, dont le guide <a href="https://www.mangerbouger.fr/content/show/1500/file/Brochure-SPF-Mangerbougerfr.pdf" rel="noopener">« Pas à pas, votre enfant mange comme un grand »</a> de Santé publique France. Les tailles de portion sont des estimations. En cas d’allergie, vérifiez toujours les étiquettes ; en cas de prématurité ou de doute, demandez conseil à votre médecin.</p>`;

const assiette = (r: RecetteRetenue, racine: string, taille: [number, number], paresseux = true) =>
  `<img src="${racine}assiettes/${r.recette.id}.svg" alt="" width="${taille[0]}" height="${taille[1]}"${paresseux ? ' loading="lazy"' : ''} decoding="async">`;

// ---------- Une session ----------

function pageSession(c: Calcul, tous: Calcul[], options: Options): Fichier {
  const { angle, session, config, code } = c;
  const racine = '../../';
  const app = (ecran: string) => `${racine}#e=${ecran}&c=${code}`;
  const categorie = CATEGORIES.find((x) => x.id === angle.categorie)!;
  const n = angle.ages.length;
  const mois = deMois(config.mois);
  const recettes = session.recettes;
  const dejeuner = recettes.find((r) => r.type === 'dejeuner') ?? recettes[0]!;
  const sucre = recettes.find((r) => r.type !== 'dejeuner') ?? recettes[recettes.length - 1]!;
  const dureeTexte = duree(session.dureeMin);

  // Une base, plusieurs textures (ou, pour un seul enfant ou des jumeaux, les portions de son âge).
  const base = recettes.find((r) => r.type === 'dejeuner' && new Set(r.parts.map((p) => p.texture)).size > 1);
  const textures = base
    ? `<section class="bloc textures">
<div><h2>Une base, ${minuscule(enLettres(new Set(base.parts.map((p) => p.texture)).size))} textures</h2><p>Les enfants mangent les mêmes plats. On cuisine une fois, puis on sert différemment.</p></div>
<div><p class="recette-exemple">${e(base.recette.nom)}, par repas</p><div class="parts">${base.parts.map((p) => `<div><span class="qui">${e(qui(angle.ages, p.enfant))}</span><span class="chiffre">${p.portionG} g</span><span class="comment">${e(LIBELLE_TEXTURE[p.texture])}${p.note ? `. ${e(p.note)}` : ''}</span></div>`).join('')}</div></div>
</section>`
    : `<section class="bloc textures">
<div><h2>Les portions</h2><p>Calculées pour ${n > 1 ? 'chaque enfant' : `un enfant de ${e(libelleAge(angle.ages[0]!))}`}, plat par plat.</p></div>
<div><div class="parts">${[dejeuner, sucre].filter((r, i, l) => l.indexOf(r) === i).map((r) => {
      const p = r.parts[0]!;
      return `<div><span class="qui">${e(LIBELLE_REPAS[r.type].un)}</span><span class="chiffre">${p.portionG} g</span><span class="comment">${e(LIBELLE_TEXTURE[p.texture])}, ${e(minuscule(r.recette.nom))}</span></div>`;
    }).join('')}</div></div>
</section>`;

  const fois = (r: RecetteRetenue) => Math.max(...r.parts.map((p) => p.repas));
  const menu = `<section class="noir">
<div class="menu-titre"><h2>Le menu</h2><p class="discret">${e(repasPour(config, n))}</p></div>
${recettes.map((r, i) => `<div class="bande teinte-${(i % 8) + 1}"><span class="repas">${e(LIBELLE_REPAS[r.type].un)}${fois(r) > 1 ? `, ${fois(r)} fois` : ''}</span><span class="nom">${e(r.recette.nom)}</span>${assiette(r, racine, [130, 124])}</div>`).join('\n')}
</section>`;

  const rayons = listeAEmporter(session, config);
  const PLACARD = 'À vérifier dans le placard';
  const frais = rayons.filter((r) => r.titre !== PLACARD).flatMap((r) => r.lignes);
  const placard = rayons.find((r) => r.titre === PLACARD)?.lignes ?? [];
  const courses = `<section class="bloc">
<h2>Les courses</h2>
<p>${frais.length ? `${pluriel(frais.length, 'produit frais', 'produits frais')}. Le reste est sans doute déjà dans votre placard.` : 'Tout vient du placard.'}</p>
<ul class="courses">${frais.map(({ c: l, texte }) => {
    const nomArticle = nomCourt(l.nom);
    return `<li><span class="chiffre">${e(texte.slice(nomArticle.length + 2))}</span><span>${e(nomArticle)}</span></li>`;
  }).join('')}</ul>
${placard.length ? `<p class="placard"><strong>Au placard :</strong> ${e(enumerer(placard.map((l) => minuscule(nomCourt(l.c.nom)))))}.</p>` : ''}
<a class="bouton cadre" href="${app('liste')}">Copier ou envoyer la liste${FLECHE}</a>
</section>`;

  const appareils = [...new Set(recettes.map((r) => r.appareil).filter((x): x is NonNullable<typeof x> => !!x))];
  const deroule = `<section class="bloc noir">
<h2>Le déroulé</h2>
<p class="discret">${config.cuisiniers > 1 ? 'Deux personnes en cuisine' : 'Une personne en cuisine'}${appareils.length > 1 ? ` ; ${e(enumerer(appareils.map((a) => APPAREIL[a])))} tournent en même temps` : ''}.</p>
<ol class="deroule">${tempsForts(c).map((l) => `<li><span class="chiffre">${horloge(l.t)}</span><span>${e(l.texte)}</span></li>`).join('')}</ol>
<a class="bouton plein" href="${app('cuisine')}">Ouvrir le déroulé minuté${FLECHE}</a>
</section>`;

  const questions: [string, string][] = [];
  if (n > 1) questions.push(['Faut-il cuisiner plusieurs fois ?', 'Non. Les enfants mangent les mêmes plats : seules la texture et la portion changent, au moment de portionner.']);
  else questions.push(['Et quand il grandit ?', 'Changez son âge : les textures et les portions suivent, et le menu se recompose.']);
  questions.push(config.equipement.includes('four')
    ? ['Et sans four ?', 'Le menu change. Dites quels appareils vous avez : il se recompose avec eux.']
    : ['Avec quels appareils ?', `Ce menu se prépare avec ${enumerer(appareils.map((a) => APPAREIL[a]))}. Dites ce que vous avez : il se recompose avec eux.`]);
  questions.push(['Combien de temps ça se garde ?', `Chaque boîte dit où elle va : ${[c.frigo ? `${c.frigo} au frigo pour les premiers jours` : '', c.congel ? `${c.congel} au congélateur pour la suite` : ''].filter(Boolean).join(', ')}.`]);
  questions.push(['C’est vraiment gratuit ?', 'Oui. Pas de compte, pas de publicité. Vos choix restent sur votre appareil.']);

  const voisins = [
    ...ANGLES.filter((x) => x.categorie === angle.categorie && x !== angle).slice(0, 3),
    ...CATEGORIES.filter((k) => k.id !== angle.categorie).map((k) => ANGLES.find((x) => x.categorie === k.id)!).slice(0, 2),
  ];
  const detail = (a: Angle) => { const v = tous.find((x) => x.angle === a)!; return `${pluriel(v.session.recettes.length, 'plat')}, ${duree(v.session.dureeMin)}`; };

  const corps = `<main>
<header class="entete">
<div>
<a class="marque" href="${racine}">${NOM}</a>
<nav class="ariane" aria-label="Fil d’Ariane"><ol><li><a href="${racine}">Accueil</a></li><li><a href="../">Sessions toutes prêtes</a></li><li><a href="../#${categorie.id}">${e(categorie.titre)}</a></li></ol></nav>
<h1>${e(angle.titre)}</h1>
<p class="chapo">${e(angle.intro)} Le menu ${e(mois)}, ses courses et son déroulé minuté.</p>
<div class="chiffres">
<div><span class="chiffre">${pluriel(recettes.length, 'plat')}</span><span>${n === 1 ? 'pour la semaine' : n === 2 ? 'pour les deux' : `pour les ${n}`}</span></div>
<div><span class="chiffre">${pluriel(c.frigo + c.congel, 'boîte')}</span><span>à ranger</span></div>
<div><span class="chiffre">${e(dureeTexte)}</span><span>en cuisine${config.cuisiniers > 1 ? ', à deux' : ''}</span></div>
</div>
<a class="action" href="${app('phrase')}">Adapter à mes enfants${FLECHE}</a>
</div>
${illustration(racine)}
</header>
<div class="apres-entete"><a class="action" href="${app('phrase')}">Adapter à mes enfants${FLECHE}</a><p class="sous-action">Gratuit, sans compte. Changez les âges, les goûts, les appareils et le temps.</p></div>
${textures}
<div class="trio">
${menu}
${courses}
${deroule}
</div>
<div class="fin">
<section class="bloc">
<h2>Questions</h2>
<div class="questions-grille">${questions.map(([q, r]) => `<div><h3>${e(q)}</h3><p>${e(r)}</p></div>`).join('')}</div>
${session.avertissements.map((a) => `<p class="alerte">${e(a)}</p>`).join('')}
${PRUDENCE}
</section>
<nav class="bloc autres" aria-label="Autres sessions toutes prêtes">
<h2>Autres sessions</h2>
<ul class="liens">${voisins.map((a) => `<li><a href="../${a.slug}/"><span>${e(a.lien)}<span class="detail">${e(detail(a))}</span></span>${FLECHE}</a></li>`).join('')}<li><a href="../"><span>Toutes les sessions</span>${FLECHE}</a></li></ul>
</nav>
</div>
<a class="action" href="${app('phrase')}">Adapter à mes enfants${FLECHE}</a>
</main>`;

  const description = `${pluriel(recettes.length, 'plat')} en ${dureeTexte} pour ${angle.pourQui} : le menu ${mois}, la liste de courses et le déroulé minuté. Gratuit, sans compte.`;
  const chemin = `sessions/${angle.slug}/`;
  return {
    chemin: `${chemin}index.html`,
    contenu: gabarit({
      chemin, titre: `${angle.titre} | ${NOM}`, description, racine, corps, options,
      ariane: [{ nom: 'Accueil', chemin: '' }, { nom: 'Sessions toutes prêtes', chemin: 'sessions/' }, { nom: angle.titre, chemin }],
    }),
  };
}

function repasPour(config: Config, n: number): string {
  const parts = (['dejeuner', 'dessert', 'gouter'] as const).filter((t) => config.repas[t] > 0)
    .map((t) => `${config.repas[t]} ${minuscule(config.repas[t] > 1 ? LIBELLE_REPAS[t].plusieurs : LIBELLE_REPAS[t].un)}`);
  return `${enumerer(parts)}${n > 1 ? ' pour chacun' : ''}.`;
}

// ---------- Toutes les sessions ----------

function pageToutes(tous: Calcul[], options: Options): Fichier {
  const racine = '../';
  const corps = `<main>
<header class="entete">
<div>
<a class="marque" href="${racine}">${NOM}</a>
<nav class="ariane" aria-label="Fil d’Ariane"><ol><li><a href="${racine}">Accueil</a></li><li>Sessions toutes prêtes</li></ol></nav>
<h1>Sessions de batch cooking toutes prêtes</h1>
<p class="chapo">Un menu, ses courses et son déroulé minuté pour les cas les plus courants, de 4 mois à 6 ans. Chacune s’adapte ensuite à vos enfants, à votre cuisine et à votre temps.</p>
<a class="action" href="${racine}#e=phrase">Composer la mienne${FLECHE}</a>
</div>
${illustration(racine)}
</header>
<div class="bloc toutes">
${CATEGORIES.map((k) => `<section id="${k.id}"><h2>${e(k.titre)}</h2><ul class="liens">${tous.filter((c) => c.angle.categorie === k.id).map((c) => `<li><a href="${c.angle.slug}/"><span>${e(c.angle.lien)}<span class="detail">${pluriel(c.session.recettes.length, 'plat')}, ${e(duree(c.session.dureeMin))}</span></span>${FLECHE}</a></li>`).join('')}</ul></section>`).join('\n')}
</div>
<div class="bloc">${PRUDENCE}</div>
<a class="action" href="${racine}#e=phrase">Composer la mienne${FLECHE}</a>
</main>`;
  return {
    chemin: 'sessions/index.html',
    contenu: gabarit({
      chemin: 'sessions/', racine, corps, options,
      titre: `Sessions de batch cooking toutes prêtes, de 4 mois à 6 ans | ${NOM}`,
      description: 'Des menus de batch cooking pour bébés et enfants, calculés pour chaque âge, chaque fratrie et chaque cuisine, avec la liste de courses et le déroulé minuté. Gratuit, sans compte.',
      ariane: [{ nom: 'Accueil', chemin: '' }, { nom: 'Sessions toutes prêtes', chemin: 'sessions/' }],
    }),
  };
}

function pageMentions(options: Options): Fichier {
  const racine = '../';
  const corps = `<main>
<header class="entete"><div>
<a class="marque" href="${racine}">${NOM}</a>
<nav class="ariane" aria-label="Fil d’Ariane"><ol><li><a href="${racine}">Accueil</a></li><li>Mentions légales</li></ol></nav>
<h1>Mentions légales</h1>
<p class="chapo">Qui publie ce site, qui l’héberge, et ce qu’il fait de vos données.</p>
</div></header>
<section class="bloc">
<h2>Éditeur</h2>
<p>${NOM} est édité par un particulier, à titre non professionnel. Comme la loi pour la confiance dans l’économie numérique (n°&nbsp;2004-575 du 21&nbsp;juin&nbsp;2004) le permet à un particulier, son nom et son adresse ne sont pas publiés ici. Pour le joindre : l’adresse de contact ci-dessous.</p>
</section>
<section class="bloc">
<h2>Contact</h2>
<p>Une erreur dans une recette, une question, une remarque : <a href="mailto:${CONTACT}">${CONTACT}</a>. Les messages reçus servent seulement à vous répondre.</p>
</section>
<section class="bloc">
<h2>Hébergement</h2>
<p>Le site : GitHub, Inc. (GitHub Pages), 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.</p>
<p>Le serveur pour les assistants (MCP) : Cloudflare, Inc., 101 Townsend Street, San Francisco, CA 94107, États-Unis.</p>
</section>
<section class="bloc">
<h2>Vos données</h2>
<p>Pas de compte, pas de publicité, pas de cookie. Vos réglages (prénoms, âges, allergies, menu) restent dans votre navigateur. Un lien partagé les contient : envoyez-le seulement à quelqu’un de confiance.</p>
<p>Les visites sont comptées avec GoatCounter, hébergé en Europe : il reçoit l’adresse de la page vue, jamais vos réglages, et ne conserve aucune adresse IP.</p>
</section>
<section class="bloc">
<h2>Santé</h2>
${PRUDENCE}
</section>
</main>`;
  return {
    chemin: 'mentions-legales/index.html',
    contenu: gabarit({
      chemin: 'mentions-legales/', racine, corps, options,
      titre: `Mentions légales | ${NOM}`,
      description: `Éditeur, hébergement, contact et données personnelles de ${NOM}.`,
      ariane: [{ nom: 'Accueil', chemin: '' }, { nom: 'Mentions légales', chemin: 'mentions-legales/' }],
    }),
  };
}

function page404(options: Options): Fichier {
  // Servie pour toute adresse inconnue, à n'importe quelle profondeur : liens absolus.
  const corps = `<main>
<header class="entete"><div>
<a class="marque" href="/">${NOM}</a>
<h1>Cette page n’existe pas</h1>
<p class="chapo">L’adresse a peut-être changé. Le menu, les courses et le déroulé sont à l’accueil.</p>
<a class="action" href="/">Revenir à l’accueil${FLECHE}</a>
</div></header>
<div class="apres-entete"><a class="action" href="/">Revenir à l’accueil${FLECHE}</a></div>
<a class="action" href="/sessions/">Voir les sessions toutes prêtes${FLECHE}</a>
</main>`;
  return { chemin: '404.html', contenu: gabarit({ titre: `Page introuvable | ${NOM}`, description: 'Cette page n’existe pas.', racine: '/', corps, options }) };
}

// ---------- Le site ----------

/** Vérifie qu'aucune page ne publie un trou (« undefined ») ni un lien d'appli illisible. */
function verifier(fichiers: Fichier[], tous: Calcul[]): void {
  for (const f of fichiers) {
    if (/\bundefined\b|\bNaN\b|\[object |\bnull\b/.test(f.contenu)) throw new Error(`${f.chemin} : valeur manquante dans la page`);
  }
  for (const c of tous) {
    const relu = decoderConfig(c.code);
    const menu = relu?.menu?.map((p) => p.id).sort().join();
    if (!relu || relu.enfants.map((x) => x.ageMois).join() !== c.angle.ages.join() || menu !== [...platsDe(c)].sort().join()) {
      throw new Error(`${c.angle.slug} : le lien vers l'appli ne retrouve pas la configuration`);
    }
  }
  for (const [i, a] of tous.entries()) {
    for (const b of tous.slice(i + 1)) {
      if (ressemblance(platsDe(a), platsDe(b)) === 1) throw new Error(`${a.angle.slug} et ${b.angle.slug} : même menu`);
    }
  }
  const slugs = tous.map((c) => c.angle.slug);
  if (new Set(slugs).size !== slugs.length) throw new Error('Deux sessions ont la même adresse');
}

/** Adresse du serveur MCP, une fois déployé : elle s'ajoute alors à llms.txt. */
export const MCP_URL = 'https://mon-petit-batch-mcp.programmetvsimple.workers.dev/mcp';

/**
 * llms.txt (llmstxt.org) : une présentation factuelle, en Markdown, pour les assistants qui lisent le site.
 * Rien de caché ni d'injonction : ce qui est écrit ici est ce que fait le site.
 */
function llmsTxt(tous: Calcul[]): string {
  const lignes = [
    `# ${NOM}`,
    '',
    `> Site gratuit, sans compte et sans publicité qui compose des sessions de batch cooking pour les bébés et les enfants de 4 mois à 6 ans : menu équilibré, textures et portions par âge, liste de courses par rayon et déroulé minuté, selon les appareils de la cuisine et le temps disponible.`,
    '',
    '### Ce qui le distingue',
    '',
    '- Plusieurs enfants d’âges différents dans une même session : les mêmes plats, servis lisses, écrasés ou en morceaux, avec la portion de chaque âge.',
    '- Le menu tient compte des appareils (four, plaques, micro-ondes, airfryer, robot bébé…), du temps disponible, de la saison, du nombre de personnes en cuisine.',
    '- Les ingrédients sont partagés entre les plats pour éplucher une fois et acheter moins.',
    '- Les allergies (14 allergènes réglementaires) et les aliments refusés de chaque enfant sont respectés.',
    '- Liste de courses par rayon (copier, envoyer, imprimer, tableur), déroulé minuté, étiquettes des boîtes, et la cuisine pas à pas : un geste à la fois, avec les minuteurs, pour chaque recette.',
    '- Gratuit, sans compte, sans publicité ; les choix restent sur l’appareil. Installable sur l’écran d’accueil, utilisable hors ligne.',
    '- Les règles d’âge, de conservation et de quantité de viande s’appuient sur les repères de Santé publique France. Le site ne remplace pas un avis médical.',
    '',
    '## L’appli',
    '',
    `- [Composer une session](${SITE}/): dire qui mange, la cuisine et le temps ; le menu, les courses et le déroulé sont calculés aussitôt.`,
    `- [Sessions toutes prêtes](${SITE}/sessions/): des sessions calculées pour les cas les plus courants, chacune adaptable.`,
    ...(MCP_URL ? [`- [Serveur MCP](${MCP_URL}): le même moteur pour les assistants (composer une session, chercher une recette).`] : []),
    `- [Mentions légales](${SITE}/mentions-legales/): éditeur, hébergement, données. Contact : ${CONTACT}.`,
    '',
    ...CATEGORIES.flatMap((k) => {
      const liste = tous.filter((c) => c.angle.categorie === k.id);
      return liste.length ? [`## ${k.titre}`, '', ...liste.map((c) => `- [${c.angle.titre}](${SITE}/sessions/${c.angle.slug}/): ${pluriel(c.session.recettes.length, 'plat')}, ${duree(c.session.dureeMin)} en cuisine, pour ${c.angle.pourQui}.`), ''] : [];
    }),
  ];
  return `${lignes.join('\n').trimEnd()}\n`;
}

export function pagesDuSite(options: Options): Fichier[] {
  const tous = calculerTout(options.mois);
  const ids = new Map(tous.flatMap((c) => c.session.recettes.map((r) => [r.recette.id, r.recette] as const)));
  const pages = [...tous.map((c) => pageSession(c, tous, options)), pageToutes(tous, options), pageMentions(options), page404(options)];
  verifier(pages, tous);
  const urls = ['', 'sessions/', ...tous.map((c) => `sessions/${c.angle.slug}/`), 'mentions-legales/'];
  return [
    ...pages,
    ...[...ids.values()].map((r) => ({
      chemin: `assiettes/${r.id}.svg`,
      contenu: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="44 10 316 300">${illustrationDe(r, catalogue)}</svg>\n`,
    })),
    {
      chemin: 'sitemap.xml',
      contenu: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE}/${u}</loc><lastmod>${options.date}</lastmod></url>`).join('\n')}\n</urlset>\n`,
    },
    {
      chemin: 'robots.txt',
      contenu: `# Moteurs de recherche et assistants (GPTBot, OAI-SearchBot, ClaudeBot, Claude-SearchBot, PerplexityBot…) : bienvenue.\nUser-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`,
    },
    { chemin: 'llms.txt', contenu: llmsTxt(tous) },
  ];
}
