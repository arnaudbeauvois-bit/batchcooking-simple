// Dessine chaque plat à partir de ses vrais ingrédients : la forme du plat (velouté, gratin, boulettes…)
// vient de son nom, les couleurs et les morceaux viennent de la liste d'ingrédients.
// Le dessin est en SVG, calculé dans le navigateur : rien à télécharger, et il ne ment pas sur le contenu.

import type { Catalogue, Recette } from '@batchcooking/engine';

// ---------- Outils ----------

type Hasard = () => number;
const graineDe = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
function alea(graine: number): Hasard {
  let a = graine;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Arrondi au dixième, pour des tracés compacts. */
const n = (x: number) => Math.round(x * 10) / 10;
const rvb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function melange(a: string, b: string, t: number): string {
  const [x, y] = [rvb(a), rvb(b)];
  return `#${x!.map((v, i) => Math.round(v + (y![i]! - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
const clair = (c: string, t = 0.3) => melange(c, '#fff6e0', t);
const fonce = (c: string, t = 0.25) => melange(c, '#3a1c08', t);
const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').toLowerCase();

// ---------- Ingrédients ----------

type Forme = 'rondelle' | 'demilune' | 'cube' | 'fleurette' | 'pois' | 'feuille' | 'baton' | 'lamelle' | 'flocon'
  | 'morceau' | 'emiette' | 'oeuf' | 'champignon' | 'haricot' | 'lentille' | 'rape' | 'quartier' | 'agrume' | 'mais'
  | 'anneau' | 'fraise' | 'kiwi';
/** Couleur de chair, forme du morceau, couleur de peau. */
type Aspect = [c: string, f: Forme, peau?: string];

const ASPECTS: Record<string, Aspect> = {
  carotte: ['#f08a24', 'rondelle'], panais: ['#f0dfae', 'rondelle'], navet: ['#f4ecdd', 'cube', '#c98fb5'],
  'celeri-rave': ['#efe3bd', 'cube'], betterave: ['#a3204f', 'cube'], topinambour: ['#ead7ac', 'rondelle'],
  potiron: ['#f2922b', 'cube'], butternut: ['#f4a53c', 'cube'], potimarron: ['#ec7a21', 'cube'],
  courgette: ['#dfe9a8', 'demilune', '#4c8a34'], concombre: ['#e3f0c4', 'rondelle', '#3f7d3a'],
  brocoli: ['#4f9a35', 'fleurette'], 'chou-fleur': ['#f6edd2', 'fleurette'], 'chou-vert': ['#8cbc55', 'feuille'],
  poireau: ['#b9d67a', 'anneau'], 'haricot-vert': ['#5c9b3a', 'baton'], asperge: ['#7fae45', 'baton'],
  'petits-pois': ['#79bd3c', 'pois'], epinards: ['#3f7f32', 'feuille'], blette: ['#4b8a3a', 'feuille'],
  tomate: ['#e0452c', 'quartier'], 'pulpe-tomate': ['#d8492b', 'cube'], poivron: ['#e23b2a', 'lamelle'],
  aubergine: ['#e7d3a4', 'demilune', '#4a2350'], fenouil: ['#e4efc2', 'lamelle'], champignon: ['#e8d3b0', 'champignon'],
  avocat: ['#b8cc5a', 'quartier', '#4d7a2c'], endive: ['#f1efbf', 'feuille'], mais: ['#fbcf3b', 'mais'],
  'pomme-de-terre': ['#f3d36f', 'cube'], 'patate-douce': ['#ef8a3a', 'cube'], chataigne: ['#c99a5e', 'pois'],
  poulet: ['#f0cf98', 'morceau'], dinde: ['#f1d4a4', 'morceau'], 'boeuf-hache': ['#8a4b2b', 'emiette'],
  veau: ['#d9a37c', 'morceau'], porc: ['#e2ae8b', 'morceau'], agneau: ['#a9653f', 'morceau'], jambon: ['#f3a9a2', 'cube'],
  saumon: ['#f58a63', 'flocon'], truite: ['#f29a78', 'flocon'], cabillaud: ['#faf3e4', 'flocon'], colin: ['#f8f0df', 'flocon'],
  merlu: ['#f9f1e1', 'flocon'], 'lieu-noir': ['#f1e7d4', 'flocon'], maquereau: ['#d9b892', 'flocon'], sardine: ['#c9ab88', 'flocon'],
  oeuf: ['#ffc531', 'oeuf'], 'lentilles-corail': ['#ef8f4a', 'lentille'], 'lentilles-vertes': ['#7b7a3e', 'lentille'],
  'pois-chiches': ['#e6bd74', 'pois'], 'haricots-blancs': ['#f5ead0', 'haricot'], 'haricots-rouges': ['#8e2c2c', 'haricot'],
  flageolets: ['#bcd08a', 'haricot'], 'pois-casses': ['#a3b84b', 'lentille'], tofu: ['#f7ecd0', 'cube'],
  'farine-pois-chiche': ['#eac77a', 'cube'], emmental: ['#fbd66b', 'rape'], comte: ['#f7cd62', 'rape'],
  mozzarella: ['#fffaf0', 'morceau'], ricotta: ['#fffaf0', 'morceau'], 'chevre-frais': ['#fffaf0', 'morceau'],
  pomme: ['#f7e7a6', 'quartier', '#c9332c'], poire: ['#f5ebb4', 'quartier', '#a9b63f'], banane: ['#fbe9a5', 'rondelle'],
  mangue: ['#ffb52e', 'cube'], abricot: ['#fba63a', 'quartier', '#e57f24'], peche: ['#ffc067', 'quartier', '#dd5a43'],
  prune: ['#c65b7c', 'quartier', '#5d2556'], fraise: ['#e8303a', 'fraise'], 'fruits-rouges': ['#b3213f', 'pois'],
  clementine: ['#ff9b25', 'agrume'], orange: ['#ff9320', 'agrume'], kiwi: ['#97c53d', 'kiwi'], melon: ['#ffad5c', 'cube'],
  ananas: ['#ffd84a', 'cube'], figue: ['#d0566a', 'quartier', '#4d2a52'], rhubarbe: ['#e0687d', 'baton'],
  pruneau: ['#4a2233', 'morceau'], 'abricot-sec': ['#e98a2b', 'morceau'], datte: ['#7a4222', 'morceau'],
  persil: ['#4f9a3a', 'feuille'], basilic: ['#3f8f3a', 'feuille'], menthe: ['#4fa35a', 'feuille'],
  ciboulette: ['#5ba043', 'baton'], aneth: ['#6aa845', 'feuille'],
};

// ---------- Morceaux ----------

const ellipse = (x: number, y: number, rx: number, ry: number, fill: string, plus = '') => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}" ${plus}/>`;
const rect = (x: number, y: number, l: number, ht: number, rx: number, fill: string, plus = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(l)}" height="${n(ht)}" rx="${n(rx)}" fill="${fill}" ${plus}/>`;
const trait = (d: string, c: string, l: number, plus = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${n(l)}" stroke-linecap="round" ${plus}/>`;
const OMBRE = '#3a1c08';
const ombre = (x: number, y: number, r: number) => ellipse(x + r * 0.1, y + r * 0.28, r * 1.02, r * 0.9, OMBRE, 'opacity=".2"');
const eclat = (x: number, y: number, r: number, o = 0.5) => ellipse(x - r * 0.3, y - r * 0.38, r * 0.32, r * 0.17, '#fff', `opacity="${o}" transform="rotate(-28 ${n(x - r * 0.3)} ${n(y - r * 0.38)})"`);

/** Contour irrégulier et arrondi, pour que rien n'ait l'air découpé à la règle. */
function galet(x: number, y: number, rx: number, ry: number, h: Hasard, bosses = 7, jeu = 0.16): string {
  const p = Array.from({ length: bosses }, (_, i) => {
    const t = (i / bosses) * Math.PI * 2;
    const k = 1 - jeu / 2 + h() * jeu;
    return [x + Math.cos(t) * rx * k, y + Math.sin(t) * ry * k] as const;
  });
  const milieu = (i: number) => { const [a, b] = [p[i % bosses]!, p[(i + 1) % bosses]!]; return `${n((a[0] + b[0]) / 2)} ${n((a[1] + b[1]) / 2)}`; };
  return `M${milieu(0)}${p.map((_, i) => `Q${n(p[(i + 1) % bosses]![0])} ${n(p[(i + 1) % bosses]![1])} ${milieu(i + 1)}`).join('')}Z`;
}

function morceau([chair, forme, peau]: Aspect, x: number, y: number, r: number, h: Hasard, dore = 0): string {
  const c = dore ? melange(chair, '#b9651d', dore) : melange(chair, h() > 0.5 ? '#ffffff' : '#7a3a10', h() * 0.1);
  const rot = Math.round(h() * 360);
  const tourne = (s: string, t = rot) => `<g transform="rotate(${t} ${n(x)} ${n(y)})">${s}</g>`;
  const bord = peau ?? fonce(c, 0.2);
  const pt = (dx: number, dy: number) => `${n(x + dx * r)} ${n(y + dy * r)}`;
  switch (forme) {
    case 'rondelle':
      return `${ombre(x, y, r)}<path d="${galet(x, y, r, r * 0.94, h, 9, 0.06)}" fill="${c}" stroke="${bord}" stroke-width="${n(r * (peau ? 0.2 : 0.1))}"/>`
        + ellipse(x, y, r * 0.5, r * 0.5, clair(c, 0.28)) + ellipse(x, y, r * 0.2, r * 0.2, melange(c, bord, 0.3), 'opacity=".5"') + eclat(x, y, r, 0.4);
    case 'demilune':
      return ombre(x, y, r) + tourne(`<path d="M${pt(-1, 0)}A${n(r)} ${n(r)} 0 0 1 ${pt(1, 0)}Z" fill="${c}" stroke="${bord}" stroke-width="${n(r * 0.2)}" stroke-linejoin="round"/>`
        + `<path d="M${pt(-0.45, -0.2)}A${n(r * 0.5)} ${n(r * 0.5)} 0 0 1 ${pt(0.45, -0.2)}" fill="none" stroke="${fonce(c, 0.14)}" stroke-width="${n(r * 0.1)}" stroke-dasharray="${n(r * 0.14)} ${n(r * 0.16)}"/>`);
    case 'cube':
      return ombre(x, y, r * 0.95) + tourne(rect(x - r * 0.8, y - r * 0.75, r * 1.6, r * 1.5, r * 0.34, fonce(c, 0.2))
        + rect(x - r * 0.8, y - r * 0.85, r * 1.45, r * 1.3, r * 0.32, c, peau ? `stroke="${peau}" stroke-width="${n(r * 0.1)}"` : '')
        + rect(x - r * 0.58, y - r * 0.66, r * 0.8, r * 0.3, r * 0.15, '#fff', 'opacity=".35"'));
    case 'fleurette': {
      let s = `<path d="M${pt(-0.25, 0.2)}L${pt(-0.18, 1.05)}Q${pt(0, 1.2)} ${pt(0.22, 1.02)}L${pt(0.28, 0.2)}Z" fill="${clair(c, 0.45)}"/>`;
      for (let i = 0; i < 9; i++) {
        const t = (i / 8) * Math.PI * 2; const k = i === 8 ? 0 : 0.58;
        s += ellipse(x + Math.cos(t) * r * k, y - r * 0.15 + Math.sin(t) * r * k * 0.72, r * (0.36 + h() * 0.1), r * 0.38, melange(c, i % 2 ? '#1c3a10' : '#f4ffd0', 0.1 + h() * 0.14));
      }
      for (let i = 0; i < 9; i++) s += ellipse(x + (h() - 0.5) * r * 1.4, y - r * 0.25 + (h() - 0.5) * r * 0.9, r * 0.08, r * 0.08, clair(c, 0.55), 'opacity=".8"');
      return ombre(x, y + r * 0.2, r) + tourne(s, Math.round((h() - 0.5) * 120));
    }
    case 'pois':
      return ombre(x, y, r * 0.62) + ellipse(x, y, r * 0.62, r * 0.6, c, `stroke="${fonce(c, 0.22)}" stroke-opacity=".55"`) + eclat(x, y, r * 0.62, 0.75);
    case 'feuille': {
      const d = `M${pt(-1, 0)}Q${pt(-0.2, -0.85)} ${pt(1.1, 0)}Q${pt(-0.1, 0.78)} ${pt(-1, 0)}Z`;
      return tourne(`<path d="${d}" fill="${OMBRE}" opacity=".16" transform="translate(1 3)"/><path d="${d}" fill="${c}"/>${trait(`M${pt(-0.9, 0)}Q${pt(0, -0.12)} ${pt(1, 0)}`, clair(c, 0.5), 1.2, 'opacity=".8"')}`);
    }
    case 'baton':
      return tourne(rect(x - r * 1.5, y - r * 0.18, r * 3, r * 0.5, r * 0.25, OMBRE, 'opacity=".18"') + rect(x - r * 1.5, y - r * 0.27, r * 3, r * 0.5, r * 0.25, c)
        + rect(x - r * 1.25, y - r * 0.2, r * 2.2, r * 0.12, r * 0.06, '#fff', 'opacity=".4"'));
    case 'lamelle': {
      const d = `M${pt(-1.1, 0.3)}Q${pt(0, -0.8)} ${pt(1.1, 0.25)}`;
      return tourne(trait(d, OMBRE, r * 0.46, 'opacity=".18" transform="translate(1 3)"') + trait(d, c, r * 0.46) + trait(d, clair(c, 0.55), r * 0.12, `opacity=".7" transform="translate(0 ${n(-r * 0.09)})"`));
    }
    case 'flocon':
      return ombre(x, y, r) + tourne(`<path d="${galet(x, y, r * 1.15, r * 0.72, h, 8, 0.2)}" fill="${c}" stroke="${fonce(c, 0.14)}"/>`
        + [-0.5, 0, 0.5].map((i) => trait(`M${pt(i - 0.15, -0.5)}Q${pt(i + 0.28, 0)} ${pt(i - 0.15, 0.5)}`, clair(c, 0.6), r * 0.1, 'opacity=".85"')).join(''));
    case 'morceau':
      return ombre(x, y, r * 0.95) + tourne(`<path d="${galet(x, y, r, r * 0.78, h, 7, 0.26)}" fill="${c}" stroke="${fonce(c, 0.28)}" stroke-width="1.2"/>`
        + `<path d="${galet(x + r * 0.1, y + r * 0.12, r * 0.62, r * 0.4, h, 6, 0.3)}" fill="${melange(c, '#a65a1e', 0.35)}" opacity=".5"/>`) + eclat(x, y, r, 0.45);
    case 'emiette':
      return Array.from({ length: 6 }, (_, i) => {
        const px = x + (h() - 0.5) * r * 1.8; const py = y + (h() - 0.5) * r * 1.4; const k = r * (0.28 + h() * 0.2);
        return `${ombre(px, py, k)}<path d="${galet(px, py, k, k * 0.85, h, 6, 0.35)}" fill="${melange(c, i % 2 ? '#5a2a14' : '#c98a5a', h() * 0.35)}"/>`;
      }).join('');
    case 'oeuf':
      return ombre(x, y, r * 1.15) + tourne(ellipse(x, y, r * 1.25, r, '#fffdf6', 'stroke="#ece0c4" stroke-width="1.2"')
        + ellipse(x + r * 0.1, y, r * 0.58, r * 0.58, c, 'stroke="#eb9a12" stroke-opacity=".6" stroke-width="1.2"')) + eclat(x + r * 0.2, y + r * 0.1, r * 0.6, 0.6);
    case 'champignon':
      return ombre(x, y, r) + tourne(`<path d="M${pt(-1, 0)}Q${pt(-0.9, -0.95)} ${pt(0, -0.95)}Q${pt(0.9, -0.95)} ${pt(1, 0)}Q${pt(0.6, 0.2)} ${pt(0.28, 0.1)}L${pt(0.3, 0.8)}Q${pt(0, 1)} ${pt(-0.3, 0.8)}L${pt(-0.28, 0.1)}Q${pt(-0.6, 0.2)} ${pt(-1, 0)}Z" fill="${clair(c, 0.35)}" stroke="${fonce(c, 0.35)}" stroke-width="1.6"/>`
        + trait(`M${pt(-0.65, -0.1)}Q${pt(0, -0.4)} ${pt(0.65, -0.1)}`, fonce(c, 0.45), r * 0.14, 'opacity=".6"'));
    case 'haricot':
      return ombre(x, y, r * 0.75) + tourne(`<path d="M${pt(-0.8, 0.15)}Q${pt(-0.85, -0.55)} ${pt(-0.1, -0.5)}Q${pt(0.8, -0.55)} ${pt(0.8, 0.1)}Q${pt(0.75, 0.55)} ${pt(0.3, 0.35)}Q${pt(0, 0.12)} ${pt(-0.3, 0.38)}Q${pt(-0.72, 0.58)} ${pt(-0.8, 0.15)}Z" fill="${c}" stroke="${fonce(c, 0.25)}"/>`) + eclat(x, y, r * 0.8, 0.6);
    case 'lentille':
      return Array.from({ length: 6 }, () => ellipse(x + (h() - 0.5) * r * 2, y + (h() - 0.5) * r * 1.8, r * 0.28, r * 0.22, melange(c, h() > 0.5 ? '#fff2cc' : '#5a2a08', h() * 0.22), `stroke="${fonce(c, 0.3)}" stroke-width=".7"`)).join('');
    case 'rape':
      return Array.from({ length: 5 }, () => {
        const px = x + (h() - 0.5) * r * 2.2; const py = y + (h() - 0.5) * r * 1.8; const t = h() * Math.PI;
        return trait(`M${n(px)} ${n(py)}q${n(Math.cos(t) * r * 0.5)} ${n(Math.sin(t) * r * 0.5 - 3)} ${n(Math.cos(t) * r * 1.1)} ${n(Math.sin(t) * r)}`, melange(c, '#e08a1e', h() * 0.4), 2.6);
      }).join('');
    case 'quartier':
      return ombre(x, y, r * 0.9) + tourne(`<path d="M${pt(-1.15, -0.1)}Q${pt(0, 1.25)} ${pt(1.15, -0.1)}Q${pt(0, 0.1)} ${pt(-1.15, -0.1)}Z" fill="${c}"/>`
        + trait(`M${pt(-1.15, -0.1)}Q${pt(0, 1.25)} ${pt(1.15, -0.1)}`, bord, r * 0.17) + trait(`M${pt(-0.6, 0.16)}Q${pt(0, 0.42)} ${pt(0.6, 0.16)}`, '#fff', r * 0.1, 'opacity=".5"'));
    case 'agrume': {
      let s = `<path d="M${pt(-1, 0)}A${n(r)} ${n(r)} 0 0 1 ${pt(1, 0)}Z" fill="${clair(c, 0.5)}" stroke="${c}" stroke-width="${n(r * 0.14)}"/>`;
      for (let i = 0; i < 4; i++) {
        const t0 = Math.PI + (i * Math.PI) / 4 + 0.08; const t1 = t0 + Math.PI / 4 - 0.16;
        s += `<path d="M${pt(0, -0.08)}L${pt(Math.cos(t0) * 0.82, Math.sin(t0) * 0.82)}L${pt(Math.cos(t1) * 0.82, Math.sin(t1) * 0.82)}Z" fill="${c}"/>`;
      }
      return ombre(x, y, r * 0.9) + tourne(s);
    }
    case 'mais':
      return ombre(x, y, r * 0.45) + tourne(rect(x - r * 0.42, y - r * 0.36, r * 0.84, r * 0.72, r * 0.28, c, `stroke="${fonce(c, 0.2)}" stroke-width=".9"`)) + eclat(x, y, r * 0.5, 0.7);
    case 'anneau':
      return ombre(x, y, r * 0.85) + ellipse(x, y, r * 0.8, r * 0.8, clair(c, 0.6), `stroke="${c}" stroke-width="${n(r * 0.2)}"`)
        + ellipse(x, y, r * 0.45, r * 0.45, 'none', `stroke="${c}" stroke-width="${n(r * 0.13)}" opacity=".8"`) + ellipse(x, y, r * 0.17, r * 0.17, c, 'opacity=".7"');
    case 'fraise':
      return ombre(x, y, r * 0.9) + tourne(`<path d="M${pt(-0.85, -0.45)}Q${pt(0, -1.05)} ${pt(0.85, -0.45)}Q${pt(0.7, 0.6)} ${pt(0, 1.1)}Q${pt(-0.7, 0.6)} ${pt(-0.85, -0.45)}Z" fill="${c}"/><path d="M${pt(-0.45, -0.35)}Q${pt(0, -0.6)} ${pt(0.45, -0.35)}Q${pt(0.3, 0.4)} ${pt(0, 0.7)}Q${pt(-0.3, 0.4)} ${pt(-0.45, -0.35)}Z" fill="#ffb3a8" opacity=".6"/>`
        + Array.from({ length: 6 }, () => ellipse(x + (h() - 0.5) * r * 1.1, y + (h() - 0.4) * r, 1, 1.7, '#ffe08a')).join(''));
    case 'kiwi':
      return ombre(x, y, r) + ellipse(x, y, r, r, c, 'stroke="#7d9a3a" stroke-width="2"') + ellipse(x, y, r * 0.3, r * 0.24, '#f2f5cf')
        + Array.from({ length: 14 }, (_, i) => { const t = (i / 14) * Math.PI * 2; return ellipse(x + Math.cos(t) * r * 0.46, y + Math.sin(t) * r * 0.46, 1.4, 1.4, '#26300f'); }).join('');
  }
}

/** Positions bien réparties dans une ellipse, du fond vers l'avant. */
function semer(nb: number, cx: number, cy: number, rx: number, ry: number, ecart: number, h: Hasard): [number, number][] {
  const pts: [number, number][] = [];
  for (let essais = 0; pts.length < nb && essais < nb * 40; essais++) {
    const t = h() * Math.PI * 2; const k = Math.sqrt(h());
    const p: [number, number] = [cx + Math.cos(t) * k * rx, cy + Math.sin(t) * k * ry];
    const mini = ecart * (1 - Math.min(0.5, essais / (nb * 60)));
    if (pts.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > mini)) pts.push(p);
  }
  return pts.sort((a, b) => a[1] - b[1]);
}

// ---------- Formes de plats ----------

type Format = 'veloute' | 'puree' | 'cremeux' | 'verre' | 'gratin' | 'crumble' | 'boulettes' | 'galettes' | 'batonnets'
  | 'muffins' | 'cake' | 'pates' | 'grains' | 'sauce' | 'tarte' | 'tartines' | 'biscuits' | 'fruits' | 'assiette' | 'roules';

const FORMATS: [RegExp, Format][] = [
  [/smoothie/, 'verre'],
  [/velout|soupe|minestrone|chaudree|bouillabaisse|waterzooi|potage/, 'veloute'],
  [/crumble/, 'crumble'],
  [/muffin|mug cake|mini-cake|^moelleux|^fondant/, 'muffins'],
  [/\bcakes?\b|pains? de (viande|poisson|lentilles)|terrine/, 'cake'],
  [/gratin|lasagne|moussaka|parmentier|\btian\b|clafoutis|brandade|souffle|farci|dauphinois|pastitsio/, 'gratin'],
  [/\bboulette|kefta|falafel|croquette|arancini|quenelle|acras|polpette/, 'boulettes'],
  [/gnocchi/, 'pates'],
  [/riz (saute|facon)|timbale|poelee de quinoa/, 'grains'],
  [/wrap|quesadilla|\broule|cannelloni|burrito|enchilada/, 'roules'],
  [/galette|pancake|crepe|rosti|steak|palet|socca|okonomiyaki|farcou|beignet|cordon|blini|pizza/, 'galettes'],
  [/nugget|batonnet|\bfrites?\b|panisse|\bpanes?\b|fish and chips/, 'batonnets'],
  [/quiche|frittata|tortilla|omelette|\bflans?\b|tarte/, 'tarte'],
  [/tartine|pain perdu|mouillette|croque/, 'tartines'],
  [/biscuit|barres|bouchee|cookie/, 'biscuits'],
  [/salade de fruits|^(pommes|poires|peches|bananes|prunes|figues).*(roti|poche|four)/, 'fruits'],
  [/^creme |yaourt|fromage blanc|riz au lait|semoule au lait|porridge/, 'cremeux'],
  [/compote|coulis/, 'puree'],
  [/houmous|caviar|ecrase|mousseline/, 'puree'],
  [/pates|coquillettes|macaroni|bolognaise|spatzle/, 'pates'],
  [/risotto|paella|pilaf|couscous|taboule|cantonais|riz saute|fried rice|bowl/, 'grains'],
  [/curry|dahl|dhal|mijote|tajine|blanquette|navarin|goulash|ragout|chili|mafe|colombo|daube|potee|pot-au-feu|basquaise|yassa|osso|caponata|ratatouille|fricassee|chakchouka|sauce|cassoulet|strogonoff|harira|bortsch/, 'sauce'],
  [/puree|florentine/, 'puree'],
];

/** Formes réservées aux desserts et goûters : un plat « au yaourt » n'est pas un yaourt. */
const SUCRES = new Set<Format>(['cremeux', 'fruits', 'biscuits', 'verre', 'muffins']);

export function formatDuPlat(recette: Recette): Format {
  const nom = sansAccents(recette.nom);
  const sale = recette.type === 'dejeuner' && !/muffin/.test(nom);
  return FORMATS.find(([re, f]) => re.test(nom) && !(sale && SUCRES.has(f)))?.[1] ?? 'assiette';
}

const TABLES = ['#f3e3cb', '#e6ecdf', '#f6dfd2', '#e1eaee', '#f4e7c8', '#ecdfe6'];
const VAISSELLES = ['#ffffff', '#f7f3ea', '#dfe9ea', '#f3e4d4', '#e7ecd9'];
/** Centre de l'assiette dans le dessin de 400 × 300. */
const CX = 200;
const CY = 152;

const dejaDessines = new Map<string, string>();
/** Illustration mise en mémoire : le même plat donne toujours le même dessin. */
export function illustrationDe(recette: Recette, catalogue: Catalogue): string {
  let svg = dejaDessines.get(recette.id);
  if (!svg) dejaDessines.set(recette.id, svg = dessiner(recette, catalogue));
  return svg;
}

/** Contenu SVG (viewBox 0 0 400 300) de l'illustration d'un plat. */
export function dessiner(recette: Recette, catalogue: Catalogue): string {
  const h = alea(graineDe(recette.id));
  const nom = sansAccents(recette.nom);
  const format = formatDuPlat(recette);
  const ings = recette.ingredients.map((l) => ({ ...l, ing: catalogue.ingredients.get(l.id) })).filter((l) => l.ing);
  const a = (...ids: string[]) => ings.some((l) => ids.includes(l.id));
  // L'œuf n'est dessiné que s'il se voit dans l'assiette ; ailleurs, il sert de liant.
  const oeufVisible = recette.type === 'dejeuner' && /oeufs? (durs?|bien pris|mimosa)|mimosa|flamande|florentine|polonaise|cantonais|chakchouka|cocotte|oeufs/.test(nom);
  const vus = ings.filter((l) => ASPECTS[l.id] && (l.id !== 'oeuf' || oeufVisible)).sort((p, q) => q.g - p.g)
    .map((l) => ({ id: l.id, g: l.g, cat: l.ing!.categorie, famille: l.ing!.famille, aspect: ASPECTS[l.id]! }));
  const garnis = vus.filter((l) => l.g >= 3 && l.famille !== 'herbe' && l.aspect[1] !== 'rape' && l.cat !== 'laitage');
  const herbe = vus.find((l) => l.famille === 'herbe')?.aspect;
  const fromage = vus.find((l) => l.aspect[1] === 'rape')?.aspect;
  const lait = a('lait', 'creme-fraiche', 'yaourt', 'fromage-blanc', 'lait-coco', 'ricotta');

  // Couleur du mélange, pondérée par les quantités ; les ingrédients très colorants l'emportent, comme en casserole.
  const principaux = (garnis.length ? garnis : vus).slice(0, 3);
  let teinte = principaux[0]?.aspect[0] ?? '#f1dca8';
  if (principaux[0]?.cat === 'fruit' && principaux[0].aspect[2]) teinte = melange(teinte, principaux[0].aspect[2], 0.16);
  let poids = principaux[0]?.g ?? 1;
  for (const l of principaux.slice(1)) { poids += l.g; teinte = melange(teinte, l.aspect[0], (l.g / poids) * 0.75); }
  for (const id of ['betterave', 'epinards', 'fruits-rouges', 'fraise']) if (a(id)) teinte = melange(teinte, ASPECTS[id]![0], 0.55);
  if (a('pulpe-tomate')) teinte = melange(teinte, '#d8492b', 0.5);
  if (a('curcuma')) teinte = melange(teinte, '#f2b21d', 0.35);
  if (a('cacao')) teinte = '#5d3320';
  const sauce = a('pulpe-tomate', 'tomate') ? '#d6502e' : a('curcuma') ? '#efb236'
    : lait ? melange(teinte, '#fff3d9', 0.6) : melange(teinte, '#b5702c', 0.35);

  const uid = `d${graineDe(recette.id).toString(36)}`;
  const vaisselle = VAISSELLES[Math.floor(h() * VAISSELLES.length)]!;
  const modele = (f: string, opacite = 1) => f.replace('/>', `fill="url(#${uid})" opacity="${opacite}"/>`);

  // ---------- Décor ----------
  const cote = h() > 0.5 ? 250 : -60;
  const decor = `<defs><radialGradient id="${uid}" cx=".32" cy=".22" r=".95"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".45" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="${OMBRE}" stop-opacity=".26"/></radialGradient></defs>`
    + rect(0, 0, 400, 300, 0, TABLES[graineDe(recette.nom) % TABLES.length]!)
    + `<g transform="rotate(${h() > 0.5 ? 24 : -24} 200 150)" opacity=".75">${rect(cote, -120, 210, 560, 0, '#fffaf2')}${[16, 30, 164, 178].map((d) => rect(cote + d, -120, 6, 560, 0, melange(teinte, '#ffffff', 0.35))).join('')}</g>`;

  const assiette = (creux = false) => ellipse(CX + 5, CY + 16, 152, 139, OMBRE, 'opacity=".2"') + ellipse(CX, CY, 150, 136, vaisselle)
    + modele(`<ellipse cx="${CX}" cy="${CY}" rx="150" ry="136" />`)
    + ellipse(CX, CY + 2, creux ? 130 : 122, creux ? 117 : 109, fonce(vaisselle, creux ? 0.16 : 0.07))
    + ellipse(CX, CY + (creux ? 5 : 3), creux ? 127 : 120, creux ? 113 : 107, creux ? fonce(vaisselle, 0.06) : vaisselle);

  // ---------- Éléments de composition ----------
  type Garni = (typeof garnis)[number];
  const parsemer = (nb: number, rx: number, ry: number, taille: number, liste: Garni[] = garnis, dore = 0) => {
    if (!liste.length) return '';
    // La protéine, minoritaire en poids, reste bien visible.
    const part = (l: Garni) => Math.sqrt(l.g) * (l.cat === 'proteine' ? 1.7 : 1);
    const total = liste.reduce((s, l) => s + part(l), 0);
    const sac = liste.flatMap((l) => Array.from({ length: Math.max(2, Math.round((part(l) / total) * nb)) }, () => l));
    for (let i = sac.length - 1; i > 0; i--) { const j = Math.floor(h() * (i + 1)); [sac[i], sac[j]] = [sac[j]!, sac[i]!]; }
    return semer(sac.length, CX, CY, rx, ry, taille * 1.45, h).map(([x, y], i) => morceau(sac[i]!.aspect, x, y, taille * (0.85 + h() * 0.3), h, dore)).join('');
  };
  const finir = (nb = 6, rx = 85, ry = 72) => (fromage ? semer(5, CX, CY, rx, ry, 30, h).map(([x, y]) => morceau(fromage, x, y, 11, h)).join('') : '')
    + (herbe ? semer(nb, CX, CY, rx, ry, 26, h).map(([x, y]) => morceau(herbe, x, y, herbe[1] === 'baton' ? 5 : 9, h)).join('') : '');
  const nappe = (c: string, rx = 118, ry = 104) => `<path d="${galet(CX, CY + 4, rx, ry, h, 13, 0.05)}" fill="${fonce(c, 0.22)}"/><path d="${galet(CX, CY, rx - 2, ry - 2, h, 13, 0.05)}" fill="${c}"/>`
    + modele(`<ellipse cx="${CX}" cy="${CY}" rx="${rx - 4}" ry="${ry - 4}" />`, 0.8);
  const flaque = (c: string, rx: number, ry: number, dx = 0, dy = 0) => `<path d="${galet(CX + dx, CY + dy + 3, rx + 2, ry + 2, h, 12, 0.14)}" fill="${fonce(c, 0.15)}"/><path d="${galet(CX + dx, CY + dy, rx, ry, h, 12, 0.14)}" fill="${c}"/>`;
  const grains = (c: string, nb: number, long = 5.5) => {
    let s = nappe(fonce(c, 0.07), 114, 100);
    for (let i = 0; i < nb; i++) {
      const t = h() * Math.PI * 2; const k = Math.sqrt(h()); const x = n(CX + Math.cos(t) * k * 110); const y = n(CY + Math.sin(t) * k * 96);
      s += ellipse(x, y, long, Math.min(long, 2.7), melange(c, h() > 0.45 ? '#ffffff' : '#a5702c', h() * 0.24), `transform="rotate(${Math.round(h() * 180)} ${x} ${y})"`);
    }
    return s;
  };
  const spirale = (c: string, larg = 9) => {
    let d = `M${CX} ${CY}`;
    for (let i = 1; i <= 46; i++) { const t = i * 0.36; const k = i / 46; d += `L${n(CX + Math.cos(t) * k * 92)} ${n(CY + Math.sin(t) * k * 80)}`; }
    return trait(d, fonce(c, 0.17), larg, 'stroke-linejoin="round" opacity=".5" transform="translate(0 3)"') + trait(d, clair(c, 0.42), larg * 0.6, 'stroke-linejoin="round" opacity=".75"');
  };
  const coquillettes = (nb: number, c = '#f7d47c') => semer(nb, CX, CY, 102, 88, 17, h).map(([x, y]) => {
    const k = melange(c, h() > 0.5 ? '#ffffff' : '#d98a2a', h() * 0.22);
    const d = `M${n(x - 9)} ${n(y + 5)}A10 10 0 1 1 ${n(x + 9)} ${n(y + 5)}`;
    return `<g transform="rotate(${Math.round(h() * 360)} ${n(x)} ${n(y)})">${trait(d, OMBRE, 9, 'opacity=".16" transform="translate(1 3)"')}${trait(d, fonce(k, 0.18), 9.5)}${trait(d, k, 7.5)}${trait(d, '#fff', 2, 'opacity=".5" transform="translate(0 -1.5)"')}</g>`;
  }).join('');
  const gnocchis = (nb: number, c: string) => semer(nb, CX, CY, 92, 78, 25, h).map(([x, y]) => `<g transform="rotate(${Math.round(h() * 180)} ${n(x)} ${n(y)})">${ellipse(x + 1, y + 4, 15, 10, OMBRE, 'opacity=".2"')}${ellipse(x, y, 15, 10, c, `stroke="${fonce(c, 0.2)}"`)}${[-7, -2, 3, 8].map((d) => trait(`M${n(x + d)} ${n(y - 6)}Q${n(x + d + 2)} ${n(y)} ${n(x + d)} ${n(y + 6)}`, fonce(c, 0.2), 1.3, 'opacity=".6"')).join('')}${eclat(x, y, 13, 0.6)}</g>`).join('');
  /** Lit de céréales correspondant au féculent du plat. */
  const feculent = () => {
    if (a('riz')) return grains('#fdf6e3', 190);
    if (a('quinoa')) return grains('#efdcae', 210, 2.8);
    if (a('semoule')) return grains('#f6d98a', 230, 2.6);
    if (a('boulgour')) return grains('#d9ab64', 210, 3.2);
    if (a('polenta')) return nappe('#f8cf5a') + spirale('#f8cf5a', 7);
    if (a('pates', 'petites-pates', 'lasagnes')) return coquillettes(36);
    return '';
  };
  /** Disque doré et irrégulier : galette, biscuit, dessus de muffin. */
  const croute = (x: number, y: number, rx: number, ry: number, c: string) => {
    let s = `${ellipse(x + 1, y + 7, rx, ry, OMBRE, 'opacity=".22"')}<path d="${galet(x, y + 3, rx, ry, h, 12, 0.08)}" fill="${melange(c, '#8d4a14', 0.55)}"/><path d="${galet(x, y, rx - 1, ry - 1, h, 12, 0.08)}" fill="${melange(c, '#d98a2e', 0.42)}"/><path d="${galet(x, y - 1, rx * 0.8, ry * 0.78, h, 10, 0.12)}" fill="${melange(c, '#f0b04a', 0.3)}"/>`;
    for (let i = 0; i < 9; i++) { const t = h() * 6.28; const k = Math.sqrt(h()) * 0.75; s += ellipse(x + Math.cos(t) * k * rx, y + Math.sin(t) * k * ry, 2.5 + h() * 4, 1.8 + h() * 2.6, '#a3561a', `opacity="${n(0.25 + h() * 0.35)}"`); }
    return s + eclat(x, y, rx * 0.85, 0.3);
  };
  /** Petits éclats d'ingrédients pris dans une pâte. */
  const confettis = (x: number, y: number, rx: number, ry: number, nb = 7) => {
    const liste = garnis.filter((l) => l.id !== 'oeuf').slice(0, 4);
    return liste.flatMap((l) => Array.from({ length: Math.ceil(nb / liste.length) }, () => {
      const t = h() * 6.28; const k = Math.sqrt(h()) * 0.66; const c = l.aspect[1] === 'demilune' ? l.aspect[2]! : l.aspect[0];
      return `<path d="${galet(x + Math.cos(t) * k * rx, y + Math.sin(t) * k * ry, 4.6, 3.4, h, 6, 0.3)}" fill="${c}" stroke="${fonce(c, 0.25)}" stroke-width=".6"/>`;
    })).join('');
  };
  const sansProteine = garnis.filter((l) => l.cat !== 'proteine');
  const proteine = garnis.find((l) => l.cat === 'proteine' && l.id !== 'oeuf')?.aspect[0] ?? teinte;

  let plat = '';
  switch (format) {
    case 'veloute': {
      const entiers = !/velout/.test(nom);
      plat = assiette(true) + nappe(melange(teinte, '#fff2d8', lait ? 0.28 : 0.1), 122, 108)
        + trait(`M${CX - 62} ${CY + 14}C${CX - 50} ${CY - 46} ${CX + 24} ${CY - 60} ${CX + 48} ${CY - 18}S${CX + 4} ${CY + 46} ${CX - 22} ${CY + 14}S${CX + 12} ${CY - 22} ${CX + 20} ${CY}`, '#fffaf0', 7, 'opacity=".8"')
        + (entiers ? parsemer(26, 92, 78, 12) : parsemer(9, 58, 48, 11)) + finir(7, 70, 58);
      break;
    }
    case 'puree':
      plat = assiette(true) + nappe(teinte, 116, 102) + spirale(teinte, 13) + parsemer(recette.type === 'dejeuner' ? 13 : 9, 56, 46, 12) + finir(5, 60, 50);
      break;
    case 'cremeux': {
      const base = a('flocons-avoine') ? '#f1dfba' : a('cacao') ? '#7a4a30' : melange('#fffaf0', teinte, /^creme/.test(nom) ? 0.4 : 0.08);
      plat = assiette(true) + (a('riz') ? grains('#fffaf0', 170) : nappe(base) + spirale(base, 9))
        + `<path d="${galet(CX + 8, CY + 4, 62, 48, h, 9, 0.22)}" fill="${teinte}" opacity=".82"/>` + parsemer(13, 58, 46, 13) + finir(4, 60, 50);
      break;
    }
    case 'verre':
      plat = ellipse(206, 272, 92, 16, OMBRE, 'opacity=".22"') + `<path d="M128 40L146 258Q200 276 254 258L272 40Z" fill="#fff" opacity=".55"/><path d="M135 84L149 254Q200 270 251 254L265 84Q200 98 135 84Z" fill="${teinte}"/>`
        + `<path d="M135 84Q200 98 265 84Q200 68 135 84Z" fill="${clair(teinte, 0.5)}"/>${trait('M152 100L162 244', '#fff', 9, 'opacity=".4"')}<path d="M128 40Q200 56 272 40Q200 24 128 40Z" fill="#fff" opacity=".5"/>`
        + trait('M222 92L258 -10', melange(teinte, '#ffffff', 0.5), 11) + trait('M222 92L258 -10', '#fff', 11, 'stroke-dasharray="1 20" opacity=".8"')
        + garnis.slice(0, 3).map((l, i) => morceau(l.aspect, [72, 330, 342][i]!, [222, 232, 150][i]!, 26, h) + morceau(l.aspect, [106, 300, 320][i]!, [256, 262, 190][i]!, 21, h)).join('');
      break;
    case 'gratin': case 'crumble': {
      const c = format === 'crumble' ? '#e3a95c' : melange(teinte, '#f8cc62', 0.6);
      plat = rect(42, 36, 322, 246, 58, OMBRE, 'opacity=".22"') + rect(36, 24, 328, 248, 58, vaisselle === '#ffffff' ? '#c9563c' : vaisselle)
        + modele('<rect x="36" y="24" width="328" height="248" rx="58" />') + rect(54, 42, 292, 212, 44, fonce(c, 0.35)) + rect(56, 46, 288, 206, 43, c);
      for (let i = 0; i < (format === 'crumble' ? 95 : 46); i++) {
        const x = 78 + h() * 244; const y = 64 + h() * 170; const k = format === 'crumble' ? 5 + h() * 7 : 6 + h() * 13;
        plat += format === 'crumble'
          ? `<path d="${galet(x, y + 2, k, k * 0.8, h, 6, 0.3)}" fill="#8d5420" opacity=".35"/><path d="${galet(x, y, k, k * 0.8, h, 6, 0.3)}" fill="${melange('#e9b768', h() > 0.5 ? '#fbe3ad' : '#b9722a', h() * 0.5)}"/>`
          : `<path d="${galet(x, y, k, k * 0.62, h, 7, 0.4)}" fill="${['#fbd876', '#f3b745', '#d98a2c', '#b9631c'][Math.floor(h() * 4)]}" opacity="${n(0.4 + h() * 0.4)}"/>`;
      }
      plat += parsemer(19, 112, 76, 15, garnis, 0.1) + finir(7, 112, 74) + modele('<rect x="56" y="46" width="288" height="206" rx="43" />', 0.6);
      break;
    }
    case 'boulettes': {
      const c = melange(proteine, '#b8702e', 0.38);
      const socle = feculent();
      plat = assiette(!socle) + (socle ? socle + flaque(sauce, 84, 70) : nappe(sauce, 114, 100)) + parsemer(12, 100, 86, 12, garnis.filter((l) => l.cat === 'legume'))
        + semer(8, CX, CY, 68, 56, 42, h).map(([x, y]) => `${ombre(x, y, 23)}<path d="${galet(x, y, 23, 21, h, 10, 0.1)}" fill="${c}"/><path d="${galet(x + 2, y + 5, 17, 13, h, 9, 0.16)}" fill="${fonce(c, 0.32)}" opacity=".4"/>${confettis(x, y, 21, 19, 4)}${eclat(x, y, 23, 0.5)}`).join('') + finir(8, 90, 76);
      break;
    }
    case 'galettes':
      plat = assiette() + parsemer(13, 108, 94, 13) + ([[-46, -32], [48, -26], [-36, 42], [50, 44], [2, 4]] as const).map(([dx, dy]) => {
        const x = CX + dx + (h() - 0.5) * 8; const y = CY + dy + (h() - 0.5) * 8;
        return croute(x, y, 51, 44, teinte) + confettis(x, y, 46, 40, 8);
      }).join('') + finir(6, 80, 66);
      break;
    case 'batonnets': {
      const c = melange(proteine, '#f0b04a', 0.5);
      plat = assiette() + parsemer(17, 104, 90, 14, sansProteine.length ? sansProteine : garnis);
      for (let i = 0; i < 7; i++) {
        const x = CX - 64 + (i % 4) * 42 + (h() - 0.5) * 10; const y = CY - 22 + Math.floor(i / 4) * 46 + (h() - 0.5) * 14;
        let s = rect(x - 37, y - 8, 76, 28, 12, OMBRE, 'opacity=".22"') + `<path d="${galet(x, y, 38, 14.5, h, 14, 0.1)}" fill="${melange(c, '#a85a18', 0.4)}"/><path d="${galet(x, y - 2, 36, 12.5, h, 14, 0.1)}" fill="${melange(c, '#dd9436', 0.4)}"/>`;
        for (let j = 0; j < 12; j++) s += ellipse(x + (h() - 0.5) * 62, y - 2 + (h() - 0.5) * 18, 1 + h() * 2, 1 + h() * 2, h() > 0.5 ? '#fbdc9a' : '#a5581a', 'opacity=".65"');
        plat += `<g transform="rotate(${Math.round(-18 + h() * 46)} ${n(x)} ${n(y)})">${s}</g>`;
      }
      plat += finir(6, 90, 76);
      break;
    }
    case 'muffins': {
      const c = a('cacao') ? '#6b3c24' : melange(teinte, '#e2a04a', 0.5);
      plat = assiette() + ([[-54, -36], [50, -42], [-62, 42], [56, 38], [-2, 0]] as const).map(([dx, dy]) => {
        const x = CX + dx; const y = CY + dy;
        let s = ellipse(x + 2, y + 9, 43, 43, OMBRE, 'opacity=".22"') + ellipse(x, y, 43, 43, melange(teinte, '#ffffff', 0.62));
        for (let i = 0; i < 26; i++) { const t = (i / 26) * 6.283; s += trait(`M${n(x + Math.cos(t) * 34)} ${n(y + Math.sin(t) * 34)}L${n(x + Math.cos(t) * 43)} ${n(y + Math.sin(t) * 43)}`, fonce(teinte, 0.2), 1.2, 'opacity=".35"'); }
        return s + croute(x, y - 2, 37, 35, c) + confettis(x, y - 2, 32, 30, 8);
      }).join('') + finir(4, 80, 66);
      break;
    }
    case 'cake': {
      const c = a('cacao') ? '#6b3c24' : melange(teinte, '#f4c878', 0.5);
      plat = assiette() + parsemer(9, 108, 94, 12) + [-58, -6, 46].map((dx, i) => {
        const x = CX + dx; const y = CY - 6 + i * 7;
        const tranche = (k: number) => `M${n(x - 38 * k)} ${n(y + 46 * k)}L${n(x - 36 * k)} ${n(y - 24 * k)}Q${n(x - 34 * k)} ${n(y - 56 * k)} ${x} ${n(y - 56 * k)}Q${n(x + 34 * k)} ${n(y - 56 * k)} ${n(x + 36 * k)} ${n(y - 24 * k)}L${n(x + 38 * k)} ${n(y + 46 * k)}Q${x} ${n(y + 52 * k)} ${n(x - 38 * k)} ${n(y + 46 * k)}Z`;
        return `<g transform="rotate(${-10 + i * 9} ${x} ${y})"><path d="${tranche(1)}" fill="${OMBRE}" opacity=".22" transform="translate(5 7)"/><path d="${tranche(1)}" fill="${melange(c, '#9a5218', 0.6)}"/><path d="${tranche(0.89)}" fill="${c}"/>${confettis(x, y + 2, 42, 52, 15)}${confettis(x, y - 6, 36, 46, 8)}</g>`;
      }).join('') + finir(5, 96, 82);
      break;
    }
    case 'pates': {
      const creme = lait || /pesto|epinard|brocoli/.test(nom);
      const c = creme && !a('pulpe-tomate') ? melange(teinte, '#fff3d9', 0.45) : sauce;
      plat = assiette(true) + nappe(c, 116, 102) + (/gnocchi/.test(nom) ? gnocchis(19, a('potiron', 'butternut', 'potimarron', 'patate-douce') ? '#f6b65a' : '#f8e2a4') : coquillettes(40))
        + `<path d="${galet(CX, CY, 58, 46, h, 11, 0.26)}" fill="${c}" opacity=".85"/>` + parsemer(20, 78, 64, 13) + finir(8, 84, 70);
      break;
    }
    case 'grains':
      plat = assiette(true) + (feculent() || nappe(teinte)) + parsemer(27, 92, 78, 14) + finir(9, 92, 78);
      break;
    case 'sauce': {
      const socle = feculent();
      plat = assiette(true) + (socle ? socle + flaque(sauce, 86, 72, 14, 10) : nappe(sauce)) + parsemer(28, 88, 74, 15) + finir(8, 88, 74);
      break;
    }
    case 'tarte':
      plat = assiette() + croute(CX, CY, 104, 91, melange('#f8d05c', teinte, 0.16)) + parsemer(22, 80, 68, 13, garnis.filter((l) => l.id !== 'oeuf'), 0.06)
        + `<path d="M${CX} ${CY}L${CX + 116} ${CY + 27}L${CX + 78} ${CY + 88}Z" fill="${vaisselle}"/>${trait(`M${CX} ${CY}L${CX + 102} ${CY + 24}`, '#b56a1e', 4, 'opacity=".5"')}${trait(`M${CX} ${CY}L${CX + 68} ${CY + 76}`, '#fbe7a6', 7)}` + finir(7, 74, 60);
      break;
    case 'tartines': case 'roules': {
      const dessus = garnis.filter((l) => l.id !== 'oeuf');
      plat = assiette() + parsemer(8, 110, 96, 11) + ([[-52, -8, -14], [4, 2, 4], [60, 10, 16]] as const).map(([dx, dy, t]) => {
        const x = CX + dx; const y = CY + dy;
        if (format === 'tartines') {
          return `<g transform="rotate(${t} ${x} ${y})">${rect(x - 29, y - 70, 62, 146, 13, OMBRE, 'opacity=".22"')}${rect(x - 32, y - 76, 62, 146, 13, '#c98a45')}${rect(x - 28, y - 72, 54, 138, 10, '#f7e0b0')}<path d="${galet(x - 1, y - 3, 24, 63, h, 12, 0.12)}" fill="${melange(teinte, '#fff6e4', lait ? 0.45 : 0.1)}"/>${dessus.length ? semer(5, x, y, 16, 50, 22, h).map(([px, py], i) => morceau(dessus[i % dessus.length]!.aspect, px, py, 12, h)).join('') : ''}</g>`;
        }
        return `<g transform="rotate(${t} ${x} ${y})">${rect(x - 25, y - 66, 58, 142, 27, OMBRE, 'opacity=".22"')}${rect(x - 29, y - 72, 58, 142, 27, '#edc88a')}${trait(`M${x - 8} ${y - 46}Q${x + 14} ${y} ${x - 6} ${y + 64}`, '#b97a35', 3, 'opacity=".6"')}${Array.from({ length: 9 }, () => ellipse(x + (h() - 0.5) * 42, y + (h() - 0.4) * 100, 3 + h() * 5, 2 + h() * 3, '#a8662a', 'opacity=".45"')).join('')}${ellipse(x, y - 62, 24, 14, teinte)}${confettis(x, y - 62, 28, 15, 8)}</g>`;
      }).join('') + finir(6, 84, 70);
      break;
    }
    case 'biscuits':
      plat = assiette() + semer(9, CX, CY, 84, 70, 50, h).map(([x, y]) => croute(x, y, 31, 27, teinte) + confettis(x, y, 27, 23, 6)).join('') + finir(3, 80, 66);
      break;
    case 'fruits':
      plat = assiette() + `<path d="${galet(CX, CY + 6, 96, 78, h, 12, 0.14)}" fill="${melange(teinte, '#e8a23c', 0.35)}" opacity=".45"/>` + parsemer(30, 88, 74, 20, garnis, /roti|four/.test(nom) ? 0.16 : 0) + finir(6, 80, 66);
      break;
    default: {
      const socle = feculent();
      plat = assiette() + (socle || `<path d="${galet(CX, CY + 4, 106, 90, h, 13, 0.08)}" fill="${melange(teinte, '#fff3d9', 0.45)}" opacity=".85"/>`) + parsemer(34, 94, 80, 16) + finir(8, 90, 76);
    }
  }
  return decor + plat;
}
