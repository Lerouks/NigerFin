import { createBrowserClient } from '@supabase/ssr';
import { profilDesCookies, RIEN_NE_PART } from '@/lib/apercu';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = !!(SUPABASE_URL && SUPABASE_ANON_KEY);

/**
 * Pendant « Voir le site comme » (src/lib/apercu.ts), rien ne part non plus vers
 * Supabase, que le proxy ne voit pas : ni mail de mot de passe oublié, ni
 * inscription, ni connexion à un autre compte. Seul passe le renouvellement de
 * la session de l'administration.
 */
const demander: typeof fetch = (adresse, options) => {
  const envoi = !/^(GET|HEAD)$/i.test(options?.method ?? 'GET');
  if (envoi && profilDesCookies(document.cookie) && !String(adresse).includes('grant_type=refresh_token')) {
    return Promise.resolve(Response.json({ error_code: 'apercu', msg: RIEN_NE_PART }, { status: 400 }));
  }
  return fetch(adresse, options);
};

// Browser client (for client components)
export function createBrowserSupabaseClient() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase env vars not configured');
  }
  return createBrowserClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, { global: { fetch: demander } });
}
