import { VariationDuJour } from '@/components/data/VariationDuJour';
import { getCoursDuJour, type Cours, type PointDeCours } from '@/lib/cours-du-jour';
import { paragrapheFr, premierDuMois } from '@/lib/typographie-fr';
import { MentionCours } from './MentionCours';
import { SourcesDesCours, type SourceDeCours } from './SourcesDesCours';

/**
 * « Les cours du jour », en tête de la page Finance (maquette validée le
 * 24/11/2026). Huit tuiles : dollar, naira, BRVM Composite, BOA Niger (ajouté
 * le 25/11/2026, seule société nigérienne cotée), or, Brent, puis l'euro et le
 * taux directeur de la BCEAO (25/11/2026), qui ne bougent pas chaque jour.
 * Une tuile dont la source est en panne disparaît ; le bloc entier disparaît
 * s'il ne reste que l'euro. Les sources s'ouvrent par le bouton « Sources »
 * (choix de Raouf le 24/11/2026, à la place d'un paragraphe sous les tuiles).
 * La page Marchés, qui l'ouvrait aussi, est supprimée le 02/12/2026 : son
 * détail (séance de la BRVM, devises de la BCEAO) se replie sous cette carte.
 */

const nombre = (valeur: number, decimales: number) =>
  new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(valeur);

const dateLongue = (iso: string) =>
  premierDuMois(new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }));

const dateCourte = (iso: string) =>
  premierDuMois(new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }));

/**
 * Colonnes en pleine largeur : une seule rangée jusqu'à six cours. Sept cours
 * ne tiennent sur une rangée qu'à partir de 1 160 px de carte (en dessous,
 * « BRVM Composite » sortirait de sa colonne) : quatre colonnes avant. Huit
 * cours font deux rangées de quatre : huit colonnes serreraient « 655,957 FCFA »
 * au point de renvoyer l'unité dessous.
 *
 * Depuis le 03/12/2026, les colonnes suivent la largeur de la carte et non
 * celle de l'écran (requêtes de conteneur) : à partir de 1 280 px, la carte
 * passe dans la colonne de droite de Finance (choix de Raouf : « F3 · Deux
 * colonnes »), où elle garde deux colonnes comme sur téléphone. Les seuils
 * (540, 900, 1 160 px de carte) tombent là où tombaient ceux de l'écran (640,
 * 1 024, 1 280 px) quand la carte occupe toute la largeur.
 */
const COLONNES_LARGES: Record<number, string> = {
  2: '@min-[900px]:grid-cols-2',
  3: '@min-[900px]:grid-cols-3',
  4: '@min-[900px]:grid-cols-4',
  5: '@min-[900px]:grid-cols-5',
  6: '@min-[900px]:grid-cols-6',
  7: '@min-[900px]:grid-cols-4 @min-[1160px]:grid-cols-7',
  8: '@min-[900px]:grid-cols-4',
};

/** Bordure de séparation : jamais sur la première tuile d'une rangée (2, 3, puis 4 à 8 colonnes). */
function separation(index: number, total: number): string {
  const colonnesLarges = total >= 7 ? 4 : total;
  return [
    index % 2 === 0 ? 'border-l-0 pl-0' : 'border-l pl-3',
    index % 3 === 0 ? '@min-[540px]:border-l-0 @min-[540px]:pl-0' : '@min-[540px]:border-l @min-[540px]:pl-4',
    index % colonnesLarges === 0 ? '@min-[900px]:border-l-0 @min-[900px]:pl-0' : '@min-[900px]:border-l @min-[900px]:pl-4',
    total === 7 ? (index === 0 ? '@min-[1160px]:border-l-0 @min-[1160px]:pl-0' : '@min-[1160px]:border-l @min-[1160px]:pl-4') : '',
  ].join(' ');
}

