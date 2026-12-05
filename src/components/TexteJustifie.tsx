import { typographier } from '@/lib/typographie';
import styles from './TexteJustifie.module.css';

/**
 * Classe d'un bloc justifié (pages légales). Chaque bloc porte aussi
 * data-justifie, pour que ReglageJustifie en règle les fins de ligne.
 */
export const classeJustifie = styles.justifie;

/**
 * Adresses web et courriels : jamais de césure (Chrome coupait « nfireport.-com »).
 * Un courriel peut seulement passer à la ligne après « @ », sans tiret : sinon,
 * sur iPhone, la ligne qui le précède se creusait de blancs de 40 à 50 px
 * (« écrivez à ⏎ contact@nfireport.com », vu le 05/12/2026).
 */
const ADRESSE = /((?:https?:\/\/)?[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?:https?:\/\/)?(?:www\.)?[\w-]+(?:\.[\w-]+)*\.(?:com|ne|org|net|fr|int|gov)(?:\/[^\s,;)]*)?)/g;

/**
 * Texte d'une page légale, justifié sur tous les écrans : ponctuation et
 * guillemets à la française, « n° » collé à son numéro, numéros de texte
 * (« 2017-28 ») insécables, « e-mail » jamais coupé après « e- » (vu sur
 * tablette le 06/12/2026), adresses web et courriels sans césure.
 */
export function texteJustifie(texte: string) {
  const propre = typographier(texte)
    .replace(/\bn°[ \u00a0]*/g, 'n°\u00a0')
    .replace(/(\d)-(?=\d)/g, '$1\u2011')
    .replace(/\b([eE])-mail/g, '$1\u2011mail');
  return propre.split(ADRESSE).map((morceau, rang) => {
    if (rang % 2 === 0) return morceau;
    const arobase = morceau.indexOf('@');
    if (arobase <= 0) {
      return (
        <span key={rang} className="whitespace-nowrap [hyphens:none]">
          {morceau}
        </span>
      );
    }
    return (
      <span key={rang} className="[hyphens:none]">
        <span className="whitespace-nowrap">{morceau.slice(0, arobase + 1)}</span>
        <wbr />
        <span className="whitespace-nowrap">{morceau.slice(arobase + 1)}</span>
      </span>
    );
  });
}
