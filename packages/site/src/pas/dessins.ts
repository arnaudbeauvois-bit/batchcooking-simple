// Les gestes dessinés vus de dessus, dans le style des plats : ce qu'il y a dans la casserole, le panier ou le
// saladier à ce moment-là. Les nombres sont vrais : 13 carottes à éplucher, 13 carottes dessinées.

import {
  alea, ASPECTS, eclat, ellipse, fonce, galet, melange, morceau, n, OMBRE, ombre, rect, semer, trait, type Aspect, type Hasard,
} from '../illustration.ts';

const X = 200;
const Y = 150;
const ACIER = '#cfd5da';
const ROND = ASPECTS.carotte!;
const PD = ASPECTS['patate-douce']!;
const CUIT = ASPECTS.poulet!;
const EP = ASPECTS.epinards!;
const LE = ASPECTS['lentilles-corail']!;
const POMME: Aspect = ['#f7e7a6', 'cube', '#e3cd80'];
const DE_CAROTTE: Aspect = ['#f08a24', 'cube'];
const OIGNON: Aspect = ['#e9dff0', 'anneau'];
const CRU: Aspect = ['#f6d9cf', 'morceau'];
const RAPE: Aspect = ['#f08a24', 'rape'];
const FLOCON: Aspect = ['#f4e2b8', 'flocon'];
type Sac = [Aspect, number][];

