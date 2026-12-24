import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthLayout } from '@/components/AuthLayout';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase';
import { sessionVerifiee } from '@/lib/admin-auth';
import { VerificationAdmin } from './VerificationAdmin';
import { ogDeBase } from '@/lib/metadonnees';

export const metadata: Metadata = {
  title: 'Double vérification',
  robots: { index: false, follow: false },
  openGraph: { ...ogDeBase('/connexion/verification'), title: 'Double vérification' },
};

export const dynamic = 'force-dynamic';

/**
 * La double vérification des admins (étape 11, 11/12/2026) : après le mot de
 * passe ou Google, le code à six chiffres d'une application de codes (Mots de
 * passe sur l'iPhone, Google Authenticator…). La première fois, l'admin
 * l'ajoute à son application ; ensuite, il tape le code.
 */
export default async function PageVerification() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect('/');

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/connexion?redirect=/admin');

  const service = createServiceClient();
  if (!service) redirect('/');

  const { data: profil } = await service
    .from('user_profiles')
    .select('role')
    .eq('id', user.id)
    .single();
  if (profil?.role !== 'admin') redirect('/');

  if (await sessionVerifiee(supabase)) redirect('/admin');

  const inscrit = (user.factors ?? []).some((f) => f.factor_type === 'totp' && f.status === 'verified');

  return (
    <AuthLayout>
      <div className="bg-white rounded-2xl shadow-[0_4px_40px_-12px_rgba(0,0,0,0.08)] p-6 min-[360px]:p-8 sm:p-12">
        <VerificationAdmin inscrit={inscrit} />
      </div>
    </AuthLayout>
  );
}
