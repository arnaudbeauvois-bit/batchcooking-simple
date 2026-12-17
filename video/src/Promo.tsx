// La vidéo complète : dix scènes qui se chevauchent, chacune entrant en bande de couleur sur la précédente.

import type { ComponentType } from 'react';
import { AbsoluteFill, Sequence } from 'remotion';
import { CHEVAUCHEMENT, Police } from './outils';
import { Adresse, Avantages, Courses, Gestes, LaPhrase, Menu, Minuteurs, Promesse, Sonne, Textures } from './scenes';

const SCENES: [string, ComponentType, number][] = [
  ['La promesse', Promesse, 100],
  ['Deux textures', Textures, 160],
  ['La phrase', LaPhrase, 160],
  ['Le menu', Menu, 130],
  ['Les courses', Courses, 130],
  ['Un geste à la fois', Gestes, 100],
  ['Les minuteurs', Minuteurs, 100],
  ['Le micro-ondes', Sonne, 100],
  ['Les avantages', Avantages, 120],
  ["L'adresse", Adresse, 130],
];

const DEBUTS = SCENES.reduce<number[]>((acc, [, , d], i) => [...acc, i === 0 ? 0 : acc[i - 1]! + SCENES[i - 1]![2] - CHEVAUCHEMENT], []);
export const DUREE = DEBUTS[DEBUTS.length - 1]! + SCENES[SCENES.length - 1]![2];
export const FPS = 30;

export function Promo() {
  return (
    <Police>
      <AbsoluteFill style={{ background: '#141414' }}>
        {SCENES.map(([nom, Composant, duree], i) => (
          <Sequence key={nom} name={nom} from={DEBUTS[i]} durationInFrames={duree}>
            <Composant />
          </Sequence>
        ))}
      </AbsoluteFill>
    </Police>
  );
}
