const BLOCKED_KEYS = new Set(['a', 'c', 'p', 's', 'x']);

export function buildWatermarkSvgDataUrl(label: string): string {
  const safe = label.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="140"><g transform="rotate(-30 140 70)" fill="rgba(0,0,0,0.07)" font-family="Inter, sans-serif" font-size="14" font-weight="500"><text x="-20" y="30">${safe}</text><text x="60" y="80">${safe}</text><text x="-40" y="130">${safe}</text></g></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Un raccourci d'édition tapé dans un champ (commentaire, recherche)
 * appartient au lecteur : il garde Cmd/Ctrl + A, C, X sur son propre texte.
 * Avant le 23/12/2026, ils étaient bloqués dans toute la page d'un article
 * NFI+. L'impression et l'enregistrement de la page restent bloqués partout.
 */
export const CHAMPS_DE_SAISIE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';
const TOUCHES_D_EDITION = new Set(['a', 'c', 'x']);

export function estDansUnChamp(cible: { closest?: (selecteur: string) => unknown } | null): boolean {
  return typeof cible?.closest === 'function' && cible.closest(CHAMPS_DE_SAISIE) != null;
}

export function isBlockedShortcut(
  e: { ctrlKey: boolean; metaKey: boolean; key: string },
  dansUnChamp = false,
): boolean {
  if (!e.ctrlKey && !e.metaKey) return false;
  const touche = e.key.toLowerCase();
  if (dansUnChamp && TOUCHES_D_EDITION.has(touche)) return false;
  return BLOCKED_KEYS.has(touche);
}
