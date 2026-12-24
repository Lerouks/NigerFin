import { VariationDuJour } from '@/components/data/VariationDuJour';
import { dateLongueFr, getCoursDuJour, type Cours } from '@/lib/cours-du-jour';
import { paragrapheFr, premierDuMois } from '@/lib/typographie-fr';
import { MentionCours } from './MentionCours';
import { SourcesDesCours, type SourceDeCours } from './SourcesDesCours';

/**
 * « Les cours du jour », en tête de la page Bourse depuis le 04/12/2026
 * (maquette « S1 · Tableau de bord », choisie par le propriétaire) : un bandeau des huit
 * cours, la BRVM en tête, sans courbe (les courbes sont dans les cartes du
 * dessous). Faite pour Finance le 24/11/2026 : dollar, naira, BRVM Composite,
 * BOA Niger (25/11/2026, seule société nigérienne cotée), or, Brent, puis
 * l'euro et le taux directeur de la BCEAO, qui ne bougent pas chaque jour.
 * Une source en panne retire son cours ; le bandeau disparaît s'il ne reste
 * que l'euro. Les sources s'ouvrent par le bouton « Sources » (choix du propriétaire
 * le 24/11/2026, à la place d'un paragraphe sous les cours).
 */

const nombre = (valeur: number, decimales: number) =>
  new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(valeur);

/**
 * « mardi 22 décembre 2026 » : avec l'année, comme la date des autres cartes de
 * la page (« cours du 22 décembre 2026 »). Sans elle, le bandeau était la seule
 * date de la page à n'en pas avoir (23/12/2026).
 */
const dateLongue = (iso: string) =>
  `${new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { weekday: 'long', timeZone: 'UTC' })} ${dateLongueFr(iso)}`;

const dateCourte = (iso: string) =>
  premierDuMois(new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }));

/** L'ordre du bandeau sur la page Bourse : la BRVM d'abord. */
const ORDRE: Cours['cle'][] = ['brvm', 'boan', 'dollar', 'naira', 'or', 'brent', 'euro', 'taux'];

/**
 * Deux colonnes sur téléphone, quatre dès 640 px, les huit sur une ligne dès
 * 1 280 px. Un filet sépare deux cours d'une même rangée, jamais avant le
 * premier d'une rangée ; le dernier d'une rangée n'a pas de marge à droite
 * (sur un iPhone SE, « depuis mars 2026 » laissait sinon « depuis » seul).
 */
function separation(index: number, nombre: number): string {
  return [
    index % 2 === 0 ? 'pl-0 pr-3' : 'border-l pl-3 pr-0',
    index % 4 === 0 ? 'sm:border-l-0 sm:pl-0' : 'sm:border-l sm:pl-[14px]',
    index % 4 === 3 ? 'sm:pr-0' : 'sm:pr-3',
    index === 0 ? 'xl:border-l-0 xl:pl-0' : 'xl:border-l xl:pl-[14px]',
    index === nombre - 1 ? 'xl:pr-0' : 'xl:pr-3',
  ].join(' ');
}

/** Les sources des cours affichés, dans l'ordre des tuiles : chaque cours dit d'où il vient. */
export function sourcesDesCours(cours: Cours[]): SourceDeCours[] {
  return cours.map((c) => ({ cours: c.libelle, source: paragrapheFr(c.source, 24) }));
}

export async function CoursDuJour() {
  const tous = await getCoursDuJour();
  if (tous.length < 2) return null;
  const cours = [...tous].sort((a, b) => ORDRE.indexOf(a.cle) - ORDRE.indexOf(b.cle));

  const dates = cours.map((c) => c.date).filter((d): d is string => Boolean(d)).sort();
  const plusRecente = dates.at(-1)!;

  return (
    <section id="cours-du-jour" aria-labelledby="cours-du-jour-titre" className="scroll-mt-20 lg:scroll-mt-32 rounded-xl border border-black/10 bg-white px-4 py-5 sm:p-6">
      <header className="relative">
        <div className="flex items-center justify-between gap-3">
          <h2 id="cours-du-jour-titre" className="min-w-0 text-[16px] font-semibold leading-snug text-[#111]">
            Les cours du jour
          </h2>
          <div className="-my-1 shrink-0">
            <SourcesDesCours sources={sourcesDesCours(cours)} mention={<MentionCours />} />
          </div>
        </div>
        <p className="mt-0.5 text-[13px] text-gray-500">{dateLongue(plusRecente)}</p>
      </header>

      <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8">
        {cours.map((c, index) => (
          <div key={c.cle} className={`min-w-0 border-t border-black/8 py-3 xl:border-t-0 xl:py-1 ${separation(index, cours.length)}`}>
            <p className="text-[13px] leading-snug text-gray-500">{c.libelle}</p>
            <p className="mt-0.5 whitespace-nowrap">
              <span className="text-[19px] font-bold leading-tight tracking-tight tabular-nums text-[#111]">{nombre(c.valeur, c.decimales)}</span>
              <span className="ml-[3px] text-[12px] text-gray-500">{c.unite}</span>
            </p>
            <VariationDuJour variation={c.variation} mention={c.mention} className="mt-px block text-[13px]" />
            {c.date && c.date < plusRecente ? <p className="text-[12px] text-gray-500">au {dateCourte(c.date)}</p> : null}
          </div>
        ))}
      </div>
    </section>
  );
}
