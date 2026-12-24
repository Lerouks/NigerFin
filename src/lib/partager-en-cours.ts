/**
 * Fait d'appels lancés ensemble une seule exécution : tant que la première n'a
 * pas fini, les suivants reçoivent la même promesse. Une fois finie, réussie ou
 * non, l'appel suivant relance.
 */
export function partagerEnCours<T>(f: () => Promise<T>): () => Promise<T> {
  let enCours: Promise<T> | null = null;
  return () => {
    if (!enCours) {
      enCours = f().finally(() => {
        enCours = null;
      });
    }
    return enCours;
  };
}
