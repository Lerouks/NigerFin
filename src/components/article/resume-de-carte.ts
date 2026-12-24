import { decouperPhrases } from '@/components/page/texte-regle';
import { MOTS_OUTILS_ETENDUS } from '@/lib/typographie-fr';

/**
 * Au-delà, même une première phrase entière serait trop longue pour une carte :
 * elle est alors coupée sur une fin de mot.
 */
const LONGUEUR_MAX = 240;

const OUTILS = new Set(MOTS_OUTILS_ETENDUS);
/** Ponctuation, guillemet ou parenthèse qui ne précède jamais le « … » d'une coupe. */
const FIN_A_RETIRER = /[\s,;:.!?\u2026\u00ab\u00bb(\u2013-]+$/u;

/** Vrai quand le dernier mot d'un groupe (« dans le », soudé) ne peut pas finir le résumé. */
function finFautive(groupe: string): boolean {
  const dernier = groupe.split(/[\u00a0\u202f]/).pop() ?? '';
  return !dernier || OUTILS.has(dernier.toLocaleLowerCase('fr')) || /[\u2019']$/.test(dernier);
}

/**
 * Le résumé d'un article tel que l'affichent ses cartes (rubriques, accueil,
 * articles similaires) : sa première phrase, entière, la même sur tous les
 * écrans. Avant le 23/12/2026, le résumé était coupé par le navigateur au bout
 * de deux ou trois lignes, donc à un endroit différent sur chaque écran, et
 * finissait par « BRVM.… », « Ormuz,… » ou au milieu d'un mot (« Tillabé… »,
 * « logistiqu… »). Une phrase entière se lit seule : jamais de « … » après
 * elle. Seule une première phrase de plus de 240 signes est coupée, sur une
 * fin de mot, sans ponctuation ni petit mot (« de », « la ») avant le « … ».
 */
export function resumeDeCarte(resume: string | null | undefined, longueurMax = LONGUEUR_MAX): string {
  // Retours à la ligne et blancs répétés ramenés à une espace ; les insécables restent.
  const texte = (resume ?? '').replace(/[ \t\r\n]+/g, ' ').trim();
  if (!texte) return '';
  const premiere = decouperPhrases(texte)[0] ?? texte;
  if (premiere.length <= longueurMax) return premiere;
  const groupes = premiere.slice(0, longueurMax + 1).split(' ');
  // Le dernier morceau n'est un mot entier que si la coupe tombe sur une espace.
  if (premiere[longueurMax] !== ' ') groupes.pop();
  while (groupes.length > 1) {
    const dernier = groupes[groupes.length - 1]!.replace(FIN_A_RETIRER, '');
    if (!finFautive(dernier)) {
      groupes[groupes.length - 1] = dernier;
      break;
    }
    groupes.pop();
  }
  return `${groupes.join(' ')}\u2026`;
}
