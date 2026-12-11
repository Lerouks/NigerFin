import { societeBrvm } from '@/data/societes-brvm';
import { lireSeanceComplete, SYMBOLE_BOA_NIGER, type ActionBrvm, type SeanceComplete } from '@/lib/brvm-seances';
import { ageEnJours, dateLongueFr, getCoursDuJour, getHistoriqueBrvm, type Cours, type PointDeCours } from '@/lib/cours-du-jour';
import { Carte } from './Carte';
import { SourcesDesCours } from './SourcesDesCours';
import { GraphiqueBrvm } from './GraphiqueBrvm';

/**
 * La carte « La BRVM » de la page Bourse (maquette « S1 · Tableau de bord »,
 * choisie par Raouf le 04/12/2026) : la BRVM Composite et son graphique, puis
 * la séance telle que la BRVM la publie après la clôture : la capitalisation,
 * BOA Niger et les plus fortes hausses et baisses. Le bloc des quatre indices
 * (Composite, BRVM 30, Prestige, Principal) en est retiré le 04/12/2026 (Raouf,
 * en le montrant : « nn ca enleve ») ; la Composite reste en tête du graphique.
 * La séance, faite pour la page Marchés le 25/11/2026, était repliée sous les
 * cours de Finance du 02/12 au 04/12/2026. La liste des 48 actions cotées en a
 * été retirée le 03/12/2026 (Raouf : « supprime completment Les 48 actions
 * cotées »). La séance est relevée chaque soir de séance par
 * /api/cron/releve-brvm ; plus vieille que dix jours, elle n'est plus affichée.
 */

const NB = ' ';
const MOINS = '−';

const nombre = (valeur: number, decimales: number) =>
  new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(valeur);

/** Un montant en FCFA en milliards, sans décimale au-delà de cent milliards. */
function milliards(fcfa: number): string {
  const m = fcfa / 1e9;
  return `${nombre(m, m >= 100 ? 0 : 1)}${NB}milliards de${NB}FCFA`;
}

function Variation({ valeur, className = '' }: { valeur: number; className?: string }) {
  if (Math.abs(valeur) < 0.005) return <span className={`whitespace-nowrap text-gray-500 ${className}`}>inchangé</span>;
  const hausse = valeur > 0;
  return (
    <span className={`whitespace-nowrap font-semibold tabular-nums ${hausse ? 'text-emerald-700' : 'text-red-700'} ${className}`}>
      <span aria-hidden="true">{hausse ? '▲' : '▼'} </span>
      <span className="sr-only">{hausse ? 'En hausse de' : 'En baisse de'} </span>
      {`${hausse ? '+' : MOINS}${nombre(Math.abs(valeur), 2)}${NB}%`}
    </span>
  );
}

/** Les cinq plus fortes hausses et baisses de la séance (une action inchangée n'y figure pas). */
export function palmares(actions: ActionBrvm[]): { hausses: ActionBrvm[]; baisses: ActionBrvm[] } {
  const tri = [...actions].sort((a, b) => b.variation - a.variation || a.symbole.localeCompare(b.symbole));
  return {
    hausses: tri.filter((a) => a.variation > 0).slice(0, 5),
    baisses: tri.filter((a) => a.variation < 0).reverse().slice(0, 5),
  };
}

/**
 * Un palmarès : symbole, clôture et variation sur une ligne, la société et son
 * pays sur toute la largeur en dessous (des données, pas des phrases). Le nom
 * ne se coupe jamais : sous le symbole seul, dans une colonne étroite, il
 * finissait sur « D'IVOIRE » seul en ligne sur téléphone (03/12/2026).
 */
