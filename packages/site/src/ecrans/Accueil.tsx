import { catalogue } from '../donnees.ts';
import { Action, Assiette, Ecran } from '../ui.tsx';

export const NOM = 'Mon Petit Batch';
const recette = (id: string) => catalogue.recettes.find((r) => r.id === id) ?? catalogue.recettes[0]!;

export function Accueil({ connu }: { connu: boolean }) {
  return (
    <Ecran
      ton="jaune"
      classe="accueil"
      pied={(
        <div class="pied sans-sommaire">
          {connu && <Action vers="phrase" ton="blanc">Modifier</Action>}
          {connu
            ? <Action vers="menu" icone="fleche">Reprendre mon menu</Action>
            : <Action vers="phrase" icone="fleche">Commencer</Action>}
        </div>
      )}
    >
      <div class="une">
        <div class="une-texte">
          <p class="marque">{NOM}</p>
          <h1>Le batch cooking des bébés et des enfants</h1>
          <p>De 4 mois à 6 ans. Gratuit, sans compte.</p>
        </div>
        <div class="une-assiettes">
          <Assiette recette={recette('boulettes-lentilles-corail-tomate')} decor />
          <Assiette recette={recette('carotte-poulet-riz')} decor />
        </div>
      </div>
      <APropos />
    </Ecran>
  );
}

function APropos() {
  return (
    <div class="a-propos">
      <h2>Une session, tous les repas de la semaine</h2>
      <p>
        Dites qui mange, ce qu'il y a dans votre cuisine et le temps que vous avez. {NOM} compose un menu équilibré
        parmi {catalogue.recettes.length} recettes, choisies pour partager les mêmes légumes : on épluche une fois, on
        cuisine plusieurs plats. Vous obtenez la liste de courses et le déroulé minuté, seul ou à deux.{' '}
        <a href="sessions/">Voir des sessions toutes prêtes</a>, par âge, par fratrie ou selon votre cuisine.
      </p>
      <h2>Une recette, plusieurs âges</h2>
      <p>
        La même recette sert le bébé en pleine diversification et l'aîné : purée lisse, écrasé ou morceaux, avec la
        bonne portion pour chacun. Les allergies et les goûts de chaque enfant sont respectés.
      </p>
      <h2>À lire avant de cuisiner</h2>
      <p>
        <strong>Ce site ne remplace pas un avis médical.</strong> Les règles d'âge, de conservation et de quantité de
        viande s'appuient sur les repères officiels, dont le guide{' '}
        <a href="https://www.mangerbouger.fr/content/show/1500/file/Brochure-SPF-Mangerbougerfr.pdf" rel="noopener">
          « Pas à pas, votre enfant mange comme un grand »
        </a>{' '}
        de Santé publique France. Les tailles de portion sont des estimations. Les recettes ont été rédigées avec l'aide
        d'une IA : elles n'ont été ni testées en cuisine, ni relues par un professionnel de santé. En cas d'allergie,
        vérifiez toujours les étiquettes ; en cas de prématurité ou de doute, demandez conseil à votre médecin.
      </p>
      <h2>Vos données</h2>
      <p>
        Pas de compte, pas de publicité. Vos choix restent sur votre appareil. Un lien partagé contient les prénoms, âges
        et allergies saisis : envoyez-le seulement à quelqu'un de confiance. Les visites sont comptées sans cookie avec
        GoatCounter, hébergé en Europe : il ne conserve aucune adresse IP et ne reçoit ni prénom, ni âge, ni réglage.
      </p>
      <p class="petit">
        <a href="https://github.com/arnaudbeauvois-bit/batchcooking-simple/issues" rel="noopener">Signaler une erreur dans une recette</a>.
        Hébergement : GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.
      </p>
    </div>
  );
}
