// Ce que le téléphone doit faire pendant une session : garder l'écran allumé, et sonner si personne ne dort.

import { useEffect, useRef, useState } from 'preact/hooks';

/** Empêche la mise en veille tant que `actif`. Renvoie faux si le téléphone ne sait pas ou ne veut pas. */
export function useEcranAllume(actif: boolean): boolean {
  const [tenu, setTenu] = useState(true);
  useEffect(() => {
    if (!actif) return;
    if (!('wakeLock' in navigator)) { setTenu(false); return; }
    let verrou: WakeLockSentinel | null = null;
    let fini = false;
    const tenir = async () => {
      if (document.visibilityState !== 'visible' || (verrou && !verrou.released)) return;
      try {
        verrou = await navigator.wakeLock.request('screen');
        if (fini) void verrou.release(); else setTenu(true);
      } catch {
        setTenu(false); // batterie faible, page en arrière-plan
      }
    };
    void tenir();
    // Le navigateur relâche l'écran quand on change d'application : on le reprend au retour.
    document.addEventListener('visibilitychange', tenir);
    return () => { fini = true; document.removeEventListener('visibilitychange', tenir); void verrou?.release(); };
  }, [actif]);
  return tenu;
}

let audio: AudioContext | null = null;
/** À appeler sur un vrai appui : les navigateurs n'autorisent le son qu'après un geste de la personne. */
export function preparerSon(): void {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
  } catch { /* pas de son sur cet appareil */ }
}

/** Trois notes douces, et une vibration quand l'appareil sait vibrer. */
export function sonner(): void {
  navigator.vibrate?.([180, 90, 180]);
  if (!audio) return;
  const t0 = audio.currentTime + 0.05;
  for (const [i, f] of [523, 659, 784].entries()) {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t0 + i * 0.24);
    g.gain.linearRampToValueAtTime(0.35, t0 + i * 0.24 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + i * 0.24 + 0.7);
    o.connect(g).connect(audio.destination);
    o.start(t0 + i * 0.24);
    o.stop(t0 + i * 0.24 + 0.75);
  }
}

/** Vrai pendant quelques secondes chaque fois qu'une cuisson de plus se termine. Sonne si `avecSon`. */
export function useSonnerie(finies: string[], avecSon: boolean): boolean {
  const vues = useRef<Set<string> | null>(null);
  const [appel, setAppel] = useState(0);
  const cle = finies.join('|');
  useEffect(() => {
    const avant = vues.current;
    vues.current = new Set(finies);
    // Au chargement de la page, ce qui a déjà fini ne sonne pas une deuxième fois.
    if (!avant || !finies.some((id) => !avant.has(id))) return;
    if (avecSon) sonner();
    setAppel(Date.now());
  }, [cle]);
  useEffect(() => {
    if (!appel) return;
    const id = setTimeout(() => setAppel(0), 6000);
    return () => clearTimeout(id);
  }, [appel]);
  return appel > 0;
}
