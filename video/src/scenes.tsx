// Les dix scènes de la vidéo (1080 × 1920). Chiffres d'une vraie session du site : bébé de 8 mois et enfant de
// 3 ans, décembre. Les assiettes et les dessins du pas à pas viennent du code du site (npm run preparer).

import type { CSSProperties, ReactNode } from 'react';
import { Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, Coche, Compteur, Fleche, Formes, GRAND, LARGEUR_UTILE, MARGE, MOYEN, Mot, Phrase, Scene, Surgit, TEXTE, useProgres, useRessort } from './outils';

const bloc = (top: number, style: CSSProperties = {}): CSSProperties => ({ position: 'absolute', left: MARGE.gauche, top, width: LARGEUR_UTILE, ...style });

/** Un soulignement épais qui se dessine sous un groupe de mots, même sur plusieurs lignes. */
function Souligne({ de, couleur, epaisseur = 12, children }: { de: number; couleur: string; epaisseur?: number; children: ReactNode }) {
  const p = useProgres(de, 14);
  return (
    <span style={{
      backgroundImage: `linear-gradient(${couleur}, ${couleur})`, backgroundRepeat: 'no-repeat',
      backgroundSize: `${p * 100}% ${epaisseur}px`, backgroundPosition: '0 96%', paddingBottom: epaisseur * 0.4,
    }}>{children}</span>
  );
}

/** Une bande pleine largeur qui glisse depuis la gauche. */
function Bande({ de, top, hauteur, fond, encre, children, style }: { de: number; top: number; hauteur: number; fond: string; encre: string; children: ReactNode; style?: CSSProperties }) {
  const p = useRessort(de, { amorti: 18, raideur: 110 });
  return (
    <div style={{
      position: 'absolute', left: 0, right: 0, top, height: hauteur, background: fond, color: encre, boxSizing: 'border-box',
      padding: `0 ${MARGE.droite}px 0 ${MARGE.gauche}px`, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      transform: `translateX(${(1 - p) * -105}%)`, ...style,
    }}>{children}</div>
  );
}

// ---------- 1. La promesse ----------

export function Promesse() {
  return (
    <Scene fond={C.jaune} encre={C.noir} entree={false}>
      <Formes formes={[
        { x: 930, y: 1650, r: 340, couleur: C.blanc, de: 4 },
        { x: 930, y: 1650, r: 205, couleur: C.orange, de: 9 },
        { x: 170, y: 1730, r: 72, couleur: C.vert, de: 14 },
        { x: 350, y: 1610, r: 40, couleur: C.vert, de: 18 },
        { x: 1000, y: 300, r: 96, couleur: C.rose, de: 10, anneau: true },
      ]} />
      <div style={bloc(250)}>
        <div style={{ ...GRAND, fontSize: 232, lineHeight: 0.84 }}>
          <Mot de={2}>Batch</Mot><br /><Mot de={7}>cooking</Mot>
        </div>
        <div style={{ ...MOYEN, fontSize: 84, lineHeight: 1.14, marginTop: 56 }}>
          <Phrase texte="pour" de={16} />{' '}
          <Souligne de={34} couleur={C.noir}><Phrase texte="un ou plusieurs enfants" de={18} /></Souligne>
          <Mot de={26}>,</Mot>{' '}
          <Phrase texte="à préparer" de={27} />{' '}
          <Souligne de={44} couleur={C.noir}><Phrase texte="seul ou à deux" de={30} /></Souligne>
          <Mot de={36}>.</Mot>
        </div>
      </div>
      <Bande de={52} top={1070} hauteur={180} fond={C.noir} encre={C.jaune}>
        <span style={{ ...GRAND, fontSize: 108, lineHeight: 1 }}>De 4&nbsp;mois à 6&nbsp;ans</span>
      </Bande>
    </Scene>
  );
}

// ---------- 2. Les mêmes plats, deux textures ----------