let h: Hasard = alea(42);
let degrades = 0;
/** Lumière posée sur un récipient. Chaque dégradé a son identifiant : plusieurs dessins partagent la page. */
function reflet(f: (g: string) => string): string {
  const id = `geste${++degrades}`;
  return `<defs><radialGradient id="${id}" cx=".32" cy=".22" r=".95"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".5" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="${OMBRE}" stop-opacity=".24"/></radialGradient></defs>${f(`url(#${id})`)}`;
}

// ---------- Récipients ----------
const casserole = (k = 1, x = X, y = Y, manche = true) => (manche ? `<g transform="rotate(-24 ${x} ${y})">${rect(x + 120 * k, y - 12 * k, 110 * k, 30 * k, 14 * k, OMBRE, 'opacity=".2"')}${rect(x + 118 * k, y - 16 * k, 110 * k, 28 * k, 13 * k, '#2d2f33')}${rect(x + 128 * k, y - 10 * k, 84 * k, 6 * k, 3, '#fff', 'opacity=".18"')}</g>` : '')
  + ellipse(x + 5, y + 15 * k, 140 * k, 127 * k, OMBRE, 'opacity=".2"') + ellipse(x, y, 138 * k, 125 * k, ACIER)
  + reflet((g) => ellipse(x, y, 138 * k, 125 * k, g)) + ellipse(x, y + 2, 123 * k, 110 * k, fonce(ACIER, 0.3)) + ellipse(x, y + 4, 120 * k, 107 * k, fonce(ACIER, 0.14));
const saladier = () => ellipse(X + 5, Y + 16, 150, 137, OMBRE, 'opacity=".2"') + ellipse(X, Y, 148, 134, '#eef3f1')
  + reflet((g) => ellipse(X, Y, 148, 134, g)) + ellipse(X, Y + 3, 134, 119, '#cfdad6') + ellipse(X, Y + 6, 130, 114, '#e4ebe8');
const panier = () => [-1, 1].map((s) => rect(X + s * 150 - 22, Y - 22, 44, 44, 14, '#9aa3aa')).join('')
  + ellipse(X + 5, Y + 15, 146, 132, OMBRE, 'opacity=".2"') + ellipse(X, Y, 144, 130, ACIER) + reflet((g) => ellipse(X, Y, 144, 130, g)) + ellipse(X, Y + 3, 128, 114, '#aab3ba')
  + Array.from({ length: 90 }, (_, i) => { const t = i * 2.4; const k = Math.sqrt(i / 90) * 112; return ellipse(X + Math.cos(t) * k, Y + 3 + Math.sin(t) * k * 0.88, 4, 3.6, '#7b858d'); }).join('');
const verre = () => rect(36, 40, 336, 232, 46, OMBRE, 'opacity=".18"') + rect(30, 26, 340, 236, 46, '#e3f0f4')
  + reflet((g) => rect(30, 26, 340, 236, 46, g)) + rect(50, 46, 300, 196, 32, '#c3dae2') + rect(53, 50, 294, 190, 30, '#d8e9ee');
const planche = () => rect(28, 38, 352, 232, 26, OMBRE, 'opacity=".2"') + rect(22, 24, 356, 234, 26, '#dcae6d')
  + [60, 104, 150, 196, 232].map((y, i) => trait(`M34 ${y}Q140 ${y + (i % 2 ? 8 : -7)} 220 ${y}T366 ${y}`, '#b98645', 1.6, 'opacity=".4"')).join('') + ellipse(200, 42, 18, 7, '#a87436', 'opacity=".7"');
const couteau = (x: number, y: number, a: number) => `<g transform="rotate(${a} ${x} ${y})">${rect(x - 66, y - 6, 150, 26, 10, OMBRE, 'opacity=".18"')}<path d="M${x - 70} ${y - 12}H${x + 20}V${y + 14}H${x - 34}Q${x - 62} ${y + 12} ${x - 70} ${y - 12}Z" fill="#e9eef1" stroke="#b4bec5"/>${rect(x + 18, y - 13, 70, 24, 10, '#2d2f33')}</g>`;
const plaque = () => rect(28, 34, 352, 246, 18, OMBRE, 'opacity=".22"') + rect(20, 20, 360, 250, 18, '#54585e') + rect(34, 34, 332, 222, 8, '#f3ead6')
  + reflet((g) => rect(34, 34, 332, 222, 8, g));
const boite = (x: number, y: number, l: number, ht: number) => rect(x + 4, y + 8, l, ht, 16, OMBRE, 'opacity=".2"') + rect(x, y, l, ht, 16, '#f2f7f9')
  + rect(x + 7, y + 7, l - 14, ht - 14, 11, '#d5e3e9') + rect(x + 12, y + ht - 34, l - 24, 22, 2, '#fff') + rect(x + 18, y + ht - 26, (l - 36) * 0.6, 6, 1, '#141414');

// ---------- Contenus ----------
function melanger<T>(sac: T[]): T[] {
  for (let i = sac.length - 1; i > 0; i--) { const j = Math.floor(h() * (i + 1)); [sac[i], sac[j]] = [sac[j]!, sac[i]!]; }
  return sac;
}
const vider = (liste: Sac) => melanger(liste.flatMap(([a, nb]) => Array.from({ length: nb }, () => a)));
/** Morceaux jetés dans un récipient rond. */
function jeter(liste: Sac, rx: number, ry: number, taille: number, ecart = 1.5, x = X, y = Y + 5): string {
  const sac = vider(liste);
  return semer(sac.length, x, y, rx, ry, taille * ecart, h).map(([px, py], i) => morceau(sac[i]!, px, py, taille * (0.9 + h() * 0.2), h)).join('');
}
/** Morceaux étalés dans un rectangle : plat en verre, planche. */
function etaler(liste: Sac, l: number, ht: number, taille: number, ecart = 1.5, x = X, y = Y - 5): string {
  const sac = vider(liste);
  const points: [number, number][] = [];
  for (let e = 0; points.length < sac.length && e < sac.length * 60; e++) {
    const p: [number, number] = [x + (h() - 0.5) * l, y + (h() - 0.5) * ht];
    const min = taille * ecart * (1 - Math.min(0.5, e / (sac.length * 90)));
    if (points.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > min)) points.push(p);
  }
  return points.sort((a, b) => a[1] - b[1]).map((p, i) => morceau(sac[i]!, p[0], p[1], taille * (0.9 + h() * 0.2), h)).join('');
}
const eau = (k = 1, x = X, y = Y) => ellipse(x, y + 6, 114 * k, 101 * k, '#bfe0ee', 'opacity=".85"')
  + trait(`M${x - 60 * k} ${y - 30 * k}q30 -14 62 -4`, '#fff', 4, 'opacity=".7"') + trait(`M${x + 10 * k} ${y + 52 * k}q26 10 52 0`, '#fff', 4, 'opacity=".5"');