/** Courbe d'un mois, à l'échelle du temps ; le dernier point est marqué. */
function Courbe({ serie, description }: { serie: PointDeCours[]; description?: string }) {
  if (serie.length < 2) {
    // L'euro ne bouge pas : un filet pointillé à la place de la courbe.
    return <div aria-hidden="true" className="mt-3 h-8 mr-1 border-b border-dashed border-gray-300" />;
  }
  const L = 100;
  const H = 30;
  const MARGE = 3;
  const t0 = Date.parse(serie[0]!.date);
  const t1 = Date.parse(serie.at(-1)!.date);
  const valeurs = serie.map((p) => p.valeur);
  const min = Math.min(...valeurs);
  const max = Math.max(...valeurs);
  const x = (date: string) => (t1 === t0 ? L : ((Date.parse(date) - t0) / (t1 - t0)) * L);
  const y = (v: number) => (max === min ? H / 2 : MARGE + (1 - (v - min) / (max - min)) * (H - 2 * MARGE));
  const trace = serie.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(2)} ${y(p.valeur).toFixed(2)}`).join(' ');
  const dernier = serie.at(-1)!;
  return (
    <div className="relative mt-3 mr-1 h-8" role="img" aria-label={description}>
      <svg viewBox={`0 0 ${L} ${H}`} preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
        <path
          d={trace}
          fill="none"
          stroke="#6b7280"
          strokeWidth="1.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        aria-hidden="true"
        className="absolute h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#111] ring-2 ring-white"
        style={{ left: '100%', top: `${((y(dernier.valeur) / H) * 100).toFixed(2)}%` }}
      />
    </div>
  );
}

/** Les sources des cours affichés, dans l'ordre des tuiles : chaque cours dit d'où il vient. */
function sourcesDesCours(cours: Cours[]): SourceDeCours[] {
  return cours.map((c) => ({ cours: c.libelle, source: paragrapheFr(c.source, 24) }));
}

export async function CoursDuJour() {
  const cours = await getCoursDuJour();
  if (cours.length < 2) return null;

  const dates = cours.map((c) => c.date).filter((d): d is string => Boolean(d)).sort();
  const plusRecente = dates.at(-1)!;

  return (
    <section id="cours-du-jour" aria-labelledby="cours-du-jour-titre" className="@container scroll-mt-20 lg:scroll-mt-32 rounded-xl border border-black/10 bg-white px-4 py-5 sm:px-6 sm:py-6">
      <header className="relative flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id="cours-du-jour-titre" className="text-[18px] sm:text-[19px] font-bold tracking-tight text-[#111]">
            Les cours du jour
          </h2>
          <p className="text-[13px] text-gray-500">{dateLongue(plusRecente)}</p>
        </div>
        <SourcesDesCours sources={sourcesDesCours(cours)} mention={<MentionCours />} />
      </header>

      <div className={`mt-5 grid grid-cols-2 gap-y-6 @min-[540px]:grid-cols-3 ${COLONNES_LARGES[cours.length] ?? '@min-[900px]:grid-cols-6'}`}>
        {cours.map((c, index) => (
          <div key={c.cle} className={`min-w-0 border-black/8 pr-2 sm:pr-3 ${separation(index, cours.length)}`}>
            <p className="whitespace-nowrap text-[13px] text-gray-500">{c.libelle}</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-1">
              <span className="text-[19px] min-[360px]:text-[21px] sm:text-[23px] font-bold leading-tight tracking-tight tabular-nums text-[#111]">
                {nombre(c.valeur, c.decimales)}
              </span>
              <span className="text-[13px] text-gray-500">{c.unite}</span>
            </p>
            {/* Le même affichage que l'encadré de l'accueil et des articles (02/12/2026). En 12 px
                sous 360 px : « depuis mars 2026 » (111 px en 13 px) dépassait les 106 px de la
                seconde colonne d'un téléphone de 320 px et finissait sur « mars 2026 » seul. */}
            <VariationDuJour variation={c.variation} mention={c.mention} className="mt-0.5 block text-[12px] min-[360px]:text-[13px]" />
            {c.date && c.date < plusRecente ? (
              <p className="text-[12px] text-gray-400">au {dateCourte(c.date)}</p>
            ) : null}
            <Courbe serie={c.serie} description={c.descriptionCourbe} />
          </div>
        ))}
      </div>

    </section>
  );
}
