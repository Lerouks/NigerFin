import type { Session, User } from '@supabase/supabase-js';
import type { UserProfile } from '@/types';
import type { Reglages } from '@/lib/nfi-plus/reglages';

/**
 * « Voir le site comme » (27/12/2026) : l'administration parcourt le site avec
 * les droits d'un visiteur, d'un compte gratuit, d'un abonné du Relevé NFI ou
 * d'un membre NFI+, sans quitter son compte. Avant, elle n'avait aucun moyen de
 * voir les murs ni les fenêtres : son compte ouvre tout.
 *
 * Le profil est remplacé à l'affichage seulement (auth-context.tsx). Un cookie
 * le dit au proxy et au client Supabase du navigateur (supabase-browser.ts), qui
 * refusent alors tout envoi du site : ni mail, ni commentaire, ni paiement. Il
 * ne donne aucun droit : il ne compte que pour un compte administrateur, dont il
 * ne fait que réduire les droits.
 */
export const COOKIE_APERCU = 'nfi_apercu';
/** Oublié, l'aperçu s'arrête de lui-même au bout de deux heures. */
const DUREE_S = 2 * 3600;
const EVENEMENT = 'nfi-apercu';
/** Ce que l'écran « Fenêtres et murs » demande de montrer, pour cet onglet. */
const CLE_DEPART = 'nfi_apercu_depart';

export const PROFILS = [
  { cle: 'visiteur', nom: 'Visiteur' },
  { cle: 'gratuit', nom: 'Compte gratuit' },
  { cle: 'abonne', nom: 'Abonné du Relevé NFI' },
  { cle: 'membre', nom: 'Membre NFI+' },
] as const;
export type Profil = (typeof PROFILS)[number]['cle'];

export const RIEN_NE_PART = 'Vous êtes en aperçu : rien n’est envoyé.';

export function profilDesCookies(cookies: string): Profil | null {
  const valeur = cookies.match(/(?:^|;\s*)nfi_apercu=([a-z]+)/)?.[1];
  return PROFILS.find((p) => p.cle === valeur)?.cle ?? null;
}

/** Un envoi du site pendant un aperçu, que le proxy refuse. Le Cockpit, lui, travaille normalement. */
export function envoiEnApercu(methode: string, chemin: string, profil: string | undefined): boolean {
  return !!profil && !/^(GET|HEAD|OPTIONS)$/.test(methode) && chemin.startsWith('/api/') && !chemin.startsWith('/api/admin/');
}

/** Commence l'aperçu, change de profil, ou l'arrête (null). */
export function changerApercu(profil: Profil | null): void {
  const sur = window.location.protocol === 'https:' ? '; secure' : '';
  document.cookie = `${COOKIE_APERCU}=${profil ?? ''}; path=/; max-age=${profil ? DUREE_S : 0}; samesite=lax${sur}`;
  window.dispatchEvent(new Event(EVENEMENT));
}

/** Prévient quand l'aperçu change, ici ou dans un autre onglet. */
export function suivreApercu(prevenir: () => void): () => void {
  window.addEventListener(EVENEMENT, prevenir);
  document.addEventListener('visibilitychange', prevenir);
  return () => {
    window.removeEventListener(EVENEMENT, prevenir);
    document.removeEventListener('visibilitychange', prevenir);
  };
}

interface Compte {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
}

/** Le compte tel que le site doit le voir ; le nom et l'adresse restent ceux de l'administration. */
export function compteEnApercu(profil: Profil, reel: Compte, maintenant = Date.now()): Compte {
  if (profil === 'visiteur' || !reel.profile) return { user: null, session: null, profile: null };
  const membre = profil === 'membre';
  return {
    ...reel,
    profile: {
      ...reel.profile,
      role: membre ? 'premium' : 'reader',
      newsletter_subscribed: profil !== 'gratuit',
      subscription_status: membre ? 'active' : 'inactive',
      subscription_end: membre ? new Date(maintenant + 30 * 24 * 3600 * 1000).toISOString() : null,
    },
  };
}

export interface Depart {
  /** La fenêtre à montrer, même éteinte. */
  fenetre?: 'fleuve' | 'telephone' | 'nfi-plus';
  /** La page va droit à la fenêtre ou au mur. */
  viser?: 'fenetre' | 'mur';
  /** Les réglages à l'écran, enregistrés ou non : l'écran les retrouve au retour. */
  reglages?: Partial<Reglages>;
  /** Où revenir en quittant l'aperçu, quand il part des réglages. */
  retour?: string;
  /** Combien de fois la fenêtre a été fermée pendant l'aperçu. */
  fermetures?: number;
}

export function lireDepart(): Depart {
  try {
    const lu: unknown = JSON.parse(window.sessionStorage.getItem(CLE_DEPART) ?? '{}');
    return lu && typeof lu === 'object' ? (lu as Depart) : {};
  } catch {
    return {};
  }
}

/** Les réglages à montrer : ceux de l'écran « Fenêtres et murs » quand l'aperçu part de lui. */
export function reglagesDuDepart(): Partial<Reglages> | undefined {
  const { retour, reglages } = lireDepart();
  return retour ? reglages : undefined;
}

/** La page a trouvé la fenêtre ou le mur demandé : la suivante ne défile plus toute seule. */
export function dejaVise(): void {
  noterDepart({ ...lireDepart(), viser: undefined });
}

export function noterDepart(depart: Depart): void {
  try {
    window.sessionStorage.setItem(CLE_DEPART, JSON.stringify(depart));
  } catch {
    // stockage bloqué : l'aperçu montre les réglages en ligne
  }
}