const mare = (c: string, rx = 112, ry = 99, x = X, y = Y + 6) => `<path d="${galet(x, y + 3, rx, ry, h, 14, 0.04)}" fill="${fonce(c, 0.2)}"/><path d="${galet(x, y, rx, ry, h, 14, 0.04)}" fill="${c}"/>`
  + reflet((g) => ellipse(x, y, rx, ry, g, 'opacity=".7"'));
const bulles = (liste: [number, number][], c = '#fff', x = X, y = Y) => liste.map(([a, b]) => ellipse(x + a, y + b, 8.5, 7, c, 'opacity=".8"')).join('');
const riz = (nb: number, x: number, y: number, rx: number, ry: number) => Array.from({ length: nb }, () => {
  const t = h() * 6.28; const k = Math.sqrt(h()); const px = x + Math.cos(t) * k * rx; const py = y + Math.sin(t) * k * ry;
  return ellipse(px, py, 5, 2.4, melange('#fffaf0', '#d9b98a', h() * 0.3), `transform="rotate(${Math.round(h() * 180)} ${n(px)} ${n(py)})"`);
}).join('');
const carotte = (x: number, y: number, long: number) => {
  const c = '#f08a24';
  const corps = `M${n(x - 11)} ${y}Q${n(x)} ${y - 9} ${n(x + 11)} ${y}L${n(x + 3)} ${y + long}Q${n(x)} ${y + long + 6} ${n(x - 3)} ${y + long}Z`;
  return `<path d="${corps}" fill="${OMBRE}" opacity=".2" transform="translate(3 5)"/>`
    + [-7, 0, 7].map((d) => trait(`M${n(x + d * 0.3)} ${y - 4}Q${n(x + d)} ${y - 16} ${n(x + d * 1.5)} ${y - 26}`, '#5c9b3a', 4)).join('')
    + `<path d="${corps}" fill="${c}" stroke="${fonce(c, 0.2)}"/>`
    + [0.22, 0.4, 0.62].map((k, i) => trait(`M${n(x - (i % 2 ? -1 : 8) * (1 - k))} ${n(y + long * k)}h${n(7 * (1 - k))}`, fonce(c, 0.25), 1.5, 'opacity=".7"')).join('');
};
const coquillette = (x: number, y: number) => {
  const c = melange('#f7d47c', h() > 0.5 ? '#ffffff' : '#d98a2a', h() * 0.2);
  const d = `M${n(x - 9)} ${n(y + 5)}A10 10 0 1 1 ${n(x + 9)} ${n(y + 5)}`;
  return `<g transform="rotate(${Math.round(h() * 360)} ${n(x)} ${n(y)})">${trait(d, OMBRE, 9, 'opacity=".16" transform="translate(1 3)"')}${trait(d, fonce(c, 0.18), 9.5)}${trait(d, c, 7.5)}${trait(d, '#fff', 2, 'opacity=".5" transform="translate(0 -1.5)"')}</g>`;
};
const boulette = (x: number, y: number, r: number, dore: number) => `${ombre(x, y, r)}<path d="${galet(x, y, r, r * 0.93, h, 10, 0.1)}" fill="${melange('#e08d45', '#9b4f17', dore)}"/><path d="${galet(x + 2, y + 4, r * 0.7, r * 0.5, h, 9, 0.16)}" fill="#8a4a1a" opacity=".3"/>`
  + Array.from({ length: 5 }, () => ellipse(x + (h() - 0.5) * r * 1.2, y + (h() - 0.5) * r * 1.1, 2.6, 1.8, h() > 0.5 ? '#f5a13a' : '#f7dca0')).join('') + eclat(x, y, r, 0.45);
/** Boulettes en rangées de six, comme sur la vraie plaque. */
const rangees = (nb: number, dore: number) => {
  const lignes = Math.ceil(Math.min(nb, 42) / 6);
  const pas = Math.min(44, 202 / Math.max(lignes - 1, 1));
  return Array.from({ length: Math.min(nb, 42) }, (_, i) => boulette(68 + (i % 6) * 53, 145 + (Math.floor(i / 6) - (lignes - 1) / 2) * Math.min(pas, 34), Math.min(18.5, lignes > 6 ? 15.5 : 18.5), dore)).join('');
};
const cuillere = () => `<g transform="rotate(-32 290 110)">${rect(250, 98, 170, 20, 9, '#c88f4c')}${ellipse(244, 108, 34, 22, '#d9a566')}</g>`;
const mousse = () => semer(15, 205, 92, 150, 54, 34, h).map(([x, y]) => {
  const k = 8 + h() * 17;
  return ellipse(x, y, k, k, '#fff', 'opacity=".78"') + ellipse(x, y, k, k, 'none', 'stroke="#9fd0e6" stroke-width="2"') + ellipse(x - k * 0.3, y - k * 0.35, k * 0.25, k * 0.18, '#fff');
}).join('');

