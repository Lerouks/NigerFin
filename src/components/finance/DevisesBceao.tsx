import { PAGE_COURS_BCE, type SourceDevises } from '@/lib/bce';
import { PAGE_CBN } from '@/lib/cbn';
import { PAGE_COURS_BCEAO, type CoursBceao } from '@/lib/bceao';
import {
  PARITE_EURO_FCFA,
  ageEnJours,
  dateLongueFr,
  dernierMois,
  getCoursDuJour,
  getDevisesDuJour,
  serieDevise,
  type Cours,
  type PointDeCours,
} from '@/lib/cours-du-jour';
import { auJourFr } from '@/lib/bourse';
import { typographieFr } from '@/lib/typographie-fr';
import { Carte } from './Carte';
import { SourcesDesCours } from './SourcesDesCours';
import { TableauDesCours } from './TableauDesCours';

/**
 * « Le franc CFA » : les cours de référence des grandes monnaies du monde en
 * FCFA, chaque jour ouvré, avec leur courbe du dernier mois (carte de la page
 * Bourse, maquette « S1 · Tableau de bord » choisie par le propriétaire le 04/12/2026).
 * Fait pour la page Marchés le 25/11/2026 (« Le franc CFA face aux devises »),
 * replié sous les cours de Finance du 02/12 au 04/12/2026. Depuis le
 * 03/12/2026, le plus récent des cours de la BCEAO et de ceux de la Banque
 * centrale européenne convertis par la parité fixe (les mêmes chiffres, que la
 * BCEAO publie environ deux jours plus tard) ; la phrase sous le tableau nomme
 * celui qui est affiché. La variation se compare au jour publié précédent. Sans
 * cours de moins de dix jours, la carte disparaît.
 */

const NB = '\u00a0';

/**
 * Nom de la devise chez la BCEAO, nom affiché (court, comme dans le bandeau des
 * cours du jour), et nombre d'unités par ligne. Après l'euro, les quatre autres
 * grandes monnaies du monde, celles du panier du FMI (choix du propriétaire,
 * 02/12/2026 : « que dollar eur chinoi c deja bon […] un peu les 5 plus fortes
 * c bon »). Il voulait aussi le rouble « si y'a » : la BCEAO ne le publie pas
 * (vérifié le 02/12/2026 sur ses 27 devises), donc il n'y est pas. Le naira
 * (« naira et tt c important ») suit le dollar : la BCEAO ne le publie pas non
 * plus, il vient de la Banque centrale du Nigeria, avec le chiffre exact de la
 * tuile « 100 nairas » des cours du jour.
 */
const DEVISES: { nom: string; libelle: string; unites: number }[] = [
  { nom: 'Dollar us', libelle: 'Dollar', unites: 1 },
  { nom: 'Yuan chinois', libelle: 'Yuan', unites: 1 },
  { nom: 'Livre sterling', libelle: 'Livre sterling', unites: 1 },
  { nom: 'Yen japonais', libelle: `100${NB}yens`, unites: 100 },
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
  /** Le dernier mois, pour la ligne entière (cent yens) ; absent pour l'euro, à parité fixe. */
  serie?: PointDeCours[];
}

/**
 * Les lignes du tableau, euro en tête, le naira (tuile des cours du jour)
 * après le dollar ; vide sans cours récent de la BCEAO.
 */
