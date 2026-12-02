import { NAV_ENTRIES } from '@/lib/navigation';
import { souderPronomsEtAdverbes, typographieFr } from '@/lib/typographie-fr';

/** Texte passé au régleur des lignes (même méthode que les titres de l'accueil). */
export function regle(texte: string): { __html: string } {
  return {
    __html: souderPronomsEtAdverbes(typographieFr(texte)).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
  };
}

/** Plusieurs phrases, chacune sur sa ligne (span.phrase en bloc, vu par le régleur). */
export function phrasesReglees(phrases: string[]): { __html: string } {
  return { __html: phrases.map((p) => `<span class="phrase block">${regle(p).__html}</span>`).join('') };
}

/**
 * Phrase courte des rubriques qui n'ont pas de sous-titre dans le menu
 * (planche du 02/12/2026). Économie et Finance gardent celui du menu.
 */
const DETAILS: Readonly<Record<string, string>> = {
  '/niger': 'Le pays en chiffres',
  '/apprendre': 'Les cours, leçon par leçon',
  '/simulateurs': 'Salaire, emprunt, budget',
};

/** Les rubriques du menu, dans son ordre : la liste suit le menu s'il change. */
export const RUBRIQUES_SECOURS = NAV_ENTRIES.map((e) => ({
  href: e.path,
  label: e.label,
  detail: e.subtitle ?? DETAILS[e.path] ?? null,
}));
