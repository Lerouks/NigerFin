import { dateCourteFr } from '@/lib/bourse';
import { dateLongueFr, getCoursDuJour, type Cours } from '@/lib/cours-du-jour';
import { Carte } from './Carte';
import { sourcesDesCours } from './CoursDuJour';
import { SourcesDesCours } from './SourcesDesCours';
import { TableauDesCours, type LigneDeTableau } from './TableauDesCours';

/**
 * « Matières premières », carte de la page Bourse (maquette « S1 · Tableau de
 * bord », choisie par le propriétaire le 04/12/2026) : l'or en FCFA le gramme et le
 * Brent en dollars le baril, les cours mêmes du bandeau des cours du jour, avec
 * la courbe de leur dernier mois. Un cours dont la source est en panne
 * disparaît ; la carte aussi s'il n'en reste aucun.
 */

const NB = ' ';

const nombre = (valeur: number, decimales: number) =>
  new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(valeur);

const PRODUITS: { cle: Cours['cle']; libelle: string; precision: string }[] = [
  { cle: 'or', libelle: 'Or', precision: 'le\u00a0gramme' },
  // « Pétrole » d'abord, le nom du cours ensuite (validé par le propriétaire le 04/12/2026).
  { cle: 'brent', libelle: 'Pétrole', precision: 'Brent, le\u00a0baril' },
];

export async function MatieresPremieres({ aujourdhui = new Date(), className }: { aujourdhui?: Date; className?: string }) {
  const cours = await getCoursDuJour(aujourdhui).catch(() => [] as Cours[]);
  // La date des cours de la carte, comme les autres cartes : sans elle, un
  // pétrole à −5 % ne disait pas de quel jour il était.
  const dateCarte = PRODUITS.map((p) => cours.find((x) => x.cle === p.cle)?.date)
    .filter((d): d is string => Boolean(d))
    .sort()
    .at(-1);
  const lignes: LigneDeTableau[] = [];
  for (const produit of PRODUITS) {
    const c = cours.find((x) => x.cle === produit.cle);
    if (!c) continue;
    lignes.push({
      libelle: produit.libelle,
      // Seul un cours plus ancien que la date de la carte porte la sienne :
      // « le gramme, au 22 décembre » sous « cours du 22 décembre 2026 » se
      // répétait, et la date longue élargissait le tableau, qui défilait de
      // 5 à 16 px sur iPhone SE, Android et iPad (23/12/2026). En date
      // courte, la ligne tient dans la carte même quand elle s'affiche.
      precision: c.date && dateCarte && c.date < dateCarte ? `${produit.precision}, au${NB}${dateCourteFr(c.date).replace(' ', NB)}` : produit.precision,
      valeur: `${nombre(c.valeur, c.decimales)}${NB}${c.unite}`,
      variation: c.variation,
      serie: c.serie,
      descriptionCourbe: c.descriptionCourbe,
    });
  }
  if (lignes.length === 0) return null;

  return (
    <Carte
      id="matieres-premieres"
      className={className}
      titre="Matières premières"
      date={dateCarte ? `cours du ${dateLongueFr(dateCarte)}` : null}
      droite={<SourcesDesCours sources={sourcesDesCours(PRODUITS.flatMap((p) => cours.filter((x) => x.cle === p.cle)))} />}
    >
      <TableauDesCours
        legende="L’or en francs CFA le gramme et le pétrole Brent en dollars le baril : leur cours, leur variation sur un jour et leur courbe sur un mois"
        colonnes={['Produit', 'Cours']}
        lignes={lignes}
      />
    </Carte>
  );
}
