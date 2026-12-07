/**
 * Ce que cet appareil retient de la newsletter, dans le stockage du
 * navigateur : l'adresse y a été inscrite, la proposition ne revient pas. La
 * clé est celle de l'ancienne fenêtre (NewsletterPopup, retirée le
 * 07/12/2026) : un lecteur déjà inscrit ne se la voit pas reproposer.
 */
const CLE_INSCRIT = 'nfi_newsletter_subscribed';

export function isNewsletterSubscribed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(CLE_INSCRIT) === 'true';
  } catch {
    return false;
  }
}

export function markNewsletterSubscribed(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CLE_INSCRIT, 'true');
  } catch {
    // Stockage bloqué (navigation privée stricte) : rien de grave, l'adresse est bien inscrite.
  }
}
