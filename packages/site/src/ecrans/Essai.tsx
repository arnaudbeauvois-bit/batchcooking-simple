// L'essai de la cuisine pas à pas : les plats qu'elle connaît, pour cette famille. Le menu en cours est mis de côté.

import { menuEssai, type PlaceMenu, type TypeRepas } from '@batchcooking/engine';
import { catalogue } from '../donnees.ts';
import { versDemande, type Config } from '../etat.ts';
import { Lien, useNav } from '../navigation.tsx';
import { Action, Ecran, Fleche, Pied } from '../ui.tsx';
import { enLettres, enumerer, prenomDe } from '../vue.ts';

/**
 * Réglages de l'essai : les plats décrits geste par geste, un dessert s'il n'y en avait pas, une seule personne, et
 * cinq jours au plus pour une première fois.
 */
export function configEssai(c: Config): { config: Config; menu: PlaceMenu[] } {
  const dessert: TypeRepas = c.repas.dessert > 0 || c.repas.gouter === 0 ? 'dessert' : 'gouter';
  const menu = menuEssai(versDemande({ ...c, cuisiniers: 1, menu: null }), catalogue, dessert);
  const a = (t: TypeRepas) => menu.some((p) => p.type === t);
  const repas = { dejeuner: a('dejeuner') ? Math.min(c.repas.dejeuner || 4, 5) : 0, dessert: 0, gouter: 0 };
  if (a(dessert)) repas[dessert] = Math.min(c.repas[dessert] || 3, 5);
  return { config: { ...c, cuisiniers: 1, repas, menu }, menu };
}

/** Invitation, en haut du déroulé minuté. */
export function InvitationEssai() {
  return (
    <Lien vers="cuisine" arg="essai" class="invitation">
      <span><span class="moyen">Nouveau : cuisinez pas à pas</span><span class="detail">Un geste à la fois, avec les minuteurs. À essayer avec quatre plats.</span></span><Fleche />
    </Lien>
  );
}

export function Essai({ config, essayer }: { config: Config; essayer: (c: Config) => void }) {
  const nav = useNav();
  const { config: nouvelle, menu } = configEssai(config);
  return (
    <Ecran
      ton="bleu"
      pied={(
        <Pied>
          {menu.length
            ? <Action ton="jaune" icone="fleche" onClick={() => { essayer(nouvelle); nav.aller('menu'); }}>Prendre ces plats</Action>
            : <Action vers="cuisine" retour>Retour à la cuisine</Action>}
        </Pied>
      )}
    >
      <h1 tabIndex={-1} class="enorme">La cuisine, un geste à la fois.</h1>
      <p class="chapo">
        Le site vous dit quoi faire, dans l'ordre, et surveille les cuissons. C'est un essai : pour l'instant, il
        connaît {enLettres(catalogue.fiches.size).toLowerCase()} plats.
      </p>
      {menu.length > 0 ? (
        <div>
          <h2>{menu.length > 1 ? `${enLettres(menu.length)} vont à votre famille` : 'Un seul va à votre famille'}</h2>
          <ul class="plats-essai">
            {menu.map((p) => (
              <li key={p.id}>
                <span class="moyen">{catalogue.recettes.find((r) => r.id === p.id)!.nom}</span>
                {config.enfants.length > 1 && <span class="detail">{enumerer(p.enfants.map((i) => prenomDe(config, i)))}</span>}
              </li>
            ))}
          </ul>
        </div>
      ) : <p class="chapo">Aucun ne convient à votre famille : âge, allergies ou appareils. Gardez le déroulé minuté, d'autres plats suivront.</p>}
      {menu.length > 0 && <p class="bas-de-corps petit">Vos plats actuels sont mis de côté : vous les retrouverez quand vous voudrez.</p>}
    </Ecran>
  );
}
