'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { markNewsletterSubscribed, markNewsletterUnsubscribed } from '@/lib/newsletter/appareil';
import { chargementComplet } from '@/lib/chargement-complet';
import { getBillingOption } from '@/config/pricing';
import { dateFr, etatAbonnement, salutation, type ResumeDuCompte } from '@/lib/compte';
import { nomDePays } from '@/lib/pays';
import { estCivilite, estTrancheAge, normaliserNom, professionConnue } from '@/lib/regles-du-compte';
import { CompteVue, type ActionsCompte, type DonneesCompte, type ProfilAffiche, type Reponse } from './CompteVue';
import { messageDuServeur } from './message-erreur';

/**
 * « Mon compte » : les données du lecteur et ses actions, affichées par
 * CompteVue. Le profil vient du contexte de connexion ; l'abonnement, les
 * factures, la connexion et la newsletter de /api/user/account-summary.
 */

/** La phrase d'une réponse refusée : celle de la route si elle est écrite pour le lecteur, sinon `defaut`. */
async function lireErreur(res: Response, defaut: string): Promise<string> {
  return messageDuServeur(res.status, await res.json().catch(() => null), defaut);
}

const RESEAU = 'La connexion a échoué. Vérifiez votre réseau puis réessayez.';

export function AccountDashboard() {
  const { isSignedIn, isLoading, user, profile, userRole, signOut, signOutEverywhere, refreshProfile } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  // Retour d'un paiement iPay (/api/ipaymoney/callback) et lien d'une facture introuvable.
  const retourPaiement = searchParams.get('checkout');
  const referencePaiement = searchParams.get('ref');
  const factureIndisponible = searchParams.get('facture') === 'indisponible';
  const [resume, setResume] = useState<ResumeDuCompte | null>(null);
  const [resumeLu, setResumeLu] = useState(false);
  const [maintenant, setMaintenant] = useState<number | null>(null);
  // État de la demande de paiement au retour d'iPay, lu par sa référence.
  const [etatPaiement, setEtatPaiement] = useState<'en_attente' | 'valide' | 'echoue'>('en_attente');

  useEffect(() => {
    setMaintenant(Date.now());
  }, []);

  useEffect(() => {
    // Le lien d'un mail (« #factures », « #newsletter ») survit à la connexion.
    if (!isLoading && !isSignedIn) router.replace(`/connexion?next=${encodeURIComponent(`/compte${window.location.hash}`)}`);
  }, [isLoading, isSignedIn, router]);

  const chargerResume = useCallback(async () => {
    try {
      const res = await fetch('/api/user/account-summary', { cache: 'no-store' });
      if (res.ok) setResume((await res.json()) as ResumeDuCompte);
    } catch {
      // La page reste utilisable : les factures et la newsletter disent qu'elles n'ont pas pu être lues.
    } finally {
      setResumeLu(true);
    }
  }, []);

  useEffect(() => {
    if (isSignedIn) void chargerResume();
  }, [isSignedIn, chargerResume]);

  const profilAffiche: ProfilAffiche = useMemo(() => ({
    civilite: estCivilite(profile?.civility) ? profile?.civility : '',
    prenom: profile?.first_name ?? '',
    nom: profile?.last_name ?? '',
    profession: professionConnue(profile?.profession) ?? profile?.profession ?? '',
    trancheAge: estTrancheAge(profile?.age_range) ? profile?.age_range : '',
    telephone: profile?.phone ?? '',
    adresse: profile?.address ?? '',
    ville: profile?.city ?? '',
    pays: nomDePays(profile?.country),
  }), [profile]);

  const actions: ActionsCompte = useMemo(() => ({
    async enregistrerProfil(p): Promise<Reponse> {
      try {
        const res = await fetch('/api/user/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            civility: p.civilite,
            first_name: normaliserNom(p.prenom),
            last_name: normaliserNom(p.nom),
            phone: p.telephone || null,
            age_range: p.trancheAge || null,
            address: p.adresse.trim() || null,
            city: p.ville.trim() || null,
            country: p.pays || null,
            profession: p.profession || null,
          }),
        });
        if (!res.ok) return { ok: false, message: await lireErreur(res, 'L’enregistrement a échoué. Réessayez.') };
        await refreshProfile();
        return { ok: true, message: 'Vos informations sont enregistrées.' };
      } catch {
        return { ok: false, message: RESEAU };
      }
    },

    async changerMotDePasse({ actuel, nouveau }): Promise<Reponse> {
      try {
        const res = await fetch('/api/user/change-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(actuel ? { currentPassword: actuel, newPassword: nouveau } : { newPassword: nouveau }),
        });
        const corps = (await res.json().catch(() => ({}))) as { message?: string; error?: string; reconnexion?: boolean };
        if (!res.ok) {
          return {
            ok: false,
            message: messageDuServeur(res.status, corps, 'Le mot de passe n’a pas pu être enregistré. Réessayez.'),
            reconnexion: corps.reconnexion,
          };
        }
        if (!actuel) await chargerResume();
        return { ok: true, message: corps.message || 'Votre mot de passe est enregistré.' };
      } catch {
        return { ok: false, message: RESEAU };
      }
    },

    async changerNewsletter(recevoir) {
      try {
        const res = await fetch('/api/user/newsletter', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ recevoir }),
        });
        if (!res.ok) return { ok: false, message: await lireErreur(res, 'Le changement n’a pas pu être enregistré. Réessayez.') };
        const etat = (await res.json()) as { recoit: boolean; bloquee: boolean };
        // Cet appareil et la session suivent le compte (07/12/2026) : l'accueil
        // et la fenêtre des articles disent la même chose que l'interrupteur.
        if (etat.recoit) markNewsletterSubscribed();
        else markNewsletterUnsubscribed();
        void refreshProfile();
        return { ok: true, message: '', etat };
      } catch {
        return { ok: false, message: RESEAU };
      }
    },

    async changerEmail({ nouvelle, motDePasse }): Promise<Reponse> {
      try {
        const res = await fetch('/api/user/change-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: nouvelle, currentPassword: motDePasse }),
        });
        const corps = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
        if (!res.ok) return { ok: false, message: messageDuServeur(res.status, corps, 'Le changement n’a pas pu être demandé. Réessayez.') };
        return { ok: true, message: corps.message || 'Deux mails de confirmation sont partis.' };
      } catch {
        return { ok: false, message: RESEAU };
      }
    },

    async deconnexion() {
      await signOut();
      chargementComplet('/');
    },

    async deconnexionPartout(): Promise<Reponse> {
      const { error } = await signOutEverywhere();
      if (error) return { ok: false, message: 'La déconnexion a échoué. Réessayez.' };
      chargementComplet('/');
      return { ok: true, message: '' };
    },

    async supprimerCompte(motDePasse): Promise<Reponse> {
      try {
        const res = await fetch('/api/user/delete-account', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(motDePasse ? { currentPassword: motDePasse } : {}),
        });
        if (!res.ok) {
          const corps = (await res.json().catch(() => ({}))) as { error?: string; factures?: boolean; reconnexion?: boolean };
          return {
            ok: false,
            message: messageDuServeur(res.status, corps, 'La suppression n’a pas abouti. Réessayez.'),
            factures: corps.factures === true,
            reconnexion: corps.reconnexion === true,
          };
        }
        await signOut();
        chargementComplet('/');
        return { ok: true, message: '' };
      } catch {
        return { ok: false, message: RESEAU };
      }
    },
  }), [refreshProfile, chargerResume, signOut, signOutEverywhere]);

  // Paiement en cours de confirmation : le rappel du serveur d'iPay valide la
  // demande, parfois quelques instants après le retour du lecteur. On demande
  // son état toutes les 5 secondes pendant deux minutes : « Paiement reçu »
  // n'apparaît qu'une fois la demande validée, quel que soit le rôle du compte
  // (un membre qui prolonge son accès est déjà « premium »). Le profil et le
  // résumé sont alors relus, pour que la page passe d'elle-même à NFI+ au lieu
  // d'inviter à payer une seconde fois. Un ancien lien sans référence relit
  // seulement le profil, sans jamais annoncer le paiement reçu.
  const enAttenteDePaiement = retourPaiement === 'pending' && etatPaiement === 'en_attente';
  useEffect(() => {
    if (!enAttenteDePaiement || !isSignedIn) return;
    let essais = 0;
    let fini = false;
    const verifier = async () => {
      if (!referencePaiement) { void refreshProfile(); return; }
      try {
        const res = await fetch(`/api/ipaymoney/statut?ref=${encodeURIComponent(referencePaiement)}`, { cache: 'no-store' });
        if (!res.ok || fini) return;
        const { statut } = (await res.json()) as { statut?: string };
        if (statut === 'valide' || statut === 'echoue') {
          fini = true;
          setEtatPaiement(statut);
          if (statut === 'valide') { void refreshProfile(); void chargerResume(); }
        }
      } catch {
        // Réseau coupé : on redemande au tour suivant.
      }
    };
    void verifier();
    const minuterie = window.setInterval(() => {
      essais += 1;
      if (fini || essais > 24) { window.clearInterval(minuterie); return; }
      void verifier();
    }, 5000);
    return () => { fini = true; window.clearInterval(minuterie); };
  }, [enAttenteDePaiement, isSignedIn, referencePaiement, refreshProfile, chargerResume]);

  if (isLoading || !isSignedIn || maintenant === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f2f2f3]">
        <Loader2 className="h-8 w-8 animate-spin text-[#6b6f76]" aria-label="Chargement du compte" />
      </div>
    );
  }

  const role = userRole === 'admin' || userRole === 'premium' ? userRole : 'reader';
  const donnees: DonneesCompte = {
    salutation: salutation(profile),
    email: user?.email ?? profile?.email ?? '',
    compteCreeLe: dateFr(profile?.created_at),
    role,
    abonnement: etatAbonnement({ role, abonnement: resume?.subscription ?? null, profil: profile, maintenant }),
    factures: resumeLu ? (resume ? resume.invoices : null) : undefined,
    profil: profilAffiche,
    // Résumé illisible : on propose de modifier le mot de passe, le cas le plus courant.
    connexion: resume?.connexion ?? (resumeLu ? { motDePasse: true, google: false } : undefined),
    newsletter: resumeLu ? (resume ? resume.newsletter : null) : undefined,
    erreurChargement: resumeLu && !resume,
    avis: factureIndisponible
      ? { ok: false, message: 'Cette facture n’est pas disponible. Écrivez à contact@nfireport.com si elle vous manque.' }
      : retourPaiement === 'success' || (retourPaiement === 'pending' && etatPaiement === 'valide')
        ? { ok: true, message: 'Paiement reçu\u00a0: votre accès NFI+ est ouvert.' }
        : retourPaiement === 'pending' && etatPaiement === 'echoue'
          ? { ok: false, message: 'Le paiement n’a pas abouti. Vous pouvez réessayer depuis la page NFI+.' }
          : retourPaiement === 'pending'
            ? { ok: true, message: 'Votre paiement est en cours de confirmation. Votre accès NFI+ s’ouvrira ou se prolongera dès sa validation\u00a0: inutile de payer une seconde fois.' }
            : null,
    prixMensuel: getBillingOption('monthly').price,
  };

  return <CompteVue donnees={donnees} actions={actions} />;
}