export interface Details {
  nombre?: number; parts?: number; boites?: string[];
  /** Pour les gestes rédigés par le moteur : le genre du geste et les ingrédients du plat, dans l'ordre de la recette. */
  genre?: string; ingredients?: string[];
}

// ---------- Gestes rédigés par le moteur : un récipient par cuisson, les vrais morceaux du plat ----------
const plat = () => rect(36, 44, 336, 228, 26, OMBRE, 'opacity=".2"') + rect(30, 30, 340, 230, 26, '#e59a4c')
  + reflet((g) => rect(30, 30, 340, 230, 26, g)) + rect(46, 46, 308, 198, 16, '#c9772f') + rect(50, 50, 300, 190, 14, '#f3d3a2');
const poele = () => `<g transform="rotate(-22 ${X} ${Y})">${rect(X + 118, Y - 15, 140, 30, 14, OMBRE, 'opacity=".2"')}${rect(X + 116, Y - 18, 140, 28, 13, '#2d2f33')}</g>`
  + ellipse(X + 5, Y + 15, 136, 123, OMBRE, 'opacity=".2"') + ellipse(X, Y, 134, 121, '#3a3d42') + reflet((g) => ellipse(X, Y, 134, 121, g)) + ellipse(X, Y + 2, 118, 106, '#55595f');
const panierNoir = () => rect(X + 128, Y - 16, 90, 32, 12, '#2d2f33') + ellipse(X + 5, Y + 15, 140, 127, OMBRE, 'opacity=".2"') + ellipse(X, Y, 138, 125, '#2d2f33')
  + ellipse(X, Y + 3, 122, 110, '#45494f') + Array.from({ length: 70 }, (_, i) => { const t = i * 2.4; const k = Math.sqrt(i / 70) * 104; return ellipse(X + Math.cos(t) * k, Y + 3 + Math.sin(t) * k * 0.9, 3.4, 3, '#2a2c30'); }).join('');
const cuve = () => [-1, 1].map((s) => rect(X + s * 152 - 24, Y - 14, 48, 28, 12, '#2d2f33')).join('') + casserole(1.04, X, Y, false);
/** Ce qu'on reconnaît d'un plat : jusqu'à trois de ses ingrédients dessinables. */
function morceaux(ingredients: string[] = [], total = 24): Sac {
  const aspects = [...new Set(ingredients)].flatMap((i) => (ASPECTS[i] ? [ASPECTS[i]!] : [])).slice(0, 3);
  if (!aspects.length) return [[DE_CAROTTE, Math.round(total / 2)], [POMME, Math.round(total / 2)]];
  return aspects.map((a) => [a, Math.max(5, Math.round(total / aspects.length))]);
}
const RECIPIENT: Record<string, () => string> = {
  casserole: () => casserole() + eau(), four: plat, 'micro-ondes': verre, vapeur: panier, airfryer: panierNoir, autocuiseur: () => cuve() + eau(),
  poele, 'sans-cuisson': saladier,
};
function generique(genre: string, methode: string | undefined, ingredients: string[] | undefined): string | null {
  const sac = morceaux(ingredients);
  if (genre === 'couper') return planche() + etaler(sac, 250, 150, 17, 1.45, 186, 140) + couteau(318, 236, -18);
  if (genre === 'facon') return saladier() + jeter(sac, 100, 88, 15, 1.45) + cuillere();
  if (genre === 'remplir') return saladier() + mare(fonce(sac[0]![0][0], 0.05), 104, 92);
  if (genre !== 'lancer' && genre !== 'suite') return null;
  const m = methode ?? 'casserole';
  const fond = (RECIPIENT[m] ?? RECIPIENT.casserole!)();
  const rectangle = m === 'four' || m === 'micro-ondes';
  return fond + (rectangle ? etaler(sac, 250, 150, 16, 1.45) : jeter(sac, 96, 84, 16, 1.4));
}
/** Un légume qui n'est pas une carotte, à éplucher : ses morceaux sur la planche. */
const eplucherAutre = (ing: string, nombre = 10) => planche() + etaler([[ASPECTS[ing]!, Math.min(Math.max(nombre, 6), 18)]], 270, 160, 20, 1.5, 200, 145);

