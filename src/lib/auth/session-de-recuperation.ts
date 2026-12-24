import type { SupabaseClient } from '@supabase/supabase-js';

/** Durée de validité du lien « mot de passe oublié » (mailer_otp_exp de Supabase : une heure). */
const FENETRE_S = 3600;

/**
 * La session vient-elle d'un lien reçu par mail il y a moins d'une heure ?
 *
 * Le lien « mot de passe oublié » passe par /auth/confirm (verifyOtp avec
 * token_hash), et Supabase marque alors la session « otp », pas « recovery » :
 * seul l'ancien échange de code (PKCE) la marquait « recovery ». Les deux
 * prouvent la même chose, l'accès à la boîte mail du compte, qui suffit de
 * toute façon à redemander un lien. Une session ancienne (un navigateur resté
 * connecté) ne change pas le mot de passe sans l'actuel : elle passe par
 * « Mon compte », qui le demande (23/12/2026).
 */
export async function sessionDeRecuperation(client: SupabaseClient, maintenantMs: number = Date.now()): Promise<boolean> {
  const { data } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  const maintenant = maintenantMs / 1000;
  return Boolean(
    data?.currentAuthenticationMethods.some((m) => {
      // Une entrée réduite à une chaîne n'a pas d'heure : seule « recovery » est prise telle quelle.
      if (typeof m === 'string') return m === 'recovery';
      return (m.method === 'recovery' || m.method === 'otp') && maintenant - m.timestamp < FENETRE_S;
    }),
  );
}
