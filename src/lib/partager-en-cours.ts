/**
 * Fait d'appels lancés ensemble, pour la même clé, une seule exécution : tant
 * que la première n'a pas fini, les suivants reçoivent la même promesse. Une
 * autre clé (un autre compte) lance la sienne, jamais celle d'avant. Une fois
 * finie, réussie ou non, l'appel suivant relance.
 */
export function partagerEnCours<T>(f: (cle: string) => Promise<T>): (cle: string) => Promise<T> {
  let enCours: { cle: string; promesse: Promise<T> } | null = null;
  return (cle) => {
    if (enCours?.cle === cle) return enCours.promesse;
    const promesse = f(cle).finally(() => {
      if (enCours?.promesse === promesse) enCours = null;
    });
    enCours = { cle, promesse };
    return promesse;
  };
}
