import { PAGE_COURS_BCE, coursBce, coursLesPlusRecents, type SourceDevises } from '@/lib/bce';
import { PAGE_COURS_BCEAO, coursBceaoSurPeriode, type CoursBceao } from '@/lib/bceao';
import { PAGE_CBN } from '@/lib/cbn';
import { PARITE_EURO_FCFA, dateLongueFr, getCoursDuJour, type Cours } from '@/lib/cours-du-jour';
import { typographieFr } from '@/lib/typographie-fr';
import { Repli } from './Repli';

/**
 * « Le franc CFA face aux devises » : les cours de référence des cinq grandes
 * monnaies du monde, chaque jour ouvré. Fait pour la page Marchés le
 * 25/11/2026, replié sous les cours du jour de la page Finance depuis la
 * suppression de Marchés (02/12/2026). Depuis le 03/12/2026, le plus récent des
 * cours de la BCEAO et de ceux de la Banque centrale européenne convertis par
 * la parité fixe (les mêmes chiffres, que la BCEAO publie environ deux jours
 * plus tard) ; la phrase sous le tableau nomme celui qui est affiché. La
 * variation se compare au jour publié précédent. Sans cours de moins de dix
 * jours, le bloc disparaît.
 */

const NB = ' ';
const MOINS = '−';
const JOUR_MS = 86_400_000;

/**
 * Nom de la devise chez la BCEAO, nom affiché, et nombre d'unités par ligne.
 * Après l'euro, les quatre autres grandes monnaies du monde, celles du panier
 * du FMI (choix de Raouf, 02/12/2026 : « que dollar eur chinoi c deja bon […]
 * un peu les 5 plus fortes c bon »). Il voulait aussi le rouble « si y'a » :
 * la BCEAO ne le publie pas (vérifié le 02/12/2026 sur ses 27 devises), donc
 * il n'y est pas. Le naira (« naira et tt c important ») suit le dollar : la
 * BCEAO ne le publie pas non plus, il vient de la Banque centrale du Nigeria,
 * avec le chiffre exact de la tuile « 100 nairas » des cours du jour.
 */
const DEVISES: { nom: string; libelle: string; unites: number }[] = [
  { nom: 'Dollar us', libelle: 'Dollar américain', unites: 1 },
  { nom: 'Yuan chinois', libelle: 'Yuan chinois', unites: 1 },
  { nom: 'Livre sterling', libelle: 'Livre sterling', unites: 1 },
  { nom: 'Yen japonais', libelle: `100${NB}yens japonais`, unites: 100 },
];

const nombre = (valeur: number, decimales: number) =>
  new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(valeur);

export interface LigneDevise {
  libelle: string;
  valeur: number;
  /** Variation en % depuis le jour publié précédent ; null sans jour précédent. */
  variation: number | null;
  /** Date du cours quand elle diffère de celle du tableau (le naira, publié par la Banque centrale du Nigeria). */
  date?: string;
}

/**
 * Les lignes du tableau, euro en tête, le naira (tuile des cours du jour)
 * après le dollar ; vide sans cours récent de la BCEAO.
 */
export function lignesDevises(
  jours: CoursBceao[],
  naira: Pick<Cours, 'valeur' | 'variation' | 'date'> | null = null,
): LigneDevise[] {
  const dernier = jours.at(-1);
  const precedent = jours.at(-2);
  if (!dernier) return [];
  const lignes: LigneDevise[] = [{ libelle: 'Euro', valeur: PARITE_EURO_FCFA, variation: null }];
  for (const d of DEVISES) {
    const valeur = dernier.devises[d.nom];
    if (valeur === undefined) continue;
    const avant = precedent?.devises[d.nom];
    lignes.push({
      libelle: d.libelle,
      valeur: valeur * d.unites,
      variation: avant ? ((valeur - avant) / avant) * 100 : null,
    });
    if (d.nom === 'Dollar us' && naira) {
      lignes.push({
        libelle: `100${NB}nairas`,
        valeur: naira.valeur,
        variation: naira.variation,
        ...(naira.date && naira.date !== dernier.date ? { date: naira.date } : {}),
      });
    }
  }
  return lignes;
}

