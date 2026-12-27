'use client';

import { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { signalerErreur } from '@/lib/sentry-navigateur';
import { partagerEnCours } from '@/lib/partager-en-cours';
import { changerApercu, compteEnApercu, profilDesCookies, RIEN_NE_PART, suivreApercu, type Profil } from '@/lib/apercu';
import { createBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase-browser';
import type { User, Session, SupabaseClient } from '@supabase/supabase-js';
import type { UserRole, UserProfile } from '@/types';
import type { Civilite } from '@/lib/regles-du-compte';
import type { ErreurAuth } from '@/lib/auth/messages';

/** Ce que demande le formulaire d'inscription (src/components/compte/FormulaireInscription.tsx). */
export interface EntreeInscription {
  email: string;
  motDePasse: string;
  prenom: string;
  nom: string;
  civilite: Civilite;
  /** La case « Recevoir la newsletter », que la personne coche elle-même. L'abonnement attend la confirmation de l'adresse. */
  newsletter: boolean;
  /** Le chemin du site où revenir après l'inscription (article, paiement). */
  suite?: string | null;
  /** Le jeton anti-robots de Turnstile, quand il est en service. */
  captchaToken?: string;
}

/**
 * Le lien du mail de confirmation (en plus du code à 6 chiffres) passe par
 * /api/auth/callback, qui ouvre la session puis mène à l'écran de bienvenue,
 * et de là à la page de départ. Sans cette adresse, Supabase renvoyait sur
 * l'accueil, et la personne perdait son article ou son paiement.
 */
export function lienDeConfirmation(origine: string, suite?: string | null): string {
  const bienvenue = suite ? `/inscription/bienvenue?suite=${encodeURIComponent(suite)}` : '/inscription/bienvenue';
  return `${origine}/api/auth/callback?next=${encodeURIComponent(bienvenue)}`;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  isLoading: boolean;
  isSignedIn: boolean;
  userRole: UserRole | null;
  /** Le profil n'a pas pu être lu après plusieurs essais (serveur en panne, pas de réseau). */
  profilEnEchec: boolean;
  /** L'administration voit le site comme ce lecteur (src/lib/apercu.ts) ; null le reste du temps. */
  apercu: Profil | null;
  error: string | null;
  signIn: (email: string, password: string, captchaToken?: string) => Promise<{ error: ErreurAuth | null }>;
  signUp: (entree: EntreeInscription) => Promise<{ error: ErreurAuth | null; existingUser: boolean }>;
  /** Confirme l'adresse avec le code à 6 chiffres du mail, et ouvre la session. */
  verifierCode: (email: string, code: string) => Promise<{ error: ErreurAuth | null }>;
  /** Renvoie le mail de confirmation (nouveau code et nouveau lien). */
  renvoyerCode: (email: string, suite?: string | null, captchaToken?: string) => Promise<{ error: ErreurAuth | null }>;
  /** Ferme la session de cet appareil seulement. */
  signOut: () => Promise<void>;
  /** Ferme toutes les sessions du compte, sur tous les appareils (« Se déconnecter partout »). */
  signOutEverywhere: () => Promise<{ error: string | null }>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  profile: null,
  isLoading: true,
  isSignedIn: false,
  userRole: null,
  profilEnEchec: false,
  apercu: null,
  error: null,
  signIn: async () => ({ error: null }),
  signUp: async () => ({ error: null, existingUser: false }),
  verifierCode: async () => ({ error: null }),
  renvoyerCode: async () => ({ error: null }),
  signOut: async () => {},
  signOutEverywhere: async () => ({ error: null }),
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(!isSupabaseConfigured ? false : true);
  const [error] = useState<string | null>(null);
  const [supabase] = useState<SupabaseClient | null>(() =>
    isSupabaseConfigured ? createBrowserSupabaseClient() : null
  );

  const [profilEnEchec, setProfilEnEchec] = useState(false);

  // Le compte de la session ouverte. Une lecture du profil partie pour un autre
  // compte (déconnexion puis connexion pendant qu'elle court) est jetée : sa
  // réponse ne remplace jamais le profil du compte ouvert.
  const compteOuvert = useRef<string | null>(null);

  /**
   * Lit le profil du compte attendu, et n'a fini qu'une fois la réponse connue, nouveaux essais
   * compris : le rôle (membre NFI+, admin) ne se juge qu'après. Avant le
   * 23/12/2026, les essais partaient en arrière-plan et la page se croyait
   * chargée sans profil : un membre NFI+ voyait un instant le mur, « Lecteur »
   * et « Bonjour, ».
   */
  const lireLeProfil = useCallback(async (attendu: string): Promise<void> => {
    const attendre = (ms: number) => new Promise((fin) => setTimeout(fin, ms));
    const toujoursOuvert = () => compteOuvert.current === attendu;
    let refus = 0;
    let pannes = 0;
    for (;;) {
      try {
        const res = await fetch('/api/user/profile');
        if (res.ok) {
          const lu = (await res.json()) as UserProfile;
          if (!toujoursOuvert() || (typeof lu?.id === 'string' && lu.id !== attendu)) return;
          setProfile(lu);
          setProfilEnEchec(false);
          return;
        }
        if (res.status === 401) {
          // Les cookies de la session viennent parfois d'être posés : on réessaie un peu plus tard.
          if (refus < 3) {
            await attendre([100, 500, 1500][refus++]!);
            continue;
          }
          if (toujoursOuvert()) setProfile(null);
          return;
        }
      } catch {
        // Pas de réseau : même traitement qu'une panne du serveur.
      }
      if (pannes < 2) {
        pannes++;
        await attendre(2000);
        continue;
      }
      if (toujoursOuvert()) setProfilEnEchec(true);
      return;
    }
  }, []);

  // Au chargement, getSession() et l'événement INITIAL_SESSION lisent le
  // profil du même compte en même temps : une seule demande part pour les
  // deux ; un autre compte lance la sienne. Avant le
  // 24/12/2026, chaque page vue par un compte connecté demandait son profil
  // deux fois au serveur.
  const fetchProfile = useMemo(() => partagerEnCours(lireLeProfil), [lireLeProfil]);

  // Demandé après un changement (paiement validé, civilité, réglages) : une
  // lecture neuve, jamais celle qui était déjà partie avant le changement.
  const refreshProfile = useCallback(async () => {
    if (compteOuvert.current) await lireLeProfil(compteOuvert.current);
  }, [lireLeProfil]);

  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      compteOuvert.current = session?.user?.id ?? null;
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        await fetchProfile(session.user.id);
      }
      setIsLoading(false);
    }).catch((err) => {
      signalerErreur(err, { tags: { context: 'auth-get-session' } });
      setIsLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      compteOuvert.current = session?.user?.id ?? null;
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        // Pas d'attente dans ce rappel (supabase-js l'attend avant de rendre la
        // main) : le chargement ne finit qu'une fois le profil lu.
        void fetchProfile(session.user.id).finally(() => setIsLoading(false));
      } else {
        setProfile(null);
        setIsLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [supabase, fetchProfile]);

  // Refresh profile when tab becomes visible (detects admin subscription changes)
  useEffect(() => {
    if (!supabase) return;
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && session?.user) {
        void fetchProfile(session.user.id);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [supabase, session, fetchProfile]);

  // « Voir le site comme » : hors du Cockpit, l'administration peut prendre les
  // droits d'un lecteur. Pour tout autre compte, le cookie n'est même pas lu.
  // Le Cockpit et sa page du code, eux, travaillent toujours pour de vrai.
  const pathname = usePathname();
  const cockpit = /^\/(admin|connexion\/verification)(\/|$)/.test(pathname ?? '');
  const peutVoirComme = profile?.role === 'admin' && !cockpit;
  const apercu = useSyncExternalStore(
    suivreApercu,
    () => (peutVoirComme ? profilDesCookies(document.cookie) : null),
    () => null,
  );
  // Un aperçu oublié ne bloque jamais les envois du Cockpit, ni ceux d'un appareil déconnecté entre-temps.
  const sansApercu = cockpit || (!isLoading && (!session || (profile !== null && profile.role !== 'admin')));
  useEffect(() => {
    if (!sansApercu) return;
    const arreter = () => {
      if (profilDesCookies(document.cookie)) changerApercu(null);
    };
    arreter();
    // Retour arrière du navigateur : la page revient telle quelle, sans repasser par ici.
    window.addEventListener('pageshow', arreter);
    return () => window.removeEventListener('pageshow', arreter);
  }, [sansApercu]);
  const vu = useMemo(
    () => (apercu ? compteEnApercu(apercu, { user, session, profile }) : { user, session, profile }),
    [apercu, user, session, profile],
  );

  const signIn = async (email: string, password: string, captchaToken?: string) => {
    if (!supabase) return { error: { message: 'Supabase not configured' } };
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
      ...(captchaToken ? { options: { captchaToken } } : {}),
    });
    return { error: error ? { message: error.message, code: error.code, status: error.status } : null };
  };

  const signUp = async ({ email, motDePasse, prenom, nom, civilite, newsletter, suite, captchaToken }: EntreeInscription) => {
    if (!supabase) return { error: { message: 'Supabase not configured' }, existingUser: false };

    // Prénom et nom arrivent séparés et déjà vérifiés (src/lib/regles-du-compte.ts) :
    // plus de découpage d'un nom complet au premier espace, qui faussait les
    // prénoms composés et l'ordre « NOM Prénom ».
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password: motDePasse,
      options: {
        emailRedirectTo: lienDeConfirmation(window.location.origin, suite),
        ...(captchaToken ? { captchaToken } : {}),
        data: {
          full_name: `${prenom} ${nom}`,
          civility: civilite,
          first_name: prenom,
          last_name: nom,
          newsletter,
        },
      },
    });

    // Supabase returns a fake user with empty identities when email already exists
    const existingUser = !!(
      !error && data?.user && (!data.user.identities || data.user.identities.length === 0)
    );

    if (existingUser) {
      // Log the duplicate signup attempt
      try {
        await fetch('/api/auth/log-attempt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'duplicate_signup', email }),
        });
      } catch (err) {
        signalerErreur(err, { tags: { context: 'auth-log-duplicate-signup' } });
      }
    }

    return {
      error: existingUser
        ? { message: 'ACCOUNT_EXISTS' }
        : error ? { message: error.message, code: error.code, status: error.status } : null,
      existingUser,
    };
  };

  const verifierCode = async (email: string, code: string) => {
    if (!supabase) return { error: { message: 'Supabase not configured' } };
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    return { error: error ? { message: error.message, code: error.code, status: error.status } : null };
  };

  const renvoyerCode = async (email: string, suite?: string | null, captchaToken?: string) => {
    if (!supabase) return { error: { message: 'Supabase not configured' } };
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: {
        emailRedirectTo: lienDeConfirmation(window.location.origin, suite),
        ...(captchaToken ? { captchaToken } : {}),
      },
    });
    return { error: error ? { message: error.message, code: error.code, status: error.status } : null };
  };

  // Sans portée, supabase.auth.signOut() ferme TOUTES les sessions du compte
  // (téléphone, ordinateur, app Cockpit) : « Se déconnecter » ne ferme que
  // celle de cet appareil, « Se déconnecter partout » les ferme toutes.
  const signOut = async () => {
    // En aperçu, le compte simulé devient un visiteur ; celui de l'administration reste ouvert.
    if (apercu) return changerApercu('visiteur');
    if (!supabase) return;
    await supabase.auth.signOut({ scope: 'local' });
    compteOuvert.current = null;
    setProfile(null);
  };

  const signOutEverywhere = async (): Promise<{ error: string | null }> => {
    if (apercu) return { error: RIEN_NE_PART };
    if (!supabase) return { error: 'Service indisponible.' };
    const { error } = await supabase.auth.signOut({ scope: 'global' });
    if (error) return { error: error.message };
    compteOuvert.current = null;
    setProfile(null);
    return { error: null };
  };

  return (
    <AuthContext.Provider
      value={{
        user: vu.user,
        session: vu.session,
        profile: vu.profile,
        isLoading,
        isSignedIn: !!vu.session,
        userRole: (vu.profile?.role as UserRole) || null,
        profilEnEchec,
        apercu,
        error,
        signIn,
        signUp,
        verifierCode,
        renvoyerCode,
        signOut,
        signOutEverywhere,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
