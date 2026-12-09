import * as Sentry from '@sentry/nextjs';
import type { SupabaseClient } from '@supabase/supabase-js';
import { sendTransactionalEmail } from '@/lib/email';
import { paymentConfirmationEmail } from '@/lib/email-templates';
import { applyOverridesTo } from '@/lib/emails/overrides';
import { upsertNewsletterSubscriber } from '@/lib/newsletter/subscribers';

/**
 * L'ouverture d'un accès NFI+ payé, et le mail « paiement reçu » qui la suit.
 *
 * L'ouverture se fait en une seule transaction dans la base
 * (activer_paiement_confirme, migration 00037) : la demande validée,
 * l'abonnement et le profil sont écrits ensemble, ou rien ne l'est. Le retour
 * d'iPay, la vérification par l'admin et la tâche de nuit passent tous par là.
 *
 * Le mail part après la réponse (after() dans les routes) : un retour d'iPay
 * ne doit pas attendre l'envoi. S'il échoue, confirmation_envoyee_at reste
 * vide et la tâche de nuit le renvoie.
 */

export type ResultatActivation =
  | {
      etat: 'active';
      user_id: string;
      debut: string;
      fin: string;
      prolonge: boolean;
      billing_cycle: string;
      montant: number;
      statut_precedent: string;
      transaction_number: string;
    }
  | {
      etat: 'deja_active';
      user_id: string | null;
      fin: string | null;
      billing_cycle: string;
      montant: number;
      transaction_number: string;
    }
  | { etat: 'sans_compte'; transaction_number: string }
  | { etat: 'introuvable' };

/** La base a refusé l'ouverture : rien n'a été écrit, l'appel peut être refait. */
export class ErreurActivation extends Error {
  constructor(readonly code: string | null) {
    super(`activer_paiement_confirme a échoué (${code ?? 'sans code'})`);
    this.name = 'ErreurActivation';
  }
}

export async function activerPaiementConfirme(
  service: SupabaseClient,
  demandeId: string,
  options: { referenceIpay?: string | null; validePar?: string | null } = {},
): Promise<ResultatActivation> {
  const { data, error } = await service.rpc('activer_paiement_confirme', {
    p_demande: demandeId,
    p_reference_ipay: options.referenceIpay || null,
    p_valide_par: options.validePar ?? null,
  });
  if (error || !data || typeof data !== 'object') {
    throw new ErreurActivation((error as { code?: string } | null)?.code ?? null);
  }
  return data as ResultatActivation;
}

interface DemandePayee {
  id: string;
  user_id: string | null;
  billing_cycle: string;
  amount: number;
  transaction_number: string;
  status: string;
  verified_at: string | null;
  subscription_expires_at: string | null;
  confirmation_envoyee_at: string | null;
}

interface ProfilDuLecteur {
  email: string | null;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
}

/** « Aïcha Moussa », ou une chaîne vide : le mail dit alors « Bonjour, ». */
export function nomDuLecteur(profil: Partial<ProfilDuLecteur> | null | undefined): string {
  const complet = profil?.full_name?.trim();
  if (complet) return complet;
  return [profil?.first_name?.trim(), profil?.last_name?.trim()].filter(Boolean).join(' ');
}

/**
 * Envoie le mail « paiement reçu » d'une demande validée, une seule fois, puis
 * inscrit le lecteur à la newsletter (comprise dans NFI+). Ne lève jamais :
 * renvoie true quand le mail est parti (ou l'était déjà).
 */
export async function envoyerConfirmationDePaiement(service: SupabaseClient, demandeId: string): Promise<boolean> {
  try {
    const { data: demande, error } = await service
      .from('payment_requests')
      .select('id, user_id, billing_cycle, amount, transaction_number, status, verified_at, subscription_expires_at, confirmation_envoyee_at')
      .eq('id', demandeId)
      .maybeSingle<DemandePayee>();
    if (error) throw error;
    if (!demande || demande.status !== 'verified' || !demande.user_id || !demande.subscription_expires_at) return false;
    if (demande.confirmation_envoyee_at) return true;

    const { data: profil, error: erreurProfil } = await service
      .from('user_profiles')
      .select('email, full_name, first_name, last_name')
      .eq('id', demande.user_id)
      .maybeSingle<ProfilDuLecteur>();
    if (erreurProfil) throw erreurProfil;
    if (!profil?.email) return false;

    const mail = await applyOverridesTo(
      'payment_confirmation',
      paymentConfirmationEmail({
        name: nomDuLecteur(profil),
        billingCycle: demande.billing_cycle,
        expiresAt: demande.subscription_expires_at,
        amount: demande.amount,
        reference: demande.transaction_number,
        paidAt: demande.verified_at ?? new Date().toISOString(),
      }),
    );
    const envoi = await sendTransactionalEmail({
      to: profil.email,
      ...mail,
      emailType: 'payment_confirmation',
      userId: demande.user_id,
    });
    if (!envoi) return false;

    const { error: erreurMarque } = await service
      .from('payment_requests')
      .update({ confirmation_envoyee_at: new Date().toISOString() })
      .eq('id', demande.id)
      .is('confirmation_envoyee_at', null);
    if (erreurMarque) {
      Sentry.captureException(erreurMarque, { tags: { context: 'paiement-confirmation-marque' }, extra: { demandeId } });
    }

    // La newsletter en entier fait partie de NFI+. Une adresse désinscrite
    // n'est pas réinscrite : c'était son choix (voir upsertNewsletterSubscriber).
    await upsertNewsletterSubscriber({ email: profil.email, source: 'premium_upgrade', userId: demande.user_id }).catch((err) =>
      Sentry.captureException(err, { tags: { context: 'paiement-newsletter' }, extra: { demandeId } }),
    );
    return true;
  } catch (err) {
    Sentry.captureException(err, { tags: { context: 'paiement-confirmation' }, extra: { demandeId } });
    return false;
  }
}
