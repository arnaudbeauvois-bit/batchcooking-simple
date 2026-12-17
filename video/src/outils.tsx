// Les briques du motion design : police, couleurs du site, mots qui montent, fondus en bande, formes qui flottent.

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { AbsoluteFill, Easing, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

/** Les couleurs du site (styles.css), rien d'autre. */
export const C = {
  noir: '#141414', blanc: '#ffffff', jaune: '#ffc21a', orange: '#ff8a3d', bleu: '#1d4fd8', ciel: '#8fb4ff',
  rouge: '#c22f1c', rose: '#f4b6c8', violet: '#5a2ca0', vert: '#0d6e5a', ambre: '#ffe7ad',
} as const;

export const POLICE = 'Archivo, system-ui, sans-serif';
/** Titres : condensé et très gras, comme les grands titres du site. */
export const GRAND: CSSProperties = { fontFamily: POLICE, fontStretch: '66%', fontWeight: 900, letterSpacing: '-0.01em' };
export const MOYEN: CSSProperties = { fontFamily: POLICE, fontStretch: '75%', fontWeight: 800 };
export const TEXTE: CSSProperties = { fontFamily: POLICE, fontWeight: 700 };

/** Marges sûres en 1080 × 1920 : rien d'important sous les boutons de TikTok et de Reels. */
export const MARGE = { gauche: 72, droite: 160, haut: 230, bas: 1500 } as const;
export const LARGEUR_UTILE = 1080 - MARGE.gauche - MARGE.droite;

export function Police({ children }: { children: ReactNode }) {
  const [attente] = useState(() => delayRender('Police Archivo'));
  useEffect(() => {
    const f = new FontFace('Archivo', `url(${staticFile('archivo.woff2')}) format('woff2')`, { weight: '100 900', stretch: '62% 125%' });
    f.load().then((p) => { document.fonts.add(p); continueRender(attente); }).catch(() => continueRender(attente));
  }, [attente]);
  return <>{children}</>;
}

/** Une valeur de 0 à 1, en ressort, à partir de l'image `de`. */
export function useRessort(de: number, reglage: { amorti?: number; raideur?: number; masse?: number; duree?: number } = {}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({
    frame: frame - de, fps,
    config: { damping: reglage.amorti ?? 14, stiffness: reglage.raideur ?? 120, mass: reglage.masse ?? 0.8 },
    durationInFrames: reglage.duree,
  });
}

/** Une valeur de 0 à 1, sans rebond, de l'image `de` à `de + duree`. */
export function useProgres(de: number, duree: number, adoucir = Easing.bezier(0.22, 1, 0.36, 1)) {
  const frame = useCurrentFrame();
  return interpolate(frame, [de, de + duree], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: adoucir });
}

/** Un mot (ou un groupe) qui monte derrière un cache. */
export function Mot({ de, children, style, amorti = 200 }: { de: number; children: ReactNode; style?: CSSProperties; amorti?: number }) {
  const p = useRessort(de, { amorti, raideur: 180, duree: 18 });
  return (
    <span style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', paddingBottom: '0.06em', marginBottom: '-0.06em', ...style }}>
      <span style={{ display: 'inline-block', transform: `translateY(${(1 - p) * 110}%)` }}>{children}</span>
    </span>
  );
}

/** Une phrase dont les mots montent l'un après l'autre. */
export function Phrase({ texte, de, pas = 2, style }: { texte: string; de: number; pas?: number; style?: CSSProperties }) {
  const mots = texte.split(' ');
  return (
    <span style={style}>
      {mots.map((m, i) => (
        <span key={i}>
          <Mot de={de + i * pas}>{m}</Mot>
          {i < mots.length - 1 ? ' ' : ''}
        </span>
      ))}
    </span>
  );
}