const D: Record<string, (d: Details) => string> = {
  'eplucher': ({ nombre = 6 }) => {
    const nb = Math.min(nombre, 16);
    const pas = Math.min(44, 300 / Math.max(nb - 1, 1));
    return planche() + Array.from({ length: nb }, (_, i) => carotte(X + (i - (nb - 1) / 2) * pas, 74 + (i % 2) * 8, 128 + (i * 37) % 26)).join('');
  },
  'viande': ({ parts = 1 }) => planche() + (parts > 1
    ? etaler([[CRU, 13]], 96, 120, 18, 1.35, 108, 150) + etaler([[CRU, 13]], 96, 120, 18, 1.35, 290, 150) + trait('M200 70V226', '#8d5f28', 4, 'stroke-dasharray="4 12" opacity=".8"')
    : etaler([[CRU, 16]], 170, 130, 18, 1.35, X, 150)),
  'laver': () => planche() + couteau(196, 176, -14) + mousse(),
  'etiquettes': () => [0, 1, 2, 3, 4, 5].map((i) => boite(24 + (i % 3) * 122, 22 + Math.floor(i / 3) * 132, 108, 116)).join(''),
  'pause': () => ellipse(205, 166, 140, 128, OMBRE, 'opacity=".2"') + ellipse(200, 152, 138, 126, '#fff') + reflet((g) => ellipse(200, 152, 138, 126, g)) + ellipse(200, 155, 104, 94, '#eceff0')
    + `<g transform="rotate(-20 200 150)">${rect(268, 136, 62, 34, 17, '#fff')}${rect(280, 146, 40, 14, 7, '#dfe4e6')}</g>` + ellipse(200, 150, 82, 75, '#fff') + reflet((g) => ellipse(200, 150, 82, 75, g))
    + ellipse(200, 152, 70, 63, '#6b3d1e') + ellipse(200, 152, 62, 55, '#a56a35') + '<path d="M200 190C150 158 168 122 192 130Q200 134 200 142Q200 134 208 130C232 122 250 158 200 190Z" fill="#f3dfc0"/>',
  'mixer': () => ellipse(X + 5, Y + 16, 130, 118, OMBRE, 'opacity=".2"') + ellipse(X, Y, 128, 116, '#eef3f1') + reflet((g) => ellipse(X, Y, 128, 116, g)) + mare('#f0a24c', 108, 94, X, Y + 5)
    + trait('M150 170q50 34 104 -4', '#fff', 5, 'opacity=".4"') + `<g transform="rotate(-38 ${X} ${Y})">${ellipse(X, Y + 6, 34, 30, '#b9c1c7')}${ellipse(X, Y + 6, 22, 19, '#8b949b')}${rect(X + 10, Y - 10, 150, 30, 13, '#cfd5da')}${rect(X + 110, Y - 19, 104, 48, 22, '#2d2f33')}</g>`,
  'fin': ({ boites = [] }) => {
    const nb = Math.min(boites.length, 28);
    const cols = nb > 21 ? 8 : 7;
    const lignes = Math.ceil(nb / cols);
    return boites.slice(0, nb).map((k, i) => {
      const x = 20 + (i % cols) * (371 / cols);
      const y = 150 - (lignes * 84) / 2 + Math.floor(i / cols) * 84;
      const l = 371 / cols - 7;
      return rect(x + 3, y + 7, l, 70, 9, OMBRE, 'opacity=".2"') + rect(x, y, l, 70, 9, k) + rect(x + 5, y + 5, l - 10, 60, 6, '#fff', 'opacity=".16"')
        + rect(x + 7, y + 26, l - 14, 18, 1.5, '#fff') + rect(x + 11, y + 31, (l - 22) * 0.85, 3.5, 1, '#141414') + rect(x + 11, y + 37, (l - 22) * 0.5, 3, 1, '#141414', 'opacity=".55"');
    }).join('');
  },
  // Boulettes de lentilles
  'boulettes-lentilles-corail-tomate/lentilles': () => casserole() + eau() + jeter([[LE, 46]], 96, 82, 15, 0.9),
  'boulettes-lentilles-corail-tomate/raper': () => saladier() + jeter([[RAPE, 62]], 92, 78, 17, 0.85),
  'boulettes-lentilles-corail-tomate/verser': () => saladier() + jeter([[RAPE, 58]], 96, 82, 17, 0.85) + mare('#ef9a55', 78, 62, X + 8, Y + 4) + jeter([[LE, 52]], 72, 56, 12, 0.8, X + 8),
  'boulettes-lentilles-corail-tomate/four': () => ellipse(X + 5, Y + 14, 128, 124, OMBRE, 'opacity=".22"') + ellipse(X, Y, 126, 122, '#2d2f33') + reflet((g) => ellipse(X, Y, 126, 122, g))
    + ellipse(X, Y, 88, 85, '#44484e') + reflet((g) => ellipse(X, Y, 88, 85, g)) + Array.from({ length: 11 }, (_, i) => {
      const t = ((-220 + i * 26) * Math.PI) / 180;
      return trait(`M${n(X + Math.cos(t) * 100)} ${n(Y + Math.sin(t) * 97)}L${n(X + Math.cos(t) * 112)} ${n(Y + Math.sin(t) * 109)}`, i === 7 ? '#ffc21a' : '#8f969c', i === 7 ? 8 : 4);
    }).join('') + `<g transform="rotate(52 ${X} ${Y})">${rect(X - 9, Y - 80, 18, 74, 9, '#fff')}</g>`,
  'boulettes-lentilles-corail-tomate/melanger': () => saladier() + mare('#e39a52', 112, 96) + jeter([[RAPE, 16], [LE, 20], [FLOCON, 15]], 88, 72, 14, 1.1),
  'boulettes-lentilles-corail-tomate/former': ({ nombre = 36 }) => plaque() + rangees(nombre, 0),
  'boulettes-lentilles-corail-tomate/eau': () => casserole(0.72, 112, 120, false) + eau(0.72, 112, 120) + bulles([[-30, -10], [12, 22], [34, -22], [-12, 40]], '#fff', 112, 122)
    + casserole(0.72, 288, 182, false) + mare('#d8492b', 80, 71, 288, 186),
  'boulettes-lentilles-corail-tomate/pates': () => casserole() + eau() + semer(38, X, Y + 6, 92, 78, 18, h).map(([x, y]) => coquillette(x, y)).join(''),
  'boulettes-lentilles-corail-tomate/sauce': () => casserole() + mare('#d8492b') + bulles([[-40, -20], [20, 30], [44, -18]], '#ef7a5c'),
  'boulettes-lentilles-corail-tomate/sortir': ({ nombre = 36 }) => plaque() + rangees(nombre, 0.45),
  'boulettes-lentilles-corail-tomate/egoutter': () => panier() + semer(46, X, Y + 4, 100, 86, 17, h).map(([x, y]) => coquillette(x, y)).join(''),
  // Carotte, poulet, riz
  'carotte-poulet-riz/rondelles': () => panier() + jeter([[ROND, 34]], 102, 88, 19, 1.35),
  'carotte-poulet-riz/vapeur': () => panier() + jeter([[ROND, 26], [CRU, 12]], 102, 88, 18, 1.35) + ellipse(325, 238, 66, 58, OMBRE, 'opacity=".2"') + ellipse(322, 230, 64, 56, '#fff')
    + ellipse(322, 233, 54, 46, '#dfe6e9') + riz(80, 322, 233, 46, 38),
  'carotte-poulet-riz/casserole/rondelles': () => casserole() + eau() + riz(110, X, Y + 6, 96, 82) + jeter([[ROND, 24]], 92, 78, 17, 1.5),
  'carotte-poulet-riz/casserole/poulet': () => casserole() + eau() + riz(120, X, Y + 6, 98, 84) + jeter([[ROND, 17], [CRU, 14]], 94, 80, 17, 1.35),
  'carotte-poulet-riz/casserole/verif': () => casserole() + riz(220, X, Y + 6, 104, 90) + jeter([[ROND, 17], [CUIT, 14]], 94, 80, 17, 1.35),
  // Curry
  'curry-coco-poulet-patate-douce/cubes': () => verre() + etaler([[PD, 26], [DE_CAROTTE, 10], [OIGNON, 7]], 250, 150, 15, 1.5),
  'curry-coco-poulet-patate-douce/suite': () => verre() + etaler([[PD, 20], [DE_CAROTTE, 7], [CRU, 13], [EP, 14]], 256, 156, 16, 1.4) + `<path d="${galet(250, 120, 52, 34, h, 9, 0.2)}" fill="#fffdf6" opacity=".92"/>`,
  'curry-coco-poulet-patate-douce/remuer': () => verre() + `<path d="${galet(200, 145, 140, 88, h, 14, 0.06)}" fill="#f3c76a"/>` + etaler([[PD, 18], [DE_CAROTTE, 7], [CUIT, 13], [EP, 12]], 240, 140, 16, 1.4) + cuillere(),
  'curry-coco-poulet-patate-douce/verif': () => verre() + `<path d="${galet(200, 145, 142, 90, h, 14, 0.06)}" fill="#f0bd58"/>` + etaler([[PD, 18], [DE_CAROTTE, 7], [CUIT, 14], [EP, 12]], 244, 142, 17, 1.4),
  'curry-coco-poulet-patate-douce/casserole/cubes': () => casserole() + eau() + jeter([[PD, 22], [DE_CAROTTE, 9], [OIGNON, 6]], 94, 80, 15, 1.35),
  'curry-coco-poulet-patate-douce/casserole/suite': () => casserole() + eau() + jeter([[PD, 16], [DE_CAROTTE, 6], [CRU, 11], [EP, 11]], 96, 82, 16, 1.3) + `<path d="${galet(236, 122, 40, 27, h, 9, 0.2)}" fill="#fffdf6" opacity=".92"/>`,
  'curry-coco-poulet-patate-douce/casserole/verif': () => casserole() + mare('#f0bd58') + jeter([[PD, 16], [DE_CAROTTE, 6], [CUIT, 12], [EP, 11]], 94, 80, 16, 1.3),
  // Compote
  'compote-pomme-carotte/rondelles': () => casserole() + eau() + jeter([[ROND, 40]], 92, 78, 15, 1.35),
  'compote-pomme-carotte/pommes': () => casserole() + eau() + jeter([[ROND, 22], [POMME, 34]], 96, 82, 16, 1.25),
  'compote-pomme-carotte/couper': () => casserole() + mare('#f5b65c') + jeter([[ROND, 18], [POMME, 26]], 92, 78, 16, 1.3),
};

const faits = new Map<string, string | null>();

/** Dessin d'un geste, ou null s'il n'en a pas. `methode` distingue une même étape au cuiseur et à la casserole. */
export function dessinDuGeste(cle: string, methode: string | undefined, details: Details): string | null {
  const [platDuGeste, id] = cle.split('/');
  // Les deux plaques d'une grande fournée partagent le dessin ; éplucher et couper la viande aussi.
  const nom = id?.replace(/-1$/, '');
  const autreLegume = platDuGeste === 'eplucher' && nom && nom !== 'carotte' && ASPECTS[nom];
  const dessiner: ((d: Details) => string | null) | undefined = autreLegume ? (d) => eplucherAutre(nom!, d.nombre)
    : (methode && D[`${platDuGeste}/${methode}/${nom}`]) || D[`${platDuGeste}/${nom}`] || D[platDuGeste!]
      || (details.genre ? (d) => generique(d.genre!, methode, d.ingredients) : undefined);
  if (!dessiner) return null;
  const memoire = `${cle}|${methode}|${JSON.stringify(details)}`;
  let svg = faits.get(memoire);
  if (svg === undefined) {
    h = alea([...cle].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 42));
    svg = dessiner(details);
    faits.set(memoire, svg);
  }
  return svg;
}
