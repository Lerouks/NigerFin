import { societeBrvm } from '@/data/societes-brvm';
import { lireSeanceComplete, SYMBOLE_BOA_NIGER, type ActionBrvm, type SeanceComplete } from '@/lib/brvm-seances';
import { ageEnJours, dateLongueFr, getCoursDuJour, getHistoriqueBrvm, type Cours, type PointDeCours } from '@/lib/cours-du-jour';
import { Carte } from './Carte';
import { GraphiqueBrvm } from './GraphiqueBrvm';

/**
 * La carte « La BRVM » de la page Bourse (maquette « S1 · Tableau de bord »,
 * choisie par Raouf le 04/12/2026) : la BRVM Composite et son graphique, puis
 * la séance telle que la BRVM la publie après la clôture, les quatre grands
 * indices, la capitalisation, BOA Niger et les plus fortes hausses et baisses.
 * La séance, faite pour la page Marchés le 25/11/2026, était repliée sous les
 * cours de Finance du 02/12 au 04/12/2026. La liste des 48 actions cotées en a
 * été retirée le 03/12/2026 (Raouf : « supprime completment Les 48 actions
 * cotées »). La séance est relevée chaque soir de séance par
 * /api/cron/releve-brvm ; plus vieille que dix jours, elle n'est plus affichée.
 */

const NB = ' ';
const MOINS = '−';

/** Les indices montrés, dans cet ordre, sous un nom lisible. */
const INDICES: { nom: RegExp; libelle: string }[] = [
  { nom: /^BRVM\s*-\s*COMPOSITE$/i, libelle: 'BRVM Composite' },
  { nom: /^BRVM-30$/i, libelle: 'BRVM 30' },
  { nom: /^BRVM\s*-\s*PRESTIGE$/i, libelle: 'BRVM Prestige' },
  { nom: /^BRVM\s*-\s*PRINCIPAL$/i, libelle: 'BRVM Principal' },
];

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
            <li key={a.symbole} className="grid grid-cols-[1fr_auto_5.5rem] items-baseline gap-x-3 py-2">
              <span className="font-semibold text-[#111]">{a.symbole}</span>
              <span className="text-right tabular-nums text-[#111]">
                {nombre(a.cloture, 0)}
                <span className="sr-only">{`${NB}FCFA`}</span>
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
  const indices = INDICES.map((i) => ({ ...i, valeur: seance.indices.find((x) => i.nom.test(x.nom)) }))
    .filter((i) => i.valeur)
    .map((i) => ({ libelle: i.libelle, ...i.valeur! }));
  const { hausses, baisses } = palmares(seance.actions);
  const boan = seance.actions.find((a) => a.symbole === SYMBOLE_BOA_NIGER);

  return (
    <div className="space-y-6">
      {indices.length > 0 ? (
        <div className="grid grid-cols-2 gap-y-5 @min-[880px]:grid-cols-4">
          {indices.map((i, index) => (
            <div
              key={i.libelle}
              className={`min-w-0 border-black/8 pr-2 ${index % 2 === 0 ? 'pl-0' : 'border-l pl-3'} ${
                index % 4 === 0 ? '@min-[880px]:border-l-0 @min-[880px]:pl-0' : '@min-[880px]:border-l @min-[880px]:pl-4'
              }`}
            >
              <p className="whitespace-nowrap text-[13px] text-gray-500">{i.libelle}</p>
              <p className="mt-1 text-[19px] min-[360px]:text-[21px] font-bold leading-tight tracking-tight tabular-nums text-[#111]">
                {nombre(i.cloture, 2)}
              </p>
              <p className="mt-0.5 text-[13px]">
                <Variation valeur={i.variation} />
              </p>
              {i.variationAnnee !== null ? (
                <p className="text-[12px] text-gray-500">
                  <span className="whitespace-nowrap">{`${i.variationAnnee >= 0 ? '+' : MOINS}${nombre(Math.abs(i.variationAnnee), 2)}${NB}%`}</span>{' '}
                  <span className="whitespace-nowrap">depuis janvier</span>
                </p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {seance.capitalisationActions || seance.valeurTransactions ? (
        <dl className="grid grid-cols-1 gap-3 border-t border-black/8 pt-4 text-[14px] @min-[520px]:grid-cols-2">
          {seance.capitalisationActions ? (
            <div>
              <dt className="text-[13px] text-gray-500">Capitalisation des actions</dt>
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

      <p className="text-[13px] text-gray-500">
        Cours de clôture publiés par la{' '}
        <a href="https://www.brvm.org/fr/cours-actions/0" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[#111]">
          BRVM
        </a>
        .
      </p>
    </div>
  );
}

/** La carte « La BRVM » de la page Bourse ; ancre #seance-brvm. */
export async function SeanceBrvm({ aujourdhui = new Date() }: { aujourdhui?: Date }) {
  const [seance, historique, cours] = await Promise.all([
    lireSeanceComplete().catch(() => null),
    getHistoriqueBrvm(aujourdhui).catch(() => [] as PointDeCours[]),
    getCoursDuJour(aujourdhui).catch(() => [] as Cours[]),
  ]);
  const seanceRecente = seance && ageEnJours(seance.date, aujourdhui) <= 10 ? seance : null;
  // La tuile des cours du jour : la dernière clôture, si elle a moins de dix jours.
  const composite = cours.find((c) => c.cle === 'brvm') ?? null;
  if (!seanceRecente && !composite) return null;
  const date = seanceRecente?.date ?? composite?.date ?? null;

  return (
    <Carte id="seance-brvm" titre="La BRVM" date={date ? `séance du ${dateLongueFr(date)}` : null}>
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
