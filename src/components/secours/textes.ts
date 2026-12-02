import { NAV_ENTRIES } from '@/lib/navigation';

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