function IconeEcrase() {
  return (
    <svg width="132" height="84" viewBox="0 0 44 28" aria-hidden="true">
      <path d="M2 26C6 7 38 7 42 26Z" fill={C.jaune} stroke={C.noir} strokeWidth="2" />
      <path d="M12 17q5-4 10 0t10 0" fill="none" stroke={C.orange} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function IconeMorceaux() {
  const frame = useCurrentFrame();
  const cubes = [[2, 15, 10], [16, 9, 10], [30, 15, 10], [9, 2, 8]] as const;
  return (
    <svg width="132" height="84" viewBox="0 0 44 28" aria-hidden="true">
      {cubes.map(([x, y, t], i) => (
        <rect key={i} x={x} y={y + Math.sin((frame + i * 9) / 7) * 0.6} width={t} height={t} fill={C.orange} stroke={C.noir} strokeWidth="2" />
      ))}
    </svg>
  );
}

function CarteTexture({ de, icone, qui, grammes, texture }: { de: number; icone: ReactNode; qui: string; grammes: number; texture: string }) {
  const p = useRessort(de, { amorti: 13, raideur: 120 });
  return (
    <div style={{
      flex: 1, boxSizing: 'border-box', padding: 32, background: C.blanc, color: C.noir, display: 'flex', flexDirection: 'column', gap: 14,
      opacity: Math.min(1, p * 2), transform: `translateY(${(1 - p) * 160}px) rotate(${(1 - p) * 4}deg)`,
    }}>
      {icone}
      <div style={{ ...TEXTE, fontSize: 40, lineHeight: 1.15 }}>{qui}</div>
      <div style={{ ...GRAND, fontSize: 124, lineHeight: 0.95 }}><Compteur jusqua={grammes} de={de + 6} duree={28} />&nbsp;g</div>
      <div style={{ ...TEXTE, fontSize: 48, lineHeight: 1.1 }}>{texture}</div>
    </div>
  );
}

export function Textures() {
  const frame = useCurrentFrame();
  const assiette = useRessort(34, { amorti: 11, raideur: 130 });
  return (
    <Scene fond={C.bleu} encre={C.blanc}>
      <Formes formes={[
        { x: 1010, y: 360, r: 130, couleur: C.ciel, de: 8, anneau: true },
        { x: 40, y: 1720, r: 180, couleur: C.ciel, de: 12 },
      ]} />
      <div style={bloc(236, { ...TEXTE, fontSize: 46, lineHeight: 1.3 })}>
        <Phrase texte="Un bébé de 8 mois et un grand de 3 ans ?" de={10} pas={1} />
      </div>
      <div style={bloc(396, { ...GRAND, fontSize: 112, lineHeight: 0.92 })}>
        <Phrase texte="Les mêmes plats." de={18} pas={3} /><br />
        <Phrase texte="Deux textures." de={27} pas={3} />
      </div>
      <div style={{
        position: 'absolute', left: 540 - 174, top: 640, width: 348, height: 330,
        transform: `translateY(${(1 - assiette) * -500}px) rotate(${(1 - assiette) * -25 + Math.sin(frame / 18) * 2}deg) scale(${0.4 + 0.6 * assiette})`,
      }}>
        <Img src={staticFile('assiettes/boulettes-lentilles-corail-tomate.svg')} style={{ width: '100%', height: '100%' }} />
      </div>
      <div style={bloc(990, { ...TEXTE, fontSize: 34, textAlign: 'center', opacity: useProgres(44, 10) })}>Boulettes de lentilles, sauce tomate et pâtes</div>
      <div style={bloc(1064, { display: 'flex', gap: 24 })}>
        <CarteTexture de={60} icone={<IconeEcrase />} qui="Bébé, 8 mois" grammes={163} texture="écrasé" />
        <CarteTexture de={68} icone={<IconeMorceaux />} qui="Enfant de 3 ans" grammes={254} texture="en morceaux" />
      </div>
    </Scene>
  );
}

// ---------- 3. La phrase ----------

const SEGMENTS: { t: string; c?: string; toucher?: boolean }[] = [
  { t: 'Je cuisine pour' }, { t: 'un bébé de 8 mois', c: C.jaune }, { t: 'et' }, { t: 'un enfant de 3 ans', c: C.jaune },
  { t: '. Il me faut' }, { t: '4 déjeuners et 4 desserts', c: C.orange }, { t: ', en moins de' },
  { t: '2 h 30, en solo', c: C.ciel, toucher: true }, { t: ', avec' }, { t: '4 appareils', c: C.ciel }, { t: '.' },
  { t: 'On mange de tout', c: C.rose }, { t: '.' },
];

function Onde({ de }: { de: number }) {
  const frame = useCurrentFrame();
  return (
    <>
      {[0, 8].map((d) => {
        const t = frame - de - d;
        if (t < 0 || t > 26) return null;
        const p = t / 26;
        return (
          <span key={d} style={{
            position: 'absolute', left: '50%', top: '50%', width: 260 * (0.3 + p), height: 260 * (0.3 + p), marginLeft: -130 * (0.3 + p), marginTop: -130 * (0.3 + p),
            borderRadius: '50%', border: `8px solid ${C.blanc}`, opacity: 1 - p, pointerEvents: 'none',
          }} />
        );
      })}
      <span style={{
        position: 'absolute', left: '50%', top: '50%', width: 64, height: 64, marginLeft: -32, marginTop: -32, borderRadius: '50%',
        background: C.blanc, opacity: interpolate(frame - de, [-6, 0, 10, 18], [0, 0.85, 0.85, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
      }} />
    </>
  );
}

function GroupeCouleur({ fin, couleur, toucher, children }: { fin: number; couleur: string; toucher?: boolean; children: ReactNode }) {
  const pop = useRessort(fin, { amorti: 9, raideur: 200 });
  const frame = useCurrentFrame();
  const bosse = toucher ? interpolate(frame, [96, 101, 110], [1, 1.12, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 1;
  return (
    <span style={{ position: 'relative', display: 'inline-block', whiteSpace: 'nowrap', color: couleur, transform: `scale(${(0.9 + 0.1 * pop) * bosse})`, transformOrigin: 'left bottom' }}>
      <Souligne de={fin + 2} couleur={couleur} epaisseur={7}>{children}</Souligne>
      {toucher && <Onde de={98} />}
    </span>
  );
}

export function LaPhrase() {
  let i = 0;
  const pas = 1.6;
  const debut = 10;
  return (
    <Scene fond={C.noir} encre={C.blanc}>
      <Formes formes={[{ x: 1030, y: 1700, r: 220, couleur: '#2b2b2b', de: 6 }, { x: 80, y: 1560, r: 60, couleur: C.jaune, de: 16, anneau: true }]} />
      <div style={bloc(232, { ...MOYEN, fontSize: 76, lineHeight: 1.22 })}>
        {SEGMENTS.map((s, k) => {
          const mots = s.t.split(' ').filter(Boolean);
          const elements = mots.map((m, j) => <span key={j}>{j > 0 ? ' ' : ''}<Mot de={debut + (i + j) * pas}>{m}</Mot></span>);
          i += mots.length;
          const fin = debut + (i - 1) * pas + 6;
          const espace = k > 0 && !/^[.,]/.test(s.t) ? ' ' : '';
          return (
            <span key={k}>{espace}{s.c ? <GroupeCouleur fin={fin} couleur={s.c} toucher={s.toucher}>{elements}</GroupeCouleur> : elements}</span>
          );
        })}
      </div>
      <div style={bloc(940, { ...TEXTE, fontSize: 44, display: 'flex', alignItems: 'center', gap: 22, opacity: useProgres(78, 10) })}>
        <svg width="62" height="62" viewBox="0 0 26 26" fill="none" stroke={C.blanc} strokeWidth="2.5" aria-hidden="true"><circle cx="13" cy="13" r="5" /><circle cx="13" cy="13" r="11" strokeOpacity="0.5" /></svg>
        Touchez un mot pour le changer.
      </div>
      <BandeMontante de={118} top={1280} hauteur={176} fond={C.jaune} encre={C.noir}>
        <span style={{ ...MOYEN, fontSize: 76 }}>Voir les plats</span><Fleche taille={86} couleur={C.noir} />
      </BandeMontante>
    </Scene>
  );
}

function BandeMontante({ de, top, hauteur, fond, encre, children }: { de: number; top: number; hauteur: number; fond: string; encre: string; children: ReactNode }) {
  const p = useRessort(de, { amorti: 16, raideur: 120 });
  return (
    <div style={{
      position: 'absolute', left: 0, right: 0, top, height: hauteur, background: fond, color: encre, boxSizing: 'border-box',
      padding: `0 ${MARGE.droite}px 0 ${MARGE.gauche}px`, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      transform: `translateY(${(1 - p) * 700}px)`,
    }}>{children}</div>
  );
}

// ---------- 4. Le menu ----------

const MENU: { id: string; nom: string; fond: string; encre: string }[] = [
  { id: 'boulettes-lentilles-corail-tomate', nom: 'Boulettes de lentilles', fond: C.bleu, encre: C.blanc },
  { id: 'mafe-doux-dinde-carottes', nom: 'Mafé de dinde', fond: C.jaune, encre: C.noir },
  { id: 'daube-champignons-lentilles-vertes-polenta', nom: 'Daube végétale', fond: C.rouge, encre: C.blanc },
  { id: 'blanquette-legere-veau', nom: 'Blanquette de veau', fond: C.ciel, encre: C.noir },
  { id: 'compote-pomme-carotte', nom: 'Compote pomme-carotte', fond: C.vert, encre: C.blanc },
  { id: 'crumble-pomme-cannelle', nom: 'Crumble pomme-cannelle', fond: C.rose, encre: C.noir },
  { id: 'smoothie-kiwi-pomme-yaourt', nom: 'Smoothie kiwi-pomme', fond: C.violet, encre: C.blanc },
  { id: 'puree-kiwi-banane', nom: 'Purée kiwi-banane', fond: C.orange, encre: C.noir },
];

function BandePlat({ i, de }: { i: number; de: number }) {
  const p = useRessort(de, { amorti: 15, raideur: 140 });
  const plat = MENU[i]!;
  return (
    <div style={{
      position: 'relative', height: 118, boxSizing: 'border-box', padding: `0 ${MARGE.droite}px 0 ${MARGE.gauche}px`, display: 'flex', alignItems: 'center', gap: 28,
      background: plat.fond, color: plat.encre, transform: `translateX(${(1 - p) * 110}%)`,
    }}>
      <span style={{ ...GRAND, fontSize: 70, width: 48 }}>{i + 1}</span>
      <span style={{ ...MOYEN, fontSize: 56 }}>{plat.nom}</span>
      <Surgit de={de + 7} style={{ position: 'absolute', right: MARGE.droite - 40, top: 4, width: 116, height: 110 }} depuis={0}>
        <Img src={staticFile(`assiettes/${plat.id}.svg`)} style={{ width: 116, height: 110 }} />
      </Surgit>
    </div>
  );
}

export function Menu() {
  return (
    <Scene fond={C.noir} encre={C.blanc}>
      <div style={bloc(232, { ...GRAND, fontSize: 124, lineHeight: 0.92 })}>
        <Mot de={6}><Compteur jusqua={8} de={8} duree={26} /> plats,</Mot><br />
        <Mot de={12}><Compteur jusqua={16} de={14} duree={30} /> boîtes.</Mot>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 480 }}>
        {MENU.map((_, i) => <BandePlat key={i} i={i} de={14 + i * 5} />)}
      </div>
    </Scene>
  );
}

// ---------- 5. Les courses ----------

const ACHATS = [['750 g', 'Carotte'], ['550 g', 'Pomme'], ['350 g', 'Champignons de Paris'], ['250 g', 'Kiwi'], ['180 g', 'Banane'], ['110 g', 'Yaourt nature']] as const;

function LigneAchat({ i }: { i: number }) {
  const p = useRessort(20 + i * 4, { amorti: 16, raideur: 150 });
  const coche = i < 4 ? 48 + i * 11 : 9999;
  const plein = useProgres(coche, 5);
  const [q, n] = ACHATS[i]!;
  return (
    <div style={{ height: 100, display: 'flex', alignItems: 'center', gap: 28, transform: `translateX(${(1 - p) * -120}%)` }}>
      <div style={{ position: 'relative', width: 66, height: 66, boxSizing: 'border-box', border: `6px solid ${C.noir}`, background: plein > 0 ? C.noir : 'transparent', transform: `scale(${1 + Math.sin(plein * Math.PI) * 0.18})` }}>
        <div style={{ position: 'absolute', left: -1, top: -1 }}><Coche taille={56} couleur={C.ambre} de={coche + 2} epaisseur={3.4} /></div>
      </div>
      <span style={{ ...MOYEN, fontSize: 54, width: 176, flex: 'none' }}>{q}</span>
      <span style={{ ...TEXTE, fontSize: 48, fontWeight: 600, whiteSpace: 'nowrap', opacity: 1 - plein * 0.35 }}>{n}</span>
    </div>
  );
}

export function Courses() {
  return (
    <Scene fond={C.ambre} encre={C.noir}>
      <Formes formes={[{ x: 1010, y: 1640, r: 200, couleur: C.jaune, de: 6 }, { x: 980, y: 300, r: 70, couleur: C.orange, de: 12, carre: true }]} />
      <div style={bloc(232, { ...GRAND, fontSize: 132, lineHeight: 0.92 })}>
        <Mot de={4}><Compteur jusqua={10} de={4} duree={18} /> produits</Mot><br /><Mot de={10}>frais.</Mot>
      </div>
      <div style={bloc(500, { ...TEXTE, fontSize: 44, lineHeight: 1.3 })}>
        <Phrase texte="Le reste est sans doute déjà dans votre placard." de={14} pas={1} />
      </div>
      <div style={bloc(650)}>{ACHATS.map((_, i) => <LigneAchat key={i} i={i} />)}</div>
      <BandeMontante de={98} top={1290} hauteur={170} fond={C.noir} encre={C.blanc}>
        <span style={{ ...MOYEN, fontSize: 66 }}>Copier ou envoyer la liste</span>
      </BandeMontante>
    </Scene>
  );
}

// ---------- 6a. Un geste à la fois ----------

const CARTES = [
  { dessin: 'carottes', titre: 'Épluchez les 8 carottes', fond: C.ambre, encre: C.noir, entre: 8, sort: 36 },
  { dessin: 'raper', titre: 'Râpez 1 carotte', fond: C.bleu, encre: C.blanc, entre: 40, sort: 66 },
  { dessin: 'cubes', titre: 'Le curry, en petits cubes', fond: C.rouge, encre: C.blanc, entre: 70, sort: 9999 },
] as const;

function CarteGeste({ i }: { i: number }) {
  const frame = useCurrentFrame();
  const c = CARTES[i]!;
  const entree = useRessort(c.entre, { amorti: 14, raideur: 120 });
  const sortie = interpolate(frame, [c.sort, c.sort + 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.in(Easing.cubic) });
  const tampon = useRessort(c.sort - 12, { amorti: 9, raideur: 220 });
  if (frame < c.entre - 1 || sortie >= 1) return null;
  const x = (1 - entree) * 1100 - sortie * 1400;
  const r = (1 - entree) * 10 - sortie * 16 + (i - 1) * 1.5;
  return (
    <div style={{
      position: 'absolute', left: 180, top: 500, width: 720, height: 700, boxSizing: 'border-box', padding: '40px 44px', background: c.fond, color: c.encre,
      boxShadow: '0 22px 0 rgba(20,20,20,0.18)', transform: `translateX(${x}px) rotate(${r}deg)`, display: 'flex', flexDirection: 'column', gap: 18,
    }}>
      <Img src={staticFile(`dessins/${c.dessin}.svg`)} style={{ width: 560, height: 443, alignSelf: 'center' }} />
      <div style={{ ...GRAND, fontSize: 76, lineHeight: 0.95 }}>{c.titre}</div>
      {c.sort < 9999 && (
        <div style={{
          position: 'absolute', right: -40, top: -40, width: 170, height: 170, borderRadius: '50%', background: C.noir, display: 'grid', placeItems: 'center',
          transform: `scale(${tampon}) rotate(${(1 - tampon) * -40}deg)`, opacity: tampon > 0.02 ? 1 : 0,
        }}>
          <Coche taille={100} couleur={C.blanc} de={c.sort - 10} epaisseur={4} />
        </div>
      )}
    </div>
  );
}

export function Gestes() {
  const frame = useCurrentFrame();
  return (
    <Scene fond={C.ciel} encre={C.noir}>
      <Formes formes={[{ x: 70, y: 1700, r: 150, couleur: C.bleu, de: 6 }, { x: 1020, y: 1500, r: 90, couleur: C.blanc, de: 10, anneau: true }]} />
      <div style={bloc(232, { ...GRAND, fontSize: 116, lineHeight: 0.92 })}>
        <Mot de={4}>Un geste</Mot><br /><Mot de={9}>à la fois.</Mot>
      </div>
      {[2, 1].map((k) => (
        <div key={k} style={{ position: 'absolute', left: 180, top: 500, width: 720, height: 700, background: C.blanc, opacity: 0.35 + k * 0.1, transform: `translate(${k * 14}px, ${k * 16}px) rotate(${k * 2.5 + Math.sin(frame / 30) * 0.5}deg)` }} />
      ))}
      {CARTES.map((_, i) => <CarteGeste key={i} i={i} />)}
      <div style={bloc(1268, { ...TEXTE, fontSize: 50, opacity: useProgres(24, 10) })}>Vous n’avez rien à retenir.</div>
    </Scene>
  );
}

// ---------- 6b. Les minuteurs ----------

function Minuteur({ i, nom, couleur, depart, finit }: { i: number; nom: string; couleur: string; depart: number; finit?: number }) {
  const frame = useCurrentFrame();
  const t = Math.max(0, frame - 16);
  const reste = finit ? Math.max(0, depart * (1 - t / (finit - 16))) : depart - t * 0.04;
  const pret = finit !== undefined && frame >= finit;
  const eclat = pret ? interpolate(frame, [finit!, finit! + 6, finit! + 16], [1, 1.14, 1], { extrapolateRight: 'clamp' }) : 1;
  const r = 105;
  const tour = 2 * Math.PI * r;
  return (
    <Surgit de={6 + i * 6} style={{ width: 250, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 }}>
      <div style={{ position: 'relative', width: 250, height: 250, transform: `scale(${eclat})` }}>
        <svg width="250" height="250" viewBox="0 0 250 250" aria-hidden="true" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="125" cy="125" r={r} fill={pret ? couleur : 'none'} stroke="rgba(255,255,255,0.18)" strokeWidth="24" />
          <circle cx="125" cy="125" r={r} fill="none" stroke={couleur} strokeWidth="24" strokeDasharray={tour} strokeDashoffset={tour * (1 - reste / depart)} />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
          {pret
            ? <span style={{ ...GRAND, fontSize: 80, color: C.blanc }}>prêt</span>
            : <span style={{ ...GRAND, fontSize: 104, lineHeight: 0.8 }}>{Math.ceil(reste)}<span style={{ ...TEXTE, display: 'block', fontSize: 34, marginTop: 6 }}>min</span></span>}
        </div>
      </div>
      <span style={{ ...TEXTE, fontSize: 46 }}>{nom}</span>
    </Surgit>
  );
}

export function Minuteurs() {
  return (
    <Scene fond={C.noir} encre={C.blanc}>
      <Formes formes={[{ x: 1000, y: 1700, r: 240, couleur: '#2b2b2b', de: 4 }]} />
      <div style={bloc(232, { ...GRAND, fontSize: 116, lineHeight: 0.92 })}>
        <Mot de={4}>Il surveille</Mot><br /><Mot de={9}>les cuissons.</Mot>
      </div>
      <div style={bloc(560, { display: 'flex', justifyContent: 'space-between' })}>
        <Minuteur i={0} nom="Lentilles" couleur={C.bleu} depart={12} />
        <Minuteur i={1} nom="Compote" couleur={C.ciel} depart={20} />
        <Minuteur i={2} nom="Curry" couleur={C.rouge} depart={8} finit={74} />
      </div>
      <div style={bloc(980, { ...TEXTE, fontSize: 52, lineHeight: 1.25 })}>
        <Phrase texte="Vous continuez : il compte pour vous." de={30} pas={2} />
      </div>
    </Scene>
  );
}

// ---------- 6c. Le micro-ondes sonne ----------

function MicroOndes() {
  const frame = useCurrentFrame();
  const tremble = interpolate(frame, [14, 18, 46, 52], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const angle = Math.sin(frame * 2.3) * 3.2 * tremble;
  const clignote = frame > 14 && Math.floor(frame / 6) % 2 === 0;
  return (
    <div style={{ position: 'absolute', left: 230, top: 540, width: 620, height: 382, transform: `rotate(${angle}deg) translateY(${Math.abs(angle) * -3}px)` }}>
      <svg width="620" height="382" viewBox="0 0 780 480" aria-hidden="true">
        <rect x="14" y="30" width="760" height="440" rx="40" fill="rgba(20,20,20,0.28)" />
        <rect x="0" y="10" width="760" height="440" rx="40" fill="#f3f1ec" />
        <rect x="40" y="50" width="500" height="360" rx="26" fill="#2b2b2b" />
        <ellipse cx="290" cy="330" rx="170" ry="40" fill="#5a5a5a" />
        <ellipse cx="290" cy="300" rx="150" ry="46" fill="#e3f0f4" />
        {[[230, 290, C.orange], [270, 305, C.orange], [320, 292, C.vert], [350, 308, C.orange], [295, 285, '#fffdf6'], [250, 312, C.vert]].map(([x, y, c], i) => (
          <rect key={i} x={Number(x) - 12} y={Number(y) - 12} width="24" height="24" rx="4" fill={String(c)} />
        ))}
        <rect x="56" y="66" width="140" height="18" rx="9" fill="#ffffff" opacity="0.12" />
        <rect x="580" y="60" width="150" height="70" rx="10" fill={C.noir} />
        <text x="655" y="111" textAnchor="middle" fontFamily="Archivo, sans-serif" fontWeight="800" fontSize="44" fill={clignote ? C.rouge : '#5a1a12'}>0:00</text>
        <circle cx="620" cy="200" r="26" fill="#d9d6cf" /><circle cx="690" cy="200" r="26" fill="#d9d6cf" />
        <rect x="590" y="270" width="130" height="40" rx="20" fill="#d9d6cf" />
        <rect x="590" y="330" width="130" height="40" rx="20" fill={C.rouge} />
      </svg>
    </div>
  );
}

function Ondes({ cote }: { cote: 'gauche' | 'droite' }) {
  const frame = useCurrentFrame();
  return (
    <svg width="160" height="320" viewBox="0 0 160 320" aria-hidden="true" style={{ position: 'absolute', top: 570, left: cote === 'gauche' ? 40 : undefined, right: cote === 'droite' ? 40 : undefined, transform: cote === 'gauche' ? 'scaleX(-1)' : undefined }}>
      {[0, 1, 2].map((k) => {
        const t = (frame - 14 - k * 4) / 14;
        const visible = t >= 0 && frame < 62;
        const o = visible ? Math.sin((t % 1) * Math.PI) : 0;
        return <path key={k} d={`M${30 + k * 38} ${100 - k * 30}q${36 + k * 10} ${60 + k * 30} 0 ${120 + k * 60}`} fill="none" stroke={C.blanc} strokeWidth="16" strokeLinecap="round" opacity={o} />;
      })}
    </svg>
  );
}

export function Sonne() {
  const ding = useRessort(14, { amorti: 8, raideur: 240 });
  return (
    <Scene fond={C.rouge} encre={C.blanc}>
      <Sequence from={14} layout="none"><Audio src={staticFile('ding.wav')} volume={0.9} /></Sequence>
      <div style={{ position: 'absolute', left: MARGE.gauche, top: 236, ...GRAND, fontSize: 250, lineHeight: 0.85, color: C.jaune, transform: `scale(${ding}) rotate(${(1 - ding) * 20 - 5}deg)`, transformOrigin: 'left bottom' }}>
        Ding&nbsp;!
      </div>
      <Ondes cote="gauche" /><Ondes cote="droite" />
      <MicroOndes />
      <Bande de={44} top={1060} hauteur={150} fond={C.noir} encre={C.blanc} style={{ justifyContent: 'flex-start', gap: 26 }}>
        <svg width="72" height="72" viewBox="0 0 24 24" fill="none" stroke={C.blanc} strokeWidth="2.5" strokeLinecap="square" aria-hidden="true"><path d="M6 10a6 6 0 0 1 12 0v5l2 3H4l2-3zM10 21h4" /></svg>
        <span style={{ ...MOYEN, fontSize: 64 }}>Le micro-ondes a fini</span>
      </Bande>
      <div style={bloc(1250, { ...TEXTE, fontSize: 52, lineHeight: 1.25 })}>
        <Phrase texte="L’écran dit quoi faire : ajoutez le poulet, relancez 3 min." de={58} pas={1.5} />
      </div>
    </Scene>
  );
}

// ---------- 7. Les avantages ----------

function Tampon({ de, children }: { de: number; children: ReactNode }) {
  const p = useRessort(de, { amorti: 12, raideur: 210 });
  return (
    <div style={{ opacity: Math.min(1, p * 3), transform: `scale(${1.7 - 0.7 * p}) rotate(${(1 - p) * -8}deg)`, transformOrigin: 'left center' }}>{children}</div>
  );
}

export function Avantages() {
  return (
    <Scene fond={C.vert} encre={C.blanc}>
      <Formes formes={[{ x: 1000, y: 300, r: 110, couleur: C.jaune, de: 10, anneau: true }, { x: 60, y: 1690, r: 200, couleur: '#0a5a49', de: 4 }, { x: 960, y: 1560, r: 60, couleur: C.jaune, de: 70 }]} />
      <div style={bloc(232, { ...GRAND, fontSize: 134, lineHeight: 0.95, display: 'flex', flexDirection: 'column', gap: 6 })}>
        <Tampon de={8}>Gratuit.</Tampon>
        <Tampon de={26}>Sans compte.</Tampon>
        <Tampon de={44}>Sans pub.</Tampon>
        <Tampon de={62}>Rien à installer.</Tampon>
      </div>
      <div style={bloc(930, { ...TEXTE, fontSize: 56, lineHeight: 1.25, opacity: useProgres(82, 10) })}>Vos choix restent sur votre appareil.</div>
      <div style={bloc(1090, { ...TEXTE, fontSize: 46, fontWeight: 600, opacity: useProgres(92, 10) })}>De 4 mois à 6 ans.</div>
    </Scene>
  );
}

// ---------- 8. L'adresse ----------

export function Adresse() {
  const frame = useCurrentFrame();
  const monte = useRessort(34, { amorti: 15, raideur: 80 });
  return (
    <Scene fond={C.jaune} encre={C.noir}>
      <div style={bloc(240, { ...GRAND, fontSize: 204, lineHeight: 0.86 })}>
        <Mot de={4}>Mon Petit</Mot><br /><Mot de={10}>Batch</Mot>
      </div>
      <div style={bloc(630, { ...TEXTE, fontSize: 50, lineHeight: 1.28 })}>
        <Phrase texte="Le batch cooking des bébés et des enfants, de 4 mois à 6 ans." de={16} pas={1} />
      </div>
      <Bande de={26} top={800} hauteur={180} fond={C.noir} encre={C.blanc}>
        <span style={{ ...MOYEN, fontSize: 104 }}>monpetitbatch.fr</span>
      </Bande>
      <Img src={staticFile('batch-cooking.svg')} style={{
        position: 'absolute', left: 40, top: 1050, width: 1000, height: 800,
        transform: `translateY(${(1 - monte) * 760 + Math.sin(frame / 22) * 8}px)`,
      }} />
    </Scene>
  );
}
