import { auJourFr } from '@/lib/bourse';
import { lireBoursesMonde, sansLigneEnRetard } from '@/lib/bourses-monde';
import { dateLongueFr } from '@/lib/cours-du-jour';
import { typographieFr } from '@/lib/typographie-fr';
import { Carte } from './Carte';
import { SourcesDesCours } from './SourcesDesCours';
import { TableauDesCours } from './TableauDesCours';

/**
 * « Bourses du monde » (03/12/2026, les cinq indices choisis par le propriétaire), carte
 * de la page Bourse depuis le 04/12/2026 (maquette « S1 · Tableau de bord ») :
 * l'indice et sa place, sa valeur en points, sa variation sur un jour et la
 * courbe de son dernier mois. Ancre #bourses-monde.
 */

const nombre = (valeur: number, decimales: number) =>
  new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(valeur);

/**
 * La date de l'en-tête : celle du plus grand nombre de lignes, la plus récente
 * en cas d'égalité. Chaque ligne d'une autre date, plus ancienne ou plus
 * récente, porte la sienne. Avant le 23/12/2026, l'en-tête prenait la date la
 * plus récente : un seul indice d'Asie déjà clos suffisait à dater l'en-tête
 * du jour et à faire porter « au 22 décembre » à toutes les autres lignes.
 */
function dateDeLaPlupart(dates: string[]): string {
  const nombre = new Map<string, number>();
  for (const date of dates) nombre.set(date, (nombre.get(date) ?? 0) + 1);
  return [...nombre].sort(([dateA, a], [dateB, b]) => b - a || dateB.localeCompare(dateA))[0]![0];
}

export async function BoursesMonde({ aujourdhui = new Date(), className }: { aujourdhui?: Date; className?: string }) {
  const lignes = sansLigneEnRetard(await lireBoursesMonde(aujourdhui));
  if (lignes.length === 0) return null;
  const dateEnTete = dateDeLaPlupart(lignes.map((l) => l.date));

  return (
    <Carte
      id="bourses-monde"
      className={className}
      titre="Bourses du monde"
      date={`cours du ${dateLongueFr(dateEnTete)}`}
      droite={
        <SourcesDesCours
          sources={[]}
          mention={typographieFr('Cours de clôture de chaque Bourse, ou dernier cours connu si la séance est en cours.')}
        />
      }
    >
      <TableauDesCours
        legende="Les grands indices boursiers du monde, en points, leur variation sur un jour et leur courbe sur un mois"
        colonnes={['Indice', 'En points']}
        lignes={lignes.map((l) => ({
          // Le nombre reste avec son nom : jamais « Euro Stoxx » puis « 50 » seul à la ligne.
          libelle: l.libelle.replace(/ (?=\d+$)/, '\u00a0'),
          precision: l.date !== dateEnTete ? `${l.lieu}, ${auJourFr(l.date)}` : l.lieu,
          valeur: nombre(l.valeur, 2),
          variation: l.variation,
          serie: l.serie,
          descriptionCourbe:
            l.serie.length > 1
              ? `${l.libelle} sur un mois : de ${nombre(l.serie[0]!.valeur, 2)} à ${nombre(l.serie.at(-1)!.valeur, 2)} points`
              : undefined,
        }))}
      />
    </Carte>
  );
}
