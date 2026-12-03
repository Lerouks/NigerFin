import { lireBoursesMonde } from '@/lib/bourses-monde';
import { dateLongueFr } from '@/lib/cours-du-jour';
import { typographieFr } from '@/lib/typographie-fr';
import { Variation } from './DevisesBceao';
import { Repli } from './Repli';

/**
 * « Les Bourses du monde » (03/12/2026, choix de Raouf : « F3 · Deux colonnes »,
 * où ce volet suit ceux de la séance de la BRVM et des devises). Un tableau
 * comme celui des devises : l'indice et sa place, sa valeur en points, sa
 * variation sur un jour. Fermé à l'arrivée ; ancre #bourses-monde.
 */

const nombre = (valeur: number, decimales: number) =>
  new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(valeur);

export async function BoursesMonde({ aujourdhui = new Date() }: { aujourdhui?: Date }) {
  const lignes = await lireBoursesMonde(aujourdhui);
  if (lignes.length === 0) return null;
  const plusRecente = lignes.map((l) => l.date).sort().at(-1)!;

  return (
    <Repli id="bourses-monde" titre="Les Bourses du monde" date={`cours du ${dateLongueFr(plusRecente)}`}>
      <table className="w-full text-[14px]">
        <caption className="sr-only">Les grands indices boursiers du monde, en points, et leur variation sur un jour</caption>
        <thead>
          <tr className="border-b border-black/10 text-left text-[12px] text-gray-500">
            <th scope="col" className="py-2 pr-3 font-medium">Indice</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">En points</th>
            <th scope="col" className="py-2 text-right font-medium">Sur un jour</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/6">
          {lignes.map((l) => (
            <tr key={l.libelle}>
              <th scope="row" className="py-2.5 pr-3 text-left font-medium text-[#111]">
                {l.libelle}
                <span className="block text-[12px] font-normal text-gray-500">
                  {l.date < plusRecente ? `${l.lieu}, au ${dateLongueFr(l.date)}` : l.lieu}
                </span>
              </th>
              <td className="whitespace-nowrap py-2.5 pr-3 text-right tabular-nums text-[#111]">{nombre(l.valeur, 2)}</td>
              <td className="py-2.5 text-right text-[13px] tabular-nums">{l.variation === null ? null : <Variation valeur={l.variation} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-balance text-[13px] text-gray-500">
        {typographieFr('Cours de clôture de chaque Bourse, ou dernier cours connu si la séance est en cours.')}
      </p>
    </Repli>
  );
}
