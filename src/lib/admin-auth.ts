import type { SupabaseClient } from '@supabase/supabase-js';
import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase';
import { timingSafeEqualStr } from '@/lib/secret-compare';

/** La page où un admin tape son code à six chiffres. */
export const PAGE_VERIFICATION = '/connexion/verification';

/**
 * Garde des pages du Cockpit, appelée par le layout de /admin ET par chaque
 * page serveur qui lit la base. Next.js calcule la page en même temps que le
 * layout : la redirection du layout seule n'empêche pas la page d'envoyer ses
 * données dans la réponse (constaté le 23/12/2026 sur /admin/newsletter, dont
 * la redirection 307 portait la liste des numéros). cache() : un seul contrôle
 * par requête, partagé entre le layout et la page.
 */
export const exigerAdminPage = cache(async (): Promise<{ userId: string }> => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect('/');

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/connexion');

  const service = createServiceClient();
  if (!service) redirect('/');

  const { data: profile } = await service
    .from('user_profiles')
    .select('role')
    .eq('id', user.id)
    .single();
  if (profile?.role !== 'admin') redirect('/');

  // Le code à six chiffres, après le mot de passe (11/12/2026).
  if (!(await sessionVerifiee(supabase))) redirect(PAGE_VERIFICATION);

  return { userId: user.id };
});

/**
 * La session a passé la double vérification : après le mot de passe (ou
 * Google), l'admin a tapé le code à six chiffres de son application de codes.
 * Supabase le note dans le jeton de session (aal2), dont on vérifie la
 * signature ici.
 */
export async function sessionVerifiee(supabase: SupabaseClient): Promise<boolean> {
  try {
    const { data, error } = await supabase.auth.getClaims();
    return !error && data?.claims?.aal === 'aal2';
  } catch {
    return false;
  }
}

/**
 * L'app NFI du Mac rejoue les routes admin avec une session qu'elle fabrique
 * grâce à la clé de service, sans code à six chiffres possible. Elle se
 * présente avec son propre secret (COCKPIT_SECRET), connu du Mac et de Vercel
 * seulement. Qui détient ce secret détient aussi la clé de service.
 */
export async function appDuMac(): Promise<boolean> {
  const attendu = process.env.COCKPIT_SECRET;
  if (!attendu || attendu.length < 32) return false;
  const recu = (await headers()).get('x-nfi-app');
  return !!recu && timingSafeEqualStr(recu, attendu);
}

/**
 * Verify the current user is an admin. Returns { user, serviceClient } or a 403 response.
 * Logs denied attempts for diagnostics.
 */
export async function requireAdmin() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { error: NextResponse.json({ error: 'Service indisponible' }, { status: 503 }) };
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) };
  }

  // Use service client to read profile, bypasses RLS to avoid false negatives
  const serviceClient = createServiceClient();
  if (!serviceClient) {
    return { error: NextResponse.json({ error: 'Service indisponible' }, { status: 503 }) };
  }

  const { data: profile } = await serviceClient
    .from('user_profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'admin') {
    // Log denied admin access attempt
    try {
      await serviceClient.from('auth_attempts').insert({
        event_type: 'admin_access_denied',
        email: user.email || 'unknown',
        ip_address: 'server',
        user_agent: `role=${profile?.role || 'no_profile'}`,
      });
    } catch {}
    return { error: NextResponse.json({ error: 'Accès refusé' }, { status: 403 }) };
  }

  // Double vérification exigée depuis le 11/12/2026 : un mot de passe volé ne
  // suffit plus à agir en admin.
  if (!(await sessionVerifiee(supabase)) && !(await appDuMac())) {
    return {
      error: NextResponse.json(
        { error: 'Double vérification requise.', code: 'verification_requise', verification: PAGE_VERIFICATION },
        { status: 403 },
      ),
    };
  }

  return { user, serviceClient };
}