/** Apparition en ressort : échelle et opacité. */
export function Surgit({ de, children, style, depuis = 0.6, amorti = 11 }: { de: number; children: ReactNode; style?: CSSProperties; depuis?: number; amorti?: number }) {
  const p = useRessort(de, { amorti, raideur: 140 });
  return <div style={{ ...style, opacity: Math.min(1, p * 2), transform: `${style?.transform ?? ''} scale(${depuis + (1 - depuis) * p})` }}>{children}</div>;
}

/**
 * Une scène : sa couleur entre en bande depuis le bas, par-dessus la précédente (sauf la première).
 * Les scènes se chevauchent de `CHEVAUCHEMENT` images pour que la bande passe sur l'ancienne.
 */
export const CHEVAUCHEMENT = 12;
export function Scene({ fond, encre, children, entree = true }: { fond: string; encre: string; children: ReactNode; entree?: boolean }) {
  const p = useProgres(0, CHEVAUCHEMENT + 2, Easing.bezier(0.65, 0, 0.35, 1));
  const coupe = entree ? (1 - p) * 100 : 0;
  return (
    <AbsoluteFill style={{ background: fond, color: encre, clipPath: `inset(${coupe}% 0 0 0)`, overflow: 'hidden', fontFamily: POLICE }}>
      {children}
    </AbsoluteFill>
  );
}

/** De grandes formes pleines, en partie hors champ, qui dérivent doucement : le fond n'est jamais figé. */
export function Formes({ formes }: { formes: { x: number; y: number; r: number; couleur: string; de?: number; carre?: boolean; anneau?: boolean }[] }) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {formes.map((f, i) => (
        <Forme key={i} {...f} decalage={Math.sin((frame + i * 37) / 34) * 18} rotation={frame * (i % 2 ? 0.12 : -0.1)} />
      ))}
    </AbsoluteFill>
  );
}

function Forme({ x, y, r, couleur, de = 0, carre, anneau, decalage, rotation }: { x: number; y: number; r: number; couleur: string; de?: number; carre?: boolean; anneau?: boolean; decalage: number; rotation: number }) {
  const p = useRessort(de, { amorti: 13, raideur: 90 });
  const taille = r * 2 * p;
  return (
    <div style={{
      position: 'absolute', left: x - taille / 2, top: y - taille / 2 + decalage, width: taille, height: taille,
      borderRadius: carre ? 0 : '50%', background: anneau ? 'transparent' : couleur, border: anneau ? `${Math.max(1, r * 0.16 * p)}px solid ${couleur}` : undefined,
      transform: `rotate(${carre ? rotation + 12 : 0}deg)`,
    }} />
  );
}

/** Un nombre qui défile jusqu'à sa valeur. */
export function Compteur({ jusqua, de, duree = 24 }: { jusqua: number; de: number; duree?: number }) {
  const p = useProgres(de, duree, Easing.out(Easing.cubic));
  return <>{Math.round(jusqua * p)}</>;
}

/** Un trait qui se dessine de gauche à droite (soulignés, barres). */
export function Trait({ de, duree = 10, epaisseur, couleur, style }: { de: number; duree?: number; epaisseur: number; couleur: string; style?: CSSProperties }) {
  const p = useProgres(de, duree);
  return <div style={{ height: epaisseur, background: couleur, transformOrigin: 'left center', transform: `scaleX(${p})`, ...style }} />;
}

export function Coche({ taille, couleur, de, epaisseur = 5 }: { taille: number; couleur: string; de: number; epaisseur?: number }) {
  const p = useProgres(de, 9);
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 12.5l5 5L20 6.5" stroke={couleur} strokeWidth={epaisseur * 24 / taille * 2} strokeLinecap="square" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - p} />
    </svg>
  );
}

export function Fleche({ taille, couleur }: { taille: number; couleur: string }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke={couleur} strokeWidth="2.5" strokeLinecap="square" aria-hidden="true">
      <path d="M3 12h17M13 5l7 7-7 7" />
    </svg>
  );
}
