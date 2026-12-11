import { VariationDuJour } from '@/components/data/VariationDuJour';
import { amplitudeCommune } from '@/lib/bourse';
import type { PointDeCours } from '@/lib/cours-du-jour';
import { PetiteCourbe } from './PetiteCourbe';

export interface LigneDeTableau {
  libelle: string;
  /** Sous le libellé : la place d'un indice, l'unité d'un produit, la date d'un cours plus ancien. */
  precision?: string | null;
  /** La valeur, déjà écrite (unité comprise si la colonne n'en donne pas). */
  valeur: string;
  /** Variation en % sur un jour ; null si sans objet. */
  variation: number | null;
  /** À la place de la variation, pour un cours qui ne bouge pas (l'euro, à parité fixe). */
  mention?: string | null;
  /** Le dernier mois, pour la petite courbe. */
  serie?: PointDeCours[];
  descriptionCourbe?: string;
}

/**
 * Les tableaux de la colonne de droite de la page Bourse (le franc CFA, les
 * matières premières, les Bourses du monde) : le cours, sa variation sur un
 * jour, et la courbe de son dernier mois, sur une échelle commune au tableau.
 * La courbe s'efface quand la carte est trop étroite pour elle plutôt que de
 * serrer les noms.
 */
export function TableauDesCours({
  legende,
  colonnes,
  lignes,
}: {
  legende: string;
  colonnes: readonly [string, string];
  lignes: LigneDeTableau[];
}) {
  const amplitude = amplitudeCommune(lignes.map((l) => l.serie ?? []));
  return (
    // Filets opaques : Safari peint deux fois le filet de l'en-tête sous la
    // première colonne, et un gris transparent y apparaissait plus foncé.
    // Les courbes apparaissent dès 293 px de carte (les Android de 360 px en
    // ont 294) : 40 px de courbe dans une colonne de 46 px, et 8 px seulement
    // avant la variation, pour que « Livre sterling », « Euro Stoxx 50 » et
    // « Brent, le baril » tiennent sur une ligne. En dessous, la courbe
    // s'efface plutôt que de couper « baril » seul sur sa ligne (04/12/2026).
    // Sous 262 px environ (téléphone zoomé), le tableau défile dans sa carte au lieu d'élargir la page.
    <div className="mt-3 overflow-x-auto">
    <table className="w-full border-collapse text-[14px]">
      <caption className="sr-only">{legende}</caption>
      <thead>
        <tr className="border-b border-[#e6e6e6] text-[12px] text-gray-500">
          <th scope="col" className="pb-1.5 pr-2 text-left font-normal">{colonnes[0]}</th>
          <th scope="col" className="whitespace-nowrap pb-1.5 text-right font-normal">{colonnes[1]}</th>
          <th scope="col" className="whitespace-nowrap pb-1.5 pl-2 text-right font-normal">1 jour</th>
          {/* « 1 mois » visible : une courbe sans titre ne disait pas sur quelle durée elle portait. */}
          <th scope="col" className="hidden w-[46px] whitespace-nowrap pb-1.5 pl-1.5 text-right font-normal @min-[293px]:table-cell">
            1 mois
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[#f0f0f0]">
        {lignes.map((l) => (
          <tr key={l.libelle}>
            {/* 4 px avant le cours (et non 8) : à 360 px, « Brent, le baril » tient alors sur sa ligne (04/12/2026). */}
            <th scope="row" className="py-[9px] pr-1 text-left align-middle font-normal text-[#111]">
              {/* Le nom ne se coupe jamais (« Euro » seul puis « Stoxx 50 » à 360 px) ; la précision peut aller à la ligne. */}
              <span className="whitespace-nowrap">{l.libelle}</span>
              {l.precision ? <span className="block text-[12px] text-gray-500">{l.precision}</span> : null}
            </th>
            <td className="whitespace-nowrap py-[9px] text-right align-middle tabular-nums text-[#111]">{l.valeur}</td>
            <td className="whitespace-nowrap py-[9px] pl-2 text-right align-middle text-[13px]">
              <VariationDuJour variation={l.variation} mention={l.mention} />
            </td>
            <td className="hidden w-[46px] py-[9px] pl-1.5 align-middle @min-[293px]:table-cell">
              {l.serie && l.serie.length > 1 ? (
                <PetiteCourbe serie={l.serie} description={l.descriptionCourbe ?? l.libelle} amplitude={amplitude} />
              ) : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}
