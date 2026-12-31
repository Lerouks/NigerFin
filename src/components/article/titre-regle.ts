import { paragrapheFr } from '@/lib/typographie-fr';
import { regle } from '@/components/page/texte-regle';

/**
 * « Trois fois plus difficile » ne se coupe pas : le nombre reste avec « fois »,
 * et « plus » ou « moins » avec l'adjectif (« Niamey : trois / fois plus
 * difficile » sur iPad mini, « trois fois plus / difficile » sur Android 360,
 * 23/12/2026).
 */
const NOMBRE_ET_FOIS = /\b(?:deux|trois|quatre|cinq|six|sept|huit|neuf|dix|cent|mille)[ \u00a0]fois(?:[ \u00a0](?:plus|moins)[ \u00a0]\S+)?/giu;
const nombreEtFois = (texte: string) => texte.replace(NOMBRE_ET_FOIS, (groupe) => groupe.replace(/ /g, '\u00a0'));

/**
 * Noms de pays en plusieurs mots, jamais coupés (« RDC - Émirats arabes /
 * unis » sur iPhone SE, 23/12/2026). Les mots se suivent par une espace, ou
 * par une insécable déjà posée par regle() (« Afrique du\u00a0Sud »). Le
 * caractère qui précède le nom est capturé, sans lookbehind : la carte est
 * aussi rendue dans le navigateur, et Safari ne lit ce motif que depuis la
 * version 16.4 ; avant, il refusait tout le fichier de script.
 */
const NOMS_DE_PAYS = ['Émirats arabes unis', 'Burkina Faso', 'Côte d’Ivoire', 'Afrique du Sud', 'Arabie saoudite'];
const PAYS = new RegExp(`(^|[^\\p{L}])(${NOMS_DE_PAYS.map((nom) => nom.replace(/ /g, '[ \\u00a0]')).join('|')})(?!\\p{L})`, 'gu');
const paysEntiers = (texte: string) =>
  texte.replace(PAYS, (_, avant: string, nom: string) => `${avant}${nom.replace(/ /g, '\u00a0')}`);

/**
 * Titre d'un article passé au régleur des lignes (<ReglageLignes>), avec les mêmes
 * règles partout où il s'affiche : la une et les rubriques de l'accueil, les cartes
 * des listes et la page de l'article. Avant le 31/12/2026, seules les cartes
 * gardaient « Émirats arabes unis » entier ; la une et la page de l'article le
 * coupaient sur téléphone. `soudure` soude la fin du titre, en signes au plus,
 * quand le régleur ne doit pas la couper.
 */
export function titreRegle(titre: string, soudure = 0): { __html: string } {
  return { __html: paysEntiers(nombreEtFois(regle(soudure > 0 ? paragrapheFr(titre, soudure) : titre).__html)) };
}
