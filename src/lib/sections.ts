import { NAVIGATION, getNavigationEntry } from '@/lib/navigation';

/**
 * Metadonnees des sections, DERIVEES de la source unique `navigation.ts`.
 * Ne plus recopier de rubrique a la main ici : ajouter l'entree dans NAVIGATION.
 *
 * Sert notamment aux badges de section sur les articles et aux liens de tag.
 */
export const SECTION_META: Record<string, { label: string; path: string }> =
  Object.fromEntries(
    NAVIGATION.map((entry) => [entry.key, { label: entry.label, path: entry.path }]),
  );

/**
 * L'ancienne rubrique Entreprises mène à la rubrique du menu qui l'accueille
 * (choix du propriétaire, 01/12/2026), jamais à une page qui n'est plus une rubrique :
 * « entreprises » s'affiche Niger et ouvre la page Niger, où les articles sur
 * les entreprises sont rangés, à côté du mur des logos. « marches » est depuis
 * le 04/12/2026 la clé de la rubrique Bourse : son étiquette dit « Bourse » et
 * ouvre /bourse, comme toute rubrique du menu.
 */
SECTION_META.entreprises = {
  label: getNavigationEntry('niger')!.label,
  path: getNavigationEntry('niger')!.path,
};

export interface EtiquetteDeRubrique {
  cle: string;
  label: string;
  path: string;
}

/**
 * Les étiquettes de rubrique d'un article, sans doublon : un article classé à la
 * fois Entreprises et Niger ne montre qu'une étiquette « Niger ».
 */
export function etiquettesDeRubriques(sections: readonly string[]): EtiquetteDeRubrique[] {
  const vues = new Set<string>();
  const etiquettes: EtiquetteDeRubrique[] = [];
  for (const cle of sections) {
    const meta = SECTION_META[cle];
    if (!meta) continue;
    const signature = `${meta.label}|${meta.path}`;
    if (vues.has(signature)) continue;
    vues.add(signature);
    etiquettes.push({ cle, label: meta.label, path: meta.path });
  }
  return etiquettes;
}
