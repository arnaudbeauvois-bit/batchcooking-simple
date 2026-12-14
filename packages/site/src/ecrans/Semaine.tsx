// La semaine : qui mange quoi et quand, ce qui est au frigo, ce qui est au congélateur, et les étiquettes.

import { TYPES_REPAS, type Rangement, type Session } from '@batchcooking/engine';
import { LIBELLE_REPAS, LIBELLE_TEXTURE } from '../donnees.ts';
import type { Config } from '../etat.ts';
import { dansJours, dansMois, date, pluriel } from '../format.ts';
import { NomPlat } from '../Plat.tsx';
import { Action, Ecran, Pied } from '../ui.tsx';
import { jourDe, majuscule, prenomDe } from '../vue.ts';

interface Props { session: Session; config: Config }

export function Semaine({ session, config, imprimer }: Props & { imprimer: () => void }) {
  const total = (cle: 'frigo' | 'congelateur') => session.rangement.reduce((n, r) => n + r[cle], 0);
  const dernier = Math.max(0, ...session.rangement.flatMap((r) => r.jours));
  return (
    <Ecran
      ton="bleu" classe="semaine-ecran"
      pied={(
        <Pied>
          <Action ton="blanc" onClick={imprimer}>Étiquettes</Action>
          <Action vers="phrase">Nouvelle session</Action>
        </Pied>
      )}
    >
      <header class="large">
        <h1 tabIndex={-1} class="t1">{dernier ? `Tout est prêt jusqu'à ${jourDe(config, dernier)}` : 'La semaine'}</h1>
        <div class="froid">
          <p><span class="nombre">{total('frigo')}</span> au frigo</p>
          <p><span class="nombre">{total('congelateur')}</span> au congélateur</p>
        </div>
      </header>
      <div class="large feuille"><Tableau session={session} config={config} /></div>
      <div class="large feuille">
        <h2>Les étiquettes</h2>
        <p class="aide">Elles portent la date du jour : imprimez-les le jour où vous cuisinez.</p>
        <Etiquettes session={session} config={config} />
      </div>
    </Ecran>
  );
}

export function Tableau({ session, config }: Props) {
  const nbJours = Math.max(0, ...session.rangement.flatMap((r) => r.jours));
  const enfants = [...new Set(session.rangement.map((r) => r.enfant))].sort((a, b) => a - b);
  const auCongel = (r: Rangement, j: number) => j > r.frigoJours;

  return (
    <>
      <p class="aide">
        Les repas des premiers jours restent au frigo. Les autres vont au congélateur : sortez-les la veille et
        laissez-les décongeler au frigo. <span class="congel-icone">❄</span> = à sortir du congélateur la veille.
      </p>
      <div class="tableau-defilant">
        <table class="semaine">
          <thead>
            <tr>
              <th>Jour</th>
              {enfants.map((e) => <th key={e}>{prenomDe(config, e)}</th>)}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: nbJours }, (_, k) => k + 1).map((j) => (
              <tr key={j}>
                <th>{majuscule(jourDe(config, j))}</th>
                {enfants.map((e) => (
                  <td key={e} data-enfant={prenomDe(config, e)}>
                    {TYPES_REPAS.map((type) => {
                      const r = session.rangement.find((x) => x.enfant === e && x.type === type && x.jours.includes(j));
                      return r ? (
                        <div key={type} class="repas-jour">
                          <span class="type">{LIBELLE_REPAS[type].court}</span>
                          <span>
                            <NomPlat id={r.recetteId} />
                            {auCongel(r, j) && <span class="congel-icone" title="À sortir du congélateur la veille"> ❄</span>}
                          </span>
                        </div>
                      ) : null;
                    })}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function Etiquettes({ session, config }: Props) {
  const aujourdHui = new Date();
  return (
      <div class="etiquettes">
        {session.rangement.flatMap((r) => {
          const etiquettes = [];
          const base = (
            <>
              <strong><NomPlat id={r.recetteId} /></strong>
              <span>{prenomDe(config, r.enfant)} · {LIBELLE_TEXTURE[r.texture]} · {r.portionG} g</span>
              <span>Préparé le {date(aujourdHui)}</span>
            </>
          );
          if (r.frigo > 0) {
            etiquettes.push(
              <div key={`${r.recetteId}-${r.enfant}-f`} class="etiquette">
                {base}
                <span class="dlc">Frigo · {pluriel(r.frigo, 'portion')} · avant le {date(dansJours(r.frigoJours, aujourdHui))}</span>
              </div>,
            );
          }
          if (r.congelateur > 0) {
            etiquettes.push(
              <div key={`${r.recetteId}-${r.enfant}-c`} class="etiquette congel">
                {base}
                <span class="dlc">
                  Congélateur · {pluriel(r.congelateur, 'portion')} · avant le {date(dansMois(Math.max(r.congelMois, 0), aujourdHui))}
                </span>
              </div>,
            );
          }
          return etiquettes;
        })}
      </div>
  );
}
