import { render } from 'preact';
import { App } from './App.tsx';
import './styles.css';

const zone = document.getElementById('app')!;
zone.replaceChildren(); // le texte d'attente de la page laisse la place au site
render(<App />, zone);
