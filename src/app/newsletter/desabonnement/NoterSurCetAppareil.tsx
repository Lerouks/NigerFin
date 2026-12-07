'use client';

import { useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import { markNewsletterSubscribed, markNewsletterUnsubscribed } from '@/lib/newsletter/appareil';

/**
 * Le désabonnement (ou le retour) fait depuis le lien d'un mail, noté aussi
 * sur cet appareil (07/12/2026) : l'accueil repropose le formulaire au lieu
 * de dire « déjà inscrit », et la fenêtre des articles ne relance plus
 * quelqu'un qui a choisi de partir. Un lecteur connecté voit son compte à
 * jour sans recharger la page. N'affiche rien.
 */
export function NoterSurCetAppareil({ inscrit }: { inscrit: boolean }) {
  const { isSignedIn, refreshProfile } = useAuth();

  useEffect(() => {
    if (inscrit) markNewsletterSubscribed();
    else markNewsletterUnsubscribed();
  }, [inscrit]);

  useEffect(() => {
    if (isSignedIn) void refreshProfile();
  }, [isSignedIn, refreshProfile, inscrit]);

  return null;
}
