/**
 * Petites marques posées dans l'entrée d'historique courante (01/12/2026).
 *
 * Une page qui ouvre un élément d'après l'adresse (fiche #bceao de Finance,
 * leçon #slug d'Apprendre) le faisait venir en haut de l'écran à chaque
 * affichage, retour arrière compris : le lecteur, revenu d'un article, était
 * ramené sur la fiche au lieu de retrouver l'endroit où il avait laissé la page.
 * On marque donc l'entrée une fois l'élément amené : au retour, il s'ouvre sans
 * déplacer la page, et le navigateur rend la position du lecteur.
 *
 * Next.js range son propre état dans history.state (__NA, l'arbre des routes) ;
 * ses versions de pushState et replaceState le recopient quand on ne le fournit
 * pas. On ne manipule donc ici que les clés du site.
 */

const CLES_DE_NEXT = new Set(['__NA', '__PRIVATE_NEXTJS_INTERNALS_TREE', '__N', '_N']);

/** Les données du site dans l'entrée courante, sans celles de Next.js. */
export function etatDuSite(): Record<string, unknown> {
  const etat: unknown = window.history.state;
  if (!etat || typeof etat !== 'object') return {};
  return Object.fromEntries(Object.entries(etat).filter(([cle]) => !CLES_DE_NEXT.has(cle)));
}

/** L'entrée courante a-t-elle déjà montré cet élément ? */
export function entreeMarquee(cle: string, valeur: string): boolean {
  const etat: unknown = window.history.state;
  return !!etat && typeof etat === 'object' && (etat as Record<string, unknown>)[cle] === valeur;
}

/**
 * Marque l'entrée courante, sans changer l'adresse ni l'état de Next.js. Une
 * entrée sans l'état de Next.js n'est pas marquée : Next.js rechargerait la page
 * au retour vers une entrée qui porte des données mais pas les siennes.
 */
export function marquerEntree(cle: string, valeur: string | null): void {
  const etat: unknown = window.history.state;
  if (!etat || typeof etat !== 'object' || !('__NA' in etat)) return;
  window.history.replaceState({ ...(etat as Record<string, unknown>), [cle]: valeur }, '');
}

let siteHydrateDeja = false;

/**
 * Le site a-t-il fini sa première hydratation ? Après elle, une page est rendue
 * dans le navigateur seulement (clic, retour arrière) : un composant peut alors
 * partir de l'adresse dès son premier rendu (fiche ou leçon de l'ancre déjà
 * ouverte), sans écart avec un rendu du serveur qui n'existe pas. Pendant
 * l'hydratation, il doit au contraire partir de l'état du serveur.
 */
export function siteHydrate(): boolean {
  return siteHydrateDeja;
}

/** Appelé une fois, après l'hydratation de toute la page (MainLayoutShell). */
export function noterSiteHydrate(): void {
  siteHydrateDeja = true;
}
