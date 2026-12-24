/**
 * Le crédit sous chaque photo d'un article (demande du propriétaire du 04/12/2026 :
 * « sur toutes les photos d'article, il doit y avoir comme Source : … »).
 * Le cockpit refuse de publier un article dont une photo n'a pas son crédit ;
 * un brouillon, lui, s'enregistre toujours.
 */

const CADRE_PHOTO = /<figure\b[^>]*data-type="image"[^>]*>[\s\S]*?<\/figure>/gi;

/**
 * Le nombre de photos du texte sans crédit : les cadres (figure
 * data-type="image") sans data-source, et toute image hors d'un cadre, qui n'a
 * nulle part où porter le sien. L'éditeur en refait un cadre dès qu'on rouvre
 * l'article : le champ du crédit apparaît alors sous la photo.
 */
export function photosSansCredit(html: string): number {
  const cadres = html.match(/<figure\b[^>]*data-type="image"[^>]*>/gi) ?? [];
  const cadresSansCredit = cadres.filter((balise) => !/data-source="[^"]*[^"\s][^"]*"/.test(balise)).length;
  const horsCadre = html.replace(CADRE_PHOTO, '').match(/<img\b/gi) ?? [];
  return cadresSansCredit + horsCadre.length;
}

/** La phrase à afficher s'il manque un crédit avant publication, sinon null. */
export function creditManquant(article: { main_image_url?: string | null; main_image_source?: string | null; body?: string | null }): string | null {
  if (article.main_image_url?.trim() && !article.main_image_source?.trim()) {
    return 'Indiquez le crédit de la photo principale (DR si la source est inconnue).';
  }
  const sansCredit = photosSansCredit(article.body ?? '');
  if (sansCredit === 1) {
    return 'Une photo du texte n’a pas de crédit : indiquez-le sous la photo (DR si la source est inconnue).';
  }
  if (sansCredit > 1) {
    return `${sansCredit} photos du texte n’ont pas de crédit : indiquez-le sous chaque photo (DR si la source est inconnue).`;
  }
  return null;
}
