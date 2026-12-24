const NB = ' ';
const MOINS = '−';

const nombre = (valeur: number, decimales: number) =>
  new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(valeur);

/**
 * Hausse ou baisse d'un cours du jour : le triangle et le chiffre en vert ou en
 * rouge, sans pastille ni fond coloré (choix du propriétaire le 02/12/2026, « B ·
 * Flèche et chiffre en couleur »). C'est l'affichage de la carte des cours de
 * la page Finance, repris à l'identique par l'encadré de l'accueil et des
 * articles : mêmes couleurs, même triangle, même écriture du chiffre. La taille
 * du texte vient du bloc qui l'accueille.
 *
 * Un cours qui ne varie pas par nature (l'euro, le taux de la BCEAO) montre sa
 * mention à la place ; une variation non mesurée ne montre rien.
 */
export function VariationDuJour({
  variation,
  mention,
  className = '',
}: {
  variation: number | null;
  mention?: string | null;
  className?: string;
}) {
  if (mention) return <span className={`text-gray-500 ${className}`}>{mention}</span>;
  if (variation === null || !Number.isFinite(variation)) return null;
  if (Math.abs(variation) < 0.005) return <span className={`text-gray-500 ${className}`}>inchangé</span>;
  const hausse = variation > 0;
  return (
    <span className={`font-semibold tabular-nums ${hausse ? 'text-emerald-700' : 'text-red-700'} ${className}`}>
      <span aria-hidden="true">{hausse ? '▲' : '▼'} </span>
      <span className="sr-only">{hausse ? 'En hausse de' : 'En baisse de'} </span>
      {`${hausse ? '+' : MOINS}${nombre(Math.abs(variation), 2)}${NB}%`}
    </span>
  );
}
