import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { genererSession, menuDeLaSession } from '@batchcooking/engine';
import { catalogue } from './donnees.ts';
import { configDuLien, configInitiale, memoriser, versDemande, type Config } from './etat.ts';
import { Formulaire } from './Formulaire.tsx';
import { Resultats } from './Resultats.tsx';
import { duree, pluriel } from './format.ts';

/** Petite empreinte d'une chaîne, pour nommer les cases cochées d'une session. */
function empreinte(texte: string): string {
  let h = 5381;
  for (let i = 0; i < texte.length; i++) h = ((h << 5) + h + texte.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export function App() {
  const [config, setConfig] = useState<Config>(configInitiale);
  const modifier = (changement: (c: Config) => Config) => setConfig((c) => changement(c));

  /** Changer un critère compose un nouveau menu ; changer un prénom, non. */
  const modifierCriteres = (changement: (c: Config) => Config) => setConfig((c) => {
    const n = changement(c);
    const criteres = (x: Config) => JSON.stringify({
      ...x, nomsCuisiniers: null, menu: null, enfants: x.enfants.map((e) => ({ ...e, prenom: '' })),
    });
    return criteres(n) === criteres(c) ? n : { ...n, menu: null };
  });

  // Ouvrir un autre lien partagé dans le même onglet ne recharge pas la page.
  useEffect(() => {
    const relire = () => {
      const c = configDuLien();
      if (c) setConfig(c);
    };
    addEventListener('hashchange', relire);
    return () => removeEventListener('hashchange', relire);
  }, []);

  // À l'impression, toutes les recettes s'affichent en entier.
  useEffect(() => {
    const ouvrir = () => document.querySelectorAll('details.recette').forEach((d) => ((d as HTMLDetailsElement).open = true));
    addEventListener('beforeprint', ouvrir);
    return () => removeEventListener('beforeprint', ouvrir);
  }, []);

  const { session, erreur } = useMemo(() => {
    try {
      return { session: genererSession(versDemande(config), catalogue), erreur: null };
    } catch (e) {
      console.error(e);
      return { session: null, erreur: (e as Error).message };
    }
  }, [config]);
  useEffect(() => memoriser({ ...config, menu: session ? menuDeLaSession(session) : config.menu }), [config, session]);

  // Sur mobile, une barre en bas d'écran mène aux résultats tant qu'ils ne sont pas visibles.
  const zoneResultats = useRef<HTMLDivElement>(null);
  const [resultatsVisibles, setResultatsVisibles] = useState(false);
  useEffect(() => {
    const zone = zoneResultats.current;
    if (!zone) return;
    const observateur = new IntersectionObserver(([e]) => setResultatsVisibles(!!e?.isIntersecting), { threshold: 0.05 });
    observateur.observe(zone);
    return () => observateur.disconnect();
  }, []);

  // Les cases cochées suivent le contenu de la session : mêmes plats, mêmes portions, mêmes coches.
  const cle = useMemo(() => empreinte(JSON.stringify(
    session?.recettes.map((r) => [r.type, r.recette.id, r.parts.map((p) => [p.enfant, p.repas, p.portionG])]) ?? [],
  )), [session]);

  return (
    <>
      <header class="entete">
        <div class="entete-contenu">
          <h1>Batchcooking <span>Simple</span></h1>
          <p>
            Les repas de vos enfants pour la semaine, préparés en une seule session.
            De la diversification à 6 ans. <strong>Gratuit, sans compte.</strong>
          </p>
        </div>
      </header>
      <main class="page">
        <aside class="colonne-formulaire">
          <Formulaire config={config} modifier={modifierCriteres} />
        </aside>
        <div class="colonne-resultats" id="resultats" ref={zoneResultats}>
          {session
            ? <Resultats session={session} config={config} cle={cle} modifier={modifier} />
            : <div class="resultats vide"><p>Une erreur est survenue : {erreur}</p></div>}
        </div>
      </main>
      {session && session.recettes.length > 0 && (
        <button
          type="button"
          class={`barre-mobile ${resultatsVisibles ? 'cachee' : ''}`}
          onClick={() => zoneResultats.current?.scrollIntoView({ behavior: 'smooth' })}
        >
          <span>{pluriel(session.recettes.length, 'recette')} · {duree(session.planning.dureeTotaleMin)}</span>
          <span>Voir ma session ↓</span>
        </button>
      )}
      <footer class="pied">
        <p>
          <strong>Ce site ne remplace pas un avis médical.</strong> Les règles d'âge, de conservation et de quantité
          de viande s'appuient sur les repères officiels, dont le guide{' '}
          <a href="https://www.mangerbouger.fr/content/show/1500/file/Brochure-SPF-Mangerbougerfr.pdf" rel="noopener">
            « Pas à pas, votre enfant mange comme un grand »
          </a>{' '}
          de Santé publique France. Les tailles de portion sont des estimations. Les recettes ont été
          rédigées avec l'aide d'une IA : elles n'ont été ni testées en cuisine, ni relues par un professionnel de
          santé. En cas d'allergie, vérifiez toujours les étiquettes ; en cas de prématurité ou de doute, demandez
          conseil à votre médecin.
        </p>
        <p>
          Gratuit, sans compte ni publicité · {catalogue.recettes.length} recettes · Vos choix restent sur votre appareil ;
          un lien partagé contient les prénoms, âges et allergies saisis.
        </p>
        <p>
          <a href="https://github.com/arnaudbeauvois-bit/batchcooking-simple/issues" rel="noopener">
            Signaler une erreur dans une recette
          </a>{' '}
          · Hébergement : GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.
        </p>
      </footer>
    </>
  );
}
