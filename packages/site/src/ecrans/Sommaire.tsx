import { useState } from 'preact/hooks';
import { useInstallation } from '../installer.ts';
import type { Session } from '@batchcooking/engine';
import { lienDePartage, type Config } from '../etat.ts';
import { duree, pluriel } from '../format.ts';
import { Lien, peutReculer, useNav, type Ecran as NomEcran } from '../navigation.tsx';
import { Action, Croix, Ecran, Fleche, Pied, type Ton } from '../ui.tsx';
import { nombreDeBoites, prenomDe } from '../vue.ts';
import { NOM } from './Accueil.tsx';

export function Sommaire({ session, config, reste, courses }: { session: Session; config: Config; reste: number; courses: NomEcran }) {
  const nav = useNav();
  const installation = useInstallation();
  const [consigne, setConsigne] = useState(false);
  const vide = session.recettes.length === 0;
  const famille = config.enfants.length > 2 ? pluriel(config.enfants.length, 'enfant') : config.enfants.map((_, i) => prenomDe(config, i)).join(', ');
  const lignes: [NomEcran, string, string, Ton][] = [
    ['phrase', 'La famille', famille, 'rose'],
    ['menu', 'Les plats', vide ? 'aucun' : pluriel(session.recettes.length, 'choisi'), 'jaune'],
    [courses, 'Les courses', reste ? `${reste} à prendre` : 'tout est pris', 'vert'],
    ['cuisine', 'La cuisine', session.pas ? 'pas à pas' : duree(session.dureeMin), 'orange'],
    ['semaine', 'La semaine', pluriel(nombreDeBoites(session), 'boîte'), 'bleu'],
    ['partager', 'Partager', 'ou imprimer', 'violet'],
  ];
  return (
    <section class="ecran ton-noir sommaire">
      <Lien vers="accueil" class="marque">{NOM}</Lien>
      <h1 tabIndex={-1} class="hors-vue">Sommaire</h1>
      <nav aria-label="Sommaire">
        {lignes.map(([vers, nom, detail, ton]) => (
          <Lien key={nom} vers={vers} class={`ton-${ton}`}><span class="grand">{nom}</span><span>{detail}</span></Lien>
        ))}
        {installation.mode && (
          <button
            type="button" class="installer ton-ciel" aria-expanded={installation.mode === 'apple' ? consigne : undefined}
            onClick={() => (installation.mode === 'invite' ? installation.installer() : setConsigne(!consigne))}
          >
            <span class="grand">Installer</span>
            <span>{installation.mode === 'apple' && consigne ? 'Touchez Partager, puis « Sur l’écran d’accueil »' : 'l’appli, sur l’écran d’accueil'}</span>
          </button>
        )}
      </nav>
      <button type="button" class="fermer" onClick={() => (peutReculer() ? history.back() : nav.aller('phrase'))}><span>Fermer</span><Croix /></button>
    </section>
  );
}

export function Partager({ config, imprimer }: { config: Config; imprimer: (quoi: 'tout' | 'etiquettes') => void }) {
  const [copie, setCopie] = useState<'' | 'ok' | 'non'>('');
  const lien = lienDePartage(config);
  const autre = config.cuisiniers > 1 ? config.nomsCuisiniers[1]?.trim() : '';
  const partager = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `${NOM} : le menu`, url: lien });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(lien);
      setCopie('ok');
    } catch {
      setCopie('non');
    }
  };
  return (
    <Ecran ton="violet" classe="partager" pied={<Pied><Action vers="menu">Retour au menu</Action></Pied>}>
      <h1 tabIndex={-1} class="enorme">Donnez le menu{autre ? ` à ${autre}` : ''}.</h1>
      <div>
        <button type="button" class="rang-lien" onClick={partager}>
          <span><span class="moyen" aria-live="polite">{copie === 'ok' ? 'Lien copié' : 'Envoyer le lien'}</span><span class="detail">plats, courses et cuisine</span></span><Fleche />
        </button>
        {copie === 'non' && <input class="champ-plein" readOnly aria-label="Lien à copier" value={lien} onFocus={(e) => (e.target as HTMLInputElement).select()} />}
        <Lien vers="liste" class="rang-lien">
          <span><span class="moyen">La liste de courses</span><span class="detail">en texte, sans prénoms : copier, envoyer, imprimer</span></span><Fleche />
        </Lien>
        <button type="button" class="rang-lien" onClick={() => imprimer('tout')}>
          <span><span class="moyen">Tout imprimer</span><span class="detail">menu, recettes, courses et déroulé</span></span><Fleche />
        </button>
        <button type="button" class="rang-lien" onClick={() => imprimer('etiquettes')}>
          <span><span class="moyen">Imprimer les étiquettes</span><span class="detail">à coller sur les boîtes</span></span><Fleche />
        </button>
      </div>
      <p class="bilan">
        Le lien contient les prénoms, les âges et les allergies. Rien n'est gardé sur un serveur : envoyez-le seulement à
        quelqu'un de confiance.
      </p>
    </Ecran>
  );
}