function ListeActions({ titre, actions }: { titre: string; actions: ActionBrvm[] }) {
  if (actions.length === 0) return null;
  return (
    <div>
      <h3 className="text-[14px] font-semibold text-[#111]">{titre}</h3>
      <ul className="mt-2 divide-y divide-black/6 text-[14px]">
        {actions.map((a) => {
          const societe = societeBrvm(a.symbole, a.nom);
          return (
            <li key={a.symbole} className="grid grid-cols-[1fr_auto_5.5rem] items-baseline gap-x-3 py-2 max-[299px]:gap-x-2">
              <span className="font-semibold text-[#111]">{a.symbole}</span>
              <span className="text-right tabular-nums text-[#111]">
                {nombre(a.cloture, 0)}
                {/* L'unité visible, comme dans le bandeau (validé par Raouf le 04/12/2026). */}
                <span className="text-[12px] text-gray-500">{`${NB}FCFA`}</span>
              </span>
              <span className="text-right text-[13px]">
                <Variation valeur={a.variation} />
              </span>
              <span className="col-span-3 text-[12px] leading-snug text-gray-500">
                <span className="whitespace-nowrap">{societe.nom}</span>
                {societe.pays ? (
                  <>
                    {', '}
                    <span className="whitespace-nowrap">{societe.pays}</span>
                  </>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Le détail de la séance, sans titre : le titre est porté par le bloc qui le contient. */
function CorpsSeance({ seance }: { seance: SeanceComplete }) {
  const { hausses, baisses } = palmares(seance.actions);
  const boan = seance.actions.find((a) => a.symbole === SYMBOLE_BOA_NIGER);

  return (
    <div className="space-y-6">
      {seance.capitalisationActions || seance.valeurTransactions ? (
        <dl className="grid grid-cols-1 gap-3 text-[14px] @min-[520px]:grid-cols-2">
          {seance.capitalisationActions ? (
            <div>
              <dt className="text-[13px] text-gray-500">Valeur en Bourse des sociétés cotées</dt>
              <dd className="font-semibold tabular-nums text-[#111]">{milliards(seance.capitalisationActions)}</dd>
            </div>
          ) : null}
          {seance.valeurTransactions ? (
            <div>
              <dt className="text-[13px] text-gray-500">Échangé pendant la séance</dt>
              <dd className="font-semibold tabular-nums text-[#111]">{milliards(seance.valeurTransactions)}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {boan ? (
        <div className="rounded-lg bg-gray-50 px-4 py-3">
          <p className="text-[14px] font-semibold text-[#111]">{`Bank${NB}of${NB}Africa${NB}Niger`}</p>
          <p className="text-[13px] text-gray-500">la seule société nigérienne cotée</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
            <span className="text-[19px] font-bold tabular-nums text-[#111]">{`${nombre(boan.cloture, 0)}${NB}FCFA`}</span>
            <span className="text-[13px]">
              <Variation valeur={boan.variation} />
            </span>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 @min-[660px]:grid-cols-2">
        <ListeActions titre="Plus fortes hausses" actions={hausses} />
        <ListeActions titre="Plus fortes baisses" actions={baisses} />
      </div>
    </div>
  );
}

/** La carte « La BRVM » de la page Bourse ; ancre #seance-brvm. */
export async function SeanceBrvm({ aujourdhui = new Date(), className }: { aujourdhui?: Date; className?: string }) {
  const [seance, historique, cours] = await Promise.all([
    lireSeanceComplete().catch(() => null),
    getHistoriqueBrvm(aujourdhui).catch(() => [] as PointDeCours[]),
    getCoursDuJour(aujourdhui).catch(() => [] as Cours[]),
  ]);
  // La tuile des cours du jour : la dernière clôture, si elle a moins de dix jours.
  const composite = cours.find((c) => c.cle === 'brvm') ?? null;
  // Le détail de la séance ne s'affiche que s'il est de la même séance que le
  // grand chiffre : le relevé garde le Composite même quand la page des actions
  // de la BRVM ne répond pas, et la carte aurait alors daté d'une séance le
  // chiffre d'une autre (audit du 04/12/2026).
  const seanceRecente =
    seance && ageEnJours(seance.date, aujourdhui) <= 10 && (!composite?.date || seance.date === composite.date) ? seance : null;
  if (!seanceRecente && !composite) return null;
  const date = composite?.date ?? seanceRecente?.date ?? null;

  return (
    <Carte
      id="seance-brvm"
      className={className}
      titre="La BRVM"
      date={date ? `séance du ${dateLongueFr(date)}` : null}
      droite={
        <SourcesDesCours
          sources={[]}
          mention={
            <>
              Cours de clôture publiés par la{' '}
              <a href="https://www.brvm.org/fr/cours-actions/0" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[#111]">
                BRVM
              </a>
              .
            </>
          }
        />
      }
    >
      {composite && historique.length > 1 ? (
        <GraphiqueBrvm serie={historique} valeur={composite.valeur} variationSeance={composite.variation} />
      ) : null}
      {seanceRecente ? (
        <div className="@container mt-[22px] border-t border-black/8 pt-5">
          <CorpsSeance seance={seanceRecente} />
        </div>
      ) : null}
    </Carte>
  );
}
