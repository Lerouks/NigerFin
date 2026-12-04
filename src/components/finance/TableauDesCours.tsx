import { VariationDuJour } from '@/components/data/VariationDuJour';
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
 * jour, et la courbe de son dernier mois. La courbe s'efface quand la carte est
 * trop étroite pour elle (téléphones de 360 px) plutôt que de serrer les noms.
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
  return (
    // Filets opaques : Safari peint deux fois le filet de l'en-tête sous la
    // première colonne, et un gris transparent y apparaissait plus foncé.
    // Les courbes n'apparaissent qu'à partir de 330 px de carte (l'iPhone 17) :
    // en dessous, elles coupaient « Livre sterling » ou « Euro Stoxx 50 » en deux.
    <table className="mt-3 w-full border-collapse text-[14px]">
      <caption className="sr-only">{legende}</caption>
      <thead>
        <tr className="border-b border-[#e6e6e6] text-[12px] text-gray-500">
          <th scope="col" className="pb-1.5 pr-2 text-left font-normal">{colonnes[0]}</th>
          <th scope="col" className="whitespace-nowrap pb-1.5 text-right font-normal">{colonnes[1]}</th>
          <th scope="col" className="whitespace-nowrap pb-1.5 pl-3 text-right font-normal">Sur un jour</th>
          <th scope="col" className="hidden w-[76px] pb-1.5 @min-[330px]:table-cell">
            <span className="sr-only">Sur un mois</span>
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[#f0f0f0]">
        {lignes.map((l) => (
          <tr key={l.libelle}>
            <th scope="row" className="py-[9px] pr-2 text-left align-middle font-normal text-[#111]">
              {l.libelle}
              {l.precision ? <span className="block text-[12px] text-gray-500">{l.precision}</span> : null}
            </th>
            <td className="whitespace-nowrap py-[9px] text-right align-middle tabular-nums text-[#111]">{l.valeur}</td>
            <td className="whitespace-nowrap py-[9px] pl-3 text-right align-middle text-[13px]">
              <VariationDuJour variation={l.variation} mention={l.mention} />
            </td>
            <td className="hidden w-[76px] py-[9px] pl-2.5 align-middle @min-[330px]:table-cell">
              {l.serie && l.serie.length > 1 ? <PetiteCourbe serie={l.serie} description={l.descriptionCourbe ?? l.libelle} /> : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