export function lignesDevises(
  jours: CoursBceao[],
  naira: (Pick<Cours, 'valeur' | 'variation' | 'date'> & { serie?: PointDeCours[] }) | null = null,
): LigneDevise[] {
  const dernier = jours.at(-1);
  const precedent = jours.at(-2);
  if (!dernier) return [];
  const lignes: LigneDevise[] = [{ libelle: 'Euro', valeur: PARITE_EURO_FCFA, variation: null }];
  for (const d of DEVISES) {
    const valeur = dernier.devises[d.nom];
    if (valeur === undefined) continue;
    const avant = precedent?.devises[d.nom];
    const serie = dernierMois(serieDevise(jours, d.nom)).map((p) => ({ date: p.date, valeur: p.valeur * d.unites }));
    lignes.push({
      libelle: d.libelle,
      valeur: valeur * d.unites,
      variation: avant ? ((valeur - avant) / avant) * 100 : null,
      ...(serie.length > 1 ? { serie } : {}),
    });
    if (d.nom === 'Dollar us' && naira) {
      lignes.push({
        libelle: `100${NB}nairas`,
        valeur: naira.valeur,
        variation: naira.variation,
        ...(naira.date && naira.date !== dernier.date ? { date: naira.date } : {}),
        ...(naira.serie && naira.serie.length > 1 ? { serie: naira.serie } : {}),
      });
    }
  }
  return lignes;
}

/** Le tableau des devises et sa source, sous le titre de la carte. */
function CorpsDevises({ lignes, avecNaira, source }: { lignes: LigneDevise[]; avecNaira: boolean; source: SourceDevises }) {
  const origine =
    source === 'bce'
      ? 'cours de référence de la Banque centrale européenne convertis par la parité fixe'
      : 'cours de référence de la BCEAO';
  return (
    <div>
      <TableauDesCours
        legende={
          avecNaira
            ? `Valeur en francs CFA de chaque devise : ${origine}, et de la Banque centrale du Nigeria pour le naira ; variation sur un jour et courbe sur un mois`
            : `Valeur en francs CFA de chaque devise : ${origine} ; variation sur un jour et courbe sur un mois`
        }
        // « Prix en FCFA » : une flèche verte dit que la devise coûte plus cher, pas une bonne nouvelle (validé le 04/12/2026).
        colonnes={['Devise', 'Prix en FCFA']}
        lignes={lignes.map((l) => ({
          libelle: l.libelle,
          precision: l.date ? auJourFr(l.date) : null,
          valeur: nombre(l.valeur, l.libelle === 'Euro' ? 3 : 2),
          variation: l.variation,
          mention: l.libelle === 'Euro' ? 'parité fixe' : null,
          serie: l.serie,
          descriptionCourbe: l.serie
            ? `${l.libelle} sur un mois : de ${nombre(l.serie[0]!.valeur, 2)} à ${nombre(l.serie.at(-1)!.valeur, 2)} FCFA`
            : undefined,
        }))}
      />
    </div>
  );
}

/** La carte « Le franc CFA » de la page Bourse ; ancre #devises-bceao. */
/** D'où viennent les cours du tableau, dans le bouton « Sources » de la carte. */
function NoteDevises({ avecNaira, source }: { avecNaira: boolean; source: SourceDevises }) {
  return (
    <>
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
    </>
  );
}

export async function DevisesBceao({ aujourdhui = new Date(), className }: { aujourdhui?: Date; className?: string }) {
  // Les mêmes lectures que la tuile du dollar, pour que la page ne montre
  // jamais deux dollars différents (04/12/2026).
  const [devises, cours] = await Promise.all([
    getDevisesDuJour(aujourdhui).catch(() => null),
    getCoursDuJour(aujourdhui).catch(() => [] as Cours[]),
  ]);
  const naira = cours.find((c) => c.cle === 'naira') ?? null;
  const dernier = devises?.jours.at(-1);
  if (!devises || !dernier || ageEnJours(dernier.date, aujourdhui) > 10) return null;
  return (
    <Carte
      id="devises-bceao"
      className={className}
      titre="Le franc CFA"
      date={`cours du ${dateLongueFr(dernier.date)}`}
      droite={<SourcesDesCours sources={[]} mention={<NoteDevises avecNaira={naira !== null} source={devises.source} />} />}
    >
      <CorpsDevises lignes={lignesDevises(devises.jours, naira)} avecNaira={naira !== null} source={devises.source} />
    </Carte>
  );
}
