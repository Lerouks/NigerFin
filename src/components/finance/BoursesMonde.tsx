import { auJourFr } from '@/lib/bourse';
import { lireBoursesMonde } from '@/lib/bourses-monde';
import { dateLongueFr } from '@/lib/cours-du-jour';
import { typographieFr } from '@/lib/typographie-fr';
import { Carte } from './Carte';
import { SourcesDesCours } from './SourcesDesCours';
import { TableauDesCours } from './TableauDesCours';

/**
 * « Bourses du monde » (03/12/2026, les cinq indices choisis par Raouf), carte
 * de la page Bourse depuis le 04/12/2026 (maquette « S1 · Tableau de bord ») :
 * l'indice et sa place, sa valeur en points, sa variation sur un jour et la
 * courbe de son dernier mois. Ancre #bourses-monde.
 */

const nombre = (valeur: number, decimales: number) =>
  new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(valeur);

export async function BoursesMonde({ aujourdhui = new Date(), className }: { aujourdhui?: Date; className?: string }) {
  const lignes = await lireBoursesMonde(aujourdhui);
  if (lignes.length === 0) return null;
  const plusRecente = lignes.map((l) => l.date).sort().at(-1)!;

  return (
    <Carte
      id="bourses-monde"
      className={className}
      titre="Bourses du monde"
      date={`cours du ${dateLongueFr(plusRecente)}`}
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
          precision: l.date < plusRecente ? `${l.lieu}, ${auJourFr(l.date)}` : l.lieu,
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
