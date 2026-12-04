import type { PointDeCours } from '@/lib/cours-du-jour';

const L = 40;
const H = 26;
const MARGE = { gauche: 2, droite: 5, haut: 5, bas: 5 };

/**
 * La courbe d'un mois d'un cours, dans la dernière colonne des tableaux de la
 * page Bourse : à l'échelle du temps, le dernier point marqué. Rien sans deux
 * points (l'euro, à parité fixe, n'en a pas).
 *
 * `amplitude` est l'écart relatif le plus grand du tableau (0,07 pour 7 %) :
 * toutes les courbes d'un tableau partagent cette échelle, centrées sur leur
 * milieu. Étirée chacune entre son plus bas et son plus haut, une livre qui
 * avait bougé de 0,07 % sur le mois paraissait aussi agitée que le pétrole,
 * à −7 % (audit du 04/12/2026). 40 px de large : à 66, la colonne ne tenait
 * sur aucun téléphone de 393 px ou moins, et les courbes y étaient cachées ;
 * à 48, « le gramme » se coupait en deux sur un Android de 360 px.
 */
export function PetiteCourbe({ serie, description, amplitude }: { serie: PointDeCours[]; description: string; amplitude?: number }) {
  if (serie.length < 2) return null;
  const largeur = L - MARGE.gauche - MARGE.droite;
  const hauteur = H - MARGE.haut - MARGE.bas;
  const t0 = Date.parse(serie[0]!.date);
  const t1 = Date.parse(serie.at(-1)!.date);
  const valeurs = serie.map((p) => p.valeur);
  const min = Math.min(...valeurs);
  const max = Math.max(...valeurs);
  const centre = (min + max) / 2;
  const x = (date: string) => MARGE.gauche + ((Date.parse(date) - t0) / (t1 - t0 || 1)) * largeur;
  const y = (v: number) =>
    MARGE.haut +
    (amplitude && centre > 0
      ? (0.5 - (v - centre) / centre / amplitude) * hauteur
      : max === min
        ? hauteur / 2
        : (1 - (v - min) / (max - min)) * hauteur);
  const trace = serie.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(p.valeur).toFixed(1)}`).join(' ');
  const dernier = serie.at(-1)!;
  return (
    <svg width={L} height={H} viewBox={`0 0 ${L} ${H}`} role="img" aria-label={description} className="block overflow-visible">
      <path d={trace} fill="none" stroke="#6b7280" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(dernier.date).toFixed(1)} cy={y(dernier.valeur).toFixed(1)} r="3" fill="#111" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}
