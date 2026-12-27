'use client';

import { useEffect, useState, type RefObject } from 'react';
import { useReglages } from '@/components/nfi-plus/reglages';
import { lireDepart, noterDepart } from '@/lib/apercu';
import { useAuth } from '@/lib/auth-context';
import { CONSENT_EVENT, getConsent } from '@/lib/consent';
import { desinscritIci, inscritIciLe, isNewsletterSubscribed } from '@/lib/newsletter/appareil';
import { choisirProposition, propositionEnApercu, type Proposition } from './proposition';

/**
 * Quand proposer Le Relevé NFI ou NFI+ à la fin d'un article (05/12/2026). Ce qui
 * est proposé, et avec quelle image, se décide dans `proposition.ts`. Jamais tant
 * que le bandeau des cookies attend une réponse (un seul élément à la fois en bas
 * de l'écran), et seulement quand le lecteur a fini le texte.
 */

/** Dernière fermeture de la fenêtre du Relevé NFI (même clé qu'avant), et combien de fois. */
const CLE_RELEVE_FERME = 'nfi_newsletter_popup_dismissed';
const CLE_FERMETURES = 'nfi_newsletter_fermetures';
/** Dernière fermeture de la fenêtre NFI+, comptée à part. */
const CLE_NFI_PLUS_FERME = 'nfi_plus_fenetre_fermee';
/** Montrée pendant cette visite (l'onglet ouvert) : pas une seconde fois au prochain article. */
const CLE_VUE = 'nfi_fenetre_vue';

function lireNombre(cle: string): number | null {
  try {
    const n = Number(window.localStorage.getItem(cle));
    return n > 0 ? n : null;
  } catch {
    return null;
  }
}

export function noterFermeture(offre: Proposition['offre']): void {
  try {
    const maintenant = String(Date.now());
    if (offre === 'nfi-plus') {
      window.localStorage.setItem(CLE_NFI_PLUS_FERME, maintenant);
      return;
    }
    window.localStorage.setItem(CLE_FERMETURES, String((lireNombre(CLE_FERMETURES) ?? 0) + 1));
    window.localStorage.setItem(CLE_RELEVE_FERME, maintenant);
  } catch {
    // stockage bloqué : la proposition reviendra à la prochaine page
  }
}

/** La fenêtre vient de se montrer : elle attend la prochaine visite, même si le lecteur l'ignore. */
export function noterVue(): void {
  try {
    window.sessionStorage.setItem(CLE_VUE, 'oui');
  } catch {
    // stockage bloqué : elle pourra revenir au prochain article
  }
}

function vuePendantLaVisite(): boolean {
  try {
    return window.sessionStorage.getItem(CLE_VUE) !== null;
  } catch {
    return false;
  }
}

/** En aperçu, une fermeture ne compte que pour lui : l'article suivant montre l'autre image. */
export function noterFermetureEnApercu(): void {
  const depart = lireDepart();
  noterDepart({ ...depart, fenetre: undefined, viser: undefined, fermetures: (depart.fermetures ?? 0) + 1 });
}

/**
 * Ce qu'on peut proposer à ce lecteur, une fois sa session lue ; null sinon.
 * Décidé une seule fois par article : s'inscrire dans la fenêtre fait du lecteur
 * un abonné, et la fenêtre ne doit pas se changer en offre NFI+ sous ses yeux.
 */
export function useProposition(): Proposition | null {
  const { isLoading, isSignedIn, userRole, profile, user, apercu } = useAuth();
  const reglages = useReglages();
  const [choix, setChoix] = useState<Proposition | null | undefined>(undefined);

  // L'administration change de lecteur sans quitter l'article : la fenêtre se choisit de nouveau.
  const [vuComme, setVuComme] = useState(apercu);
  if (vuComme !== apercu) {
    setVuComme(apercu);
    setChoix(undefined);
  }

  useEffect(() => {
    // Compte connecté dont le profil n'est pas encore lu : on ne sait pas qui il est.
    if (isLoading || choix !== undefined || (isSignedIn && !profile)) return;
    if (apercu) {
      setChoix(propositionEnApercu(apercu, lireDepart(), reglages));
      return;
    }
    if (vuePendantLaVisite()) {
      setChoix(null);
      return;
    }
    const creeLe = user?.created_at ? Date.parse(user.created_at) : NaN;
    setChoix(
      choisirProposition(
        {
          role: userRole,
          abonne: profile?.newsletter_subscribed === true || isNewsletterSubscribed(),
          desabonne: desinscritIci(),
          // Une fenêtre fermée avant le 27/12/2026 n'était pas comptée : elle vaut une fois.
          fermetures: lireNombre(CLE_FERMETURES) ?? (lireNombre(CLE_RELEVE_FERME) ? 1 : 0),
          releveFermeLe: lireNombre(CLE_RELEVE_FERME),
          nfiPlusFermeLe: lireNombre(CLE_NFI_PLUS_FERME),
          inscritLe: Math.max(inscritIciLe() ?? 0, creeLe || 0) || null,
        },
        Date.now(),
        reglages,
      ),
    );
  }, [isLoading, isSignedIn, userRole, profile, user, apercu, reglages, choix]);

  return choix ?? null;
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
 * Vrai dès que la fin du texte est remontée d'au moins `marge` au-dessus du bas de
 * l'écran (« 35% », « 412px »), et le reste : ce qui apparaît alors ne cache jamais
 * les dernières lignes de l'article. Sans marge (null), on attend de la connaître.
 * Avec `quand` à « moitie » (réglage de l'administration), le milieu du texte suffit.
 */
export function useTexteLu(repere: RefObject<HTMLElement | null>, marge: string | null, quand: 'fin' | 'moitie'): boolean {
  const [atteinte, setAtteinte] = useState(false);

  useEffect(() => {
    // Le texte précède son repère de fin, dans l'article.
    const texte = repere.current?.previousElementSibling;
    if (quand !== 'moitie' || !texte || atteinte || marge === null) return;
    const regarder = () => {
      const { top, height } = texte.getBoundingClientRect();
      if (height > 0 && top + height / 2 < window.innerHeight * 0.65) setAtteinte(true);
    };
    regarder();
    window.addEventListener('scroll', regarder, { passive: true });
    return () => window.removeEventListener('scroll', regarder);
  }, [repere, atteinte, marge, quand]);

  useEffect(() => {
    const element = repere.current;
    if (!element || atteinte || marge === null) return;
    const observateur = new IntersectionObserver(
      (entrees) => {
        if (entrees.some((entree) => entree.isIntersecting)) {
          setAtteinte(true);
          observateur.disconnect();
        }
      },
      { rootMargin: `0px 0px -${marge} 0px` },
    );
    observateur.observe(element);
    return () => observateur.disconnect();
  }, [repere, atteinte, marge]);

  return atteinte;
}
