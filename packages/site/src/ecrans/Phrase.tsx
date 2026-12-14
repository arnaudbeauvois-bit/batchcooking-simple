import { nouvelEnfant, type Config } from '../etat.ts';
import { duree, pluriel } from '../format.ts';
import { Lien, useNav, type Ecran as NomEcran } from '../navigation.tsx';
import { Action, Ecran, Pied, Plus } from '../ui.tsx';
import { jamaisEnMots, nommer, repasEnMots } from '../vue.ts';
import type { Modifier } from './Reglages.tsx';

export function Phrase({ config, modifier, grand, courses }: {
  config: Config; modifier: Modifier; grand: boolean; courses: NomEcran;
}) {
  const nav = useNav();
  const n = config.enfants.length;
  const deux = config.cuisiniers > 1;
  /** Un nombre ne se sépare pas de ce qu'il compte en fin de ligne. */
  const lier = (s: string) => s.replace(/(\d) (?=\S)/g, '$1\u00a0').replace(/ ½/g, '\u00a0½');
  const repas = lier(repasEnMots(config.repas));
  const jamais = jamaisEnMots(config);
  const ajouter = () => {
    modifier((c) => ({ ...c, enfants: [...c.enfants, nouvelEnfant(8)] }));
    nav.aller('enfant', n);
  };
  return (
    <Ecran
      ton="noir"
      classe="phrase"
      pied={(
        <Pied>
          {grand
            ? <Action vers={courses} ton="jaune" icone="fleche">Faire les courses</Action>
            : <Action vers="plats" ton="jaune" icone="fleche">Voir les plats</Action>}
        </Pied>
      )}
    >
      <h1 tabIndex={-1} class={n > 3 || (jamais?.length ?? 0) > 60 ? 'longue' : ''}>
        Je cuisine pour{' '}
        {config.enfants.map((e, i) => (
          <span key={i}>
            {i > 0 && (i === n - 1 ? ' et ' : ', ')}
            <Lien vers="enfant" arg={i} class="mot-jaune">{lier(nommer(e))}</Lien>
          </span>
        ))}. {deux ? 'Il nous faut' : 'Il me faut'}{' '}
        <Lien vers="repas" class="mot-orange">{repas || 'des repas, à choisir'}</Lien>, en moins de{' '}
        <Lien vers="temps" class="mot-ciel">{duree(config.dureeMin).replace(/ /g, '\u00a0')}, {deux ? 'à\u00a0deux' : 'en\u00a0solo'}</Lien>, avec{' '}
        <Lien vers="appareils" class="mot-ciel">{lier(pluriel(config.equipement.length, 'appareil'))}</Lien>.{' '}
        <Lien vers="gouts" arg={n === 1 ? 0 : ''} class="mot-rose">
          {jamais ?? (n === 1 && config.enfants[0]!.prenom.trim() ? `${nommer(config.enfants[0]!)} mange de tout` : 'On mange de tout')}
        </Lien>.
      </h1>
      <div class="bas-de-corps">
        {n < 6 && <button type="button" class="ajout" onClick={ajouter}><Plus taille={22} /> Ajouter un enfant</button>}
        <p class="aide">Touchez un mot souligné pour le changer.</p>
      </div>
    </Ecran>
  );
}
