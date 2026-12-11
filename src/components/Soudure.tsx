import { Fragment } from 'react';

/**
 * Un texte déjà soudé (par `souder`, `paragrapheFr` ou à la main) dont les soudures
 * cèdent sous 320 px de large (11/12/2026).
 *
 * Aucun téléphone n'est plus étroit que 320 px : cette largeur n'existe que quand
 * le lecteur agrandit le texte (zoom de Safari, zoom de page de Chrome), qui
 * rétrécit d'autant la largeur de la page. Un groupe soudé de trente signes n'y
 * tient plus sur la ligne et ferait déborder la page sur le côté. Chaque groupe
 * soudé devient donc un morceau insécable par le style (`whitespace-nowrap`),
 * que le style libère sous 320 px. Au-dessus, la mise en page est exactement celle
 * des espaces insécables.
 *
 * Seules cèdent les soudures entre deux mots. Celles de la typographie restent :
 * avant « : » et « » », après « « », entre un nombre et son unité.
 *
 * À ne pas employer sous un régleur qui mesure les lignes (TexteJustifie,
 * ReglageLignes, AjusteurLignes) : il lit les espaces insécables du texte.
 */
// Sans lookbehind : les vieux Safari d'iPhone, encore nombreux au Niger, refusent
// tout le script qui en contient un. La lettre d'avant est prise, puis remise.
const ENTRE_DEUX_MOTS = /([\p{L}’'.,;!?)»”]) (?=[\p{L}«(“])/gu;

export function Soudure({ texte }: { texte: string }) {
  const morceaux = texte.split(' ');
  return (
    <>
      {morceaux.map((m, i) => {
        const libre = m.replace(ENTRE_DEUX_MOTS, '$1 ');
        return (
          <Fragment key={i}>
            {i > 0 ? ' ' : null}
            {libre === m ? m : <span className="whitespace-nowrap max-[319px]:whitespace-normal">{libre}</span>}
          </Fragment>
        );
      })}
    </>
  );
}
