import { render } from 'preact';
import { App } from './App.tsx';
import './styles.css';
import './installer.ts';

// Hors ligne : le service worker (généré à la construction) garde l'appli pour la cuisine sans réseau.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* sans lui, le site marche quand même, en ligne */ });
  });
}

const zone = document.getElementById('app')!;
zone.replaceChildren(); // le texte d'attente de la page laisse la place au site
render(<App />, zone);