/** Variation sur un jour, en vert ou en rouge (aussi dans « Les Bourses du monde »). */
export function Variation({ valeur }: { valeur: number | null }) {
  if (valeur === null) return <span className="text-gray-500">parité fixe</span>;
  if (Math.abs(valeur) < 0.005) return <span className="text-gray-500">inchangé</span>;
  const hausse = valeur > 0;
  return (
    <span className={`whitespace-nowrap font-semibold ${hausse ? 'text-emerald-700' : 'text-red-700'}`}>
      <span aria-hidden="true">{hausse ? '▲' : '▼'} </span>
      <span className="sr-only">{hausse ? 'En hausse de' : 'En baisse de'} </span>
      {`${hausse ? '+' : MOINS}${nombre(Math.abs(valeur), 2)}${NB}%`}
    </span>
  );
}

/** Le tableau des devises et sa source, sans titre : le titre est porté par le bloc qui le contient. */
function CorpsDevises({ lignes, avecNaira, source }: { lignes: LigneDevise[]; avecNaira: boolean; source: SourceDevises }) {
  const origine =
    source === 'bce'
      ? 'cours de référence de la Banque centrale européenne convertis par la parité fixe'
      : 'cours de référence de la BCEAO';
  return (
    <div>
      <table className="w-full text-[14px]">
        <caption className="sr-only">
          {avecNaira
            ? `Valeur en francs CFA de chaque devise : ${origine}, et de la Banque centrale du Nigeria pour le naira`
            : `Valeur en francs CFA de chaque devise : ${origine}`}
        </caption>
        <thead>
          <tr className="border-b border-black/10 text-left text-[12px] text-gray-500">
            <th scope="col" className="py-2 pr-3 font-medium">Devise</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">En FCFA</th>
            <th scope="col" className="py-2 text-right font-medium">Sur un jour</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/6">
          {lignes.map((l) => (
            <tr key={l.libelle}>
              <th scope="row" className="py-2.5 pr-3 text-left font-medium text-[#111]">
                {l.libelle}
                {l.date ? <span className="block text-[12px] font-normal text-gray-500">au {dateLongueFr(l.date)}</span> : null}
              </th>
              <td className="py-2.5 pr-3 text-right tabular-nums text-[#111]">{nombre(l.valeur, l.libelle === 'Euro' ? 3 : 2)}</td>
              <td className="py-2.5 text-right text-[13px] tabular-nums">
                <Variation valeur={l.variation} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {/* Lignes équilibrées : à 360 px, « fixe ; le naira, » restait seul sur une ligne à moitié vide (03/12/2026). */}
      <p className="mt-4 text-balance text-[13px] text-gray-500">
        {source === 'bce' ? (
          <>
            {typographieFr('Cours de référence de la')}
            {NB}
            <a href={PAGE_COURS_BCE} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[#111]">
              Banque centrale européenne
            </a>
            {typographieFr(', convertis en FCFA par la parité fixe')}
          </>
        ) : (
          <>
            {typographieFr('Cours de référence publiés par la')}
            {NB}
            <a href={PAGE_COURS_BCEAO} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[#111]">
              BCEAO
            </a>
          </>
        )}
        {avecNaira ? (
          <>
            {'\u00a0'}; {typographieFr('le naira, par la')}
            {/* « la » reste avec le nom de la banque, qui ne se coupe pas : sinon « par la » ou « Nigeria. » finissent seuls en bout de ligne. */}
            {NB}
            <a href={PAGE_CBN} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[#111]">
              {`Banque${NB}centrale${NB}du${NB}Nigeria`}
            </a>
          </>
        ) : null}
        .
      </p>
    </div>
  );
}

/** Le volet « Le franc CFA face aux devises », fermé sous les cours du jour de Finance ; ancre #devises-bceao. */
export async function DevisesBceao({ aujourdhui = new Date() }: { aujourdhui?: Date }) {
  const [joursBceao, joursBce, cours] = await Promise.all([
    coursBceaoSurPeriode(aujourdhui, 14).catch(() => [] as CoursBceao[]),
    coursBce().catch(() => [] as CoursBceao[]),
    getCoursDuJour().catch(() => [] as Cours[]),
  ]);
  const naira = cours.find((c) => c.cle === 'naira') ?? null;
  const devises = coursLesPlusRecents(joursBceao, joursBce);
  const dernier = devises?.jours.at(-1);
  if (!devises || !dernier || Date.parse(aujourdhui.toISOString().slice(0, 10)) - Date.parse(dernier.date) > 10 * JOUR_MS) {
    return null;
  }
  return (
    <Repli id="devises-bceao" titre="Le franc CFA face aux devises" date={`cours du ${dateLongueFr(dernier.date)}`}>
      <CorpsDevises lignes={lignesDevises(devises.jours, naira)} avecNaira={naira !== null} source={devises.source} />
    </Repli>
  );
}
