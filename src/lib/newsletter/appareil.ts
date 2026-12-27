/**
 * Ce que cet appareil retient de la newsletter, dans le stockage du
 * navigateur : l'adresse y a été inscrite, la proposition ne revient pas. La
 * clé est celle de l'ancienne fenêtre (NewsletterPopup, retirée le
 * 07/12/2026) : un lecteur déjà inscrit ne se la voit pas reproposer.
 *
 * Un désabonnement fait ici (lien d'un mail, « Mon compte ») efface
 * l'inscription et le note à part : l'accueil repropose le formulaire, mais
 * la fenêtre des articles ne relance plus quelqu'un qui a choisi de partir.
 */
const CLE_INSCRIT = 'nfi_newsletter_subscribed';
const CLE_DESINSCRIT = 'nfi_newsletter_desinscrit';
/** Quand l'adresse a été inscrite ici (27/12/2026) : la fenêtre NFI+ attend 7 jours après. */
const CLE_INSCRIT_LE = 'nfi_newsletter_inscrit_le';

function stockage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isNewsletterSubscribed(): boolean {
  try {
    return stockage()?.getItem(CLE_INSCRIT) === 'true';
  } catch {
    return false;
  }
}

/** La date (en millisecondes) de l'inscription faite sur cet appareil ; null si elle n'est pas connue. */
export function inscritIciLe(): number | null {
  try {
    const quand = Number(stockage()?.getItem(CLE_INSCRIT_LE));
    return quand > 0 ? quand : null;
  } catch {
    return null;
  }
}

/** Vrai si quelqu'un s'est désabonné depuis cet appareil et ne s'est pas réinscrit. */
export function desinscritIci(): boolean {
  try {
    return (stockage()?.getItem(CLE_DESINSCRIT) ?? null) !== null;
  } catch {
    return false;
  }
}

export function markNewsletterSubscribed(): void {
  try {
    const s = stockage();
    s?.setItem(CLE_INSCRIT, 'true');
    s?.setItem(CLE_INSCRIT_LE, String(Date.now()));
    s?.removeItem(CLE_DESINSCRIT);
  } catch {
    // Stockage bloqué (navigation privée stricte) : rien de grave, l'adresse est bien inscrite.
  }
}

export function markNewsletterUnsubscribed(): void {
  try {
    const s = stockage();
    s?.removeItem(CLE_INSCRIT);
    s?.removeItem(CLE_INSCRIT_LE);
    s?.setItem(CLE_DESINSCRIT, String(Date.now()));
  } catch {
    // Stockage bloqué : le désabonnement, lui, est bien enregistré.
  }
}
