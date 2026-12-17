import { Composition } from 'remotion';
import { DUREE, FPS, Promo } from './Promo';

/** Format vertical des Reels, TikTok et Shorts. */
export function Racine() {
  return <Composition id="Promo" component={Promo} durationInFrames={DUREE} fps={FPS} width={1080} height={1920} />;
}
