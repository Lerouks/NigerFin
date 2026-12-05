/**
 * Mesure de la page d'attente, partagée entre le serveur (script du premier
 * affichage) et le navigateur (ReglageAffiche). Fichier sans « use client » :
 * un composant serveur ne peut lire une valeur exportée par un fichier client.
 */

export const ID_PAGE_ATTENTE = 'nfi-attente';
export const ID_BAS_ATTENTE = 'nfi-attente-bas';

/**
 * Hauteur de tout ce qui n'est pas la photo : l'inscription, sa marge, les
 * marges de la page et une respiration de 16 px. La photo prend tout le reste
 * de l'écran (attente.module.css, --nfi-reserve).
 *
 * Le même calcul tourne une première fois dans SCRIPT_PREMIER_AFFICHAGE : les
 * deux doivent rester identiques.
 */
export function reserve(page: HTMLElement, bas: HTMLElement): number {
  const p = getComputedStyle(page);
  const b = getComputedStyle(bas);
  return Math.ceil(
    bas.offsetHeight + parseFloat(b.marginTop) + parseFloat(p.paddingTop) + parseFloat(p.paddingBottom) + 16,
  );
}

/**
 * Premier calcul, dans la page envoyée par le serveur, avant que le navigateur
 * ne l'affiche : sans lui, la photo changerait de taille au chargement.
 */
export const SCRIPT_PREMIER_AFFICHAGE = `(function(){var p=document.getElementById('${ID_PAGE_ATTENTE}'),b=document.getElementById('${ID_BAS_ATTENTE}');if(!p||!b)return;var s=getComputedStyle(p),t=getComputedStyle(b);document.documentElement.style.setProperty('--nfi-reserve',Math.ceil(b.offsetHeight+parseFloat(t.marginTop)+parseFloat(s.paddingTop)+parseFloat(s.paddingBottom)+16)+'px')})()`;
