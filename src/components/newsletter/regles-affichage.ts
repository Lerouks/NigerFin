'use client';

import { useEffect, useState, type RefObject } from 'react';
import { useAuth } from '@/lib/auth-context';
import { CONSENT_EVENT, getConsent } from '@/lib/consent';
import { desinscritIci, isNewsletterSubscribed } from '@/lib/newsletter/appareil';

/**
 * Quand proposer la newsletter sur un article (05/12/2026).
 *
 * - Jamais à un abonné Premium, à l'administration, ni à qui est déjà inscrit
 *   (compte ou cet appareil), ni à qui s'est désabonné depuis cet appareil
 *   (07/12/2026) : il a choisi de partir, on ne le relance pas.
 * - Jamais tant que le bandeau des cookies attend une réponse : un seul
 *   élément à la fois en bas de l'écran.
 * - Seulement quand le lecteur arrive à la fin du texte, jamais au milieu
 *   d'une phrase (avant : au bout de 30 secondes ou à 45 % de la page).
 * - Fermée, elle ne revient pas avant 7 jours (même clé qu'avant).
 */

const CLE_FERMEE = 'nfi_newsletter_popup_dismissed';
const JOURS_AVANT_RETOUR = 7;

export function fermeeRecemment(): boolean {
  try {
    const quand = Number(window.localStorage.getItem(CLE_FERMEE));
    return quand > 0 && Date.now() - quand < JOURS_AVANT_RETOUR * 24 * 3600 * 1000;
  } catch {
    return false;
  }
}

export function noterFermeture(): void {
  try {
    window.localStorage.setItem(CLE_FERMEE, String(Date.now()));
  } catch {
    // stockage bloqué : la proposition reviendra à la prochaine page
  }
}

/**
 * Vrai si ce lecteur peut se voir proposer la newsletter. Un bloc posé dans
 * l'article (qu'on ne ferme pas) ignore la fermeture des 7 jours.
 */
export function usePeutProposer({ ignorerFermeture = false } = {}): boolean {
  const { isLoading, userRole, profile } = useAuth();
  const [peut, setPeut] = useState(false);

  useEffect(() => {
    if (isLoading) return;
    const dejaLa =
      userRole === 'premium' ||
      userRole === 'admin' ||
      profile?.newsletter_subscribed === true ||
      isNewsletterSubscribed() ||
      desinscritIci();
    setPeut(!dejaLa && (ignorerFermeture || !fermeeRecemment()));
  }, [isLoading, userRole, profile?.newsletter_subscribed, ignorerFermeture]);

  return peut;
}

/**
 * L'adresse confirmée du lecteur connecté qui ne reçoit pas la newsletter
 * (07/12/2026) : les formulaires la préremplissent, et un clic sur
 * « S'inscrire » l'inscrit sans la retaper. Nielsen Norman Group : ne pas
 * redemander ce qu'on sait déjà, et laisser la personne corriger la donnée
 * reprise (le champ reste modifiable). Null pour un visiteur, une adresse pas
 * encore confirmée, un profil illisible ou un compte déjà inscrit.
 */
export function useAdresseDuCompte(): string | null {
  const { isLoading, isSignedIn, user, profile } = useAuth();
  if (isLoading || !isSignedIn || !user?.email || !user.email_confirmed_at) return null;
  if (!profile || profile.newsletter_subscribed === true) return null;
  return user.email;
}

/** Vrai une fois le choix des cookies fait, et tant que le bandeau n'est pas rouvert. */
export function useChoixCookiesFait(): boolean {
  const [fait, setFait] = useState(false);

  useEffect(() => {
    const lire = () =>
      setFait(getConsent() !== null && !document.body.classList.contains('cookie-banner-visible'));
    lire();
    window.addEventListener(CONSENT_EVENT, lire);
    // Le bandeau pose une classe sur <body> tant qu'il est à l'écran.
    const observateur = new MutationObserver(lire);
    observateur.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return () => {
      window.removeEventListener(CONSENT_EVENT, lire);
      observateur.disconnect();
    };
  }, []);

  return fait;
}

/**
 * Vrai dès que la fin du texte est remontée au-dessus du dernier tiers de
 * l'écran, et le reste : ce qui apparaît en bas ne cache jamais les dernières
 * lignes de l'article.
 */
export function useFinDuTexteAtteinte(repere: RefObject<HTMLElement | null>): boolean {
  const [atteinte, setAtteinte] = useState(false);

  useEffect(() => {
    const element = repere.current;
    if (!element || atteinte) return;
    const observateur = new IntersectionObserver(
      (entrees) => {
        if (entrees.some((entree) => entree.isIntersecting)) {
          setAtteinte(true);
          observateur.disconnect();
        }
      },
      { rootMargin: '0px 0px -35% 0px' },
    );
    observateur.observe(element);
    return () => observateur.disconnect();
  }, [repere, atteinte]);

  return atteinte;
}
