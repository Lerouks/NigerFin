import * as Sentry from '@sentry/nextjs';
import { createServiceClient } from '@/lib/supabase';
import { isValidUUID, normalizeEmail } from '@/lib/validation';
import { sortirDeLaListe } from '@/lib/newsletter/subscribers';
import { apiResend } from '@/lib/newsletter/resend-api';
import { retirerContact } from '@/lib/newsletter/liste-resend';

/**
 * Ce que Resend nous apprend d'un numéro du Relevé NFI parti en envoi groupé
 * (Broadcast) : reçu, ouvert, cliqué, en rebond, classé indésirable, et les
 * désabonnements faits avec le bouton de la messagerie.
 *
 * Un envoi groupé ne porte pas nos étiquettes : le numéro se retrouve par
 * l'identifiant de l'envoi, noté avant son départ, et l'abonné par son adresse.
 * L'adresse n'est jamais recopiée dans le suivi : elle survivrait à la
 * suppression du compte.
 */

export type TypeAvis = 'delivered' | 'opened' | 'clicked' | 'bounced' | 'complained';

export interface AvisNumero {
  type: TypeAvis;
  /** Identifiant de l'envoi chez Resend (broadcast_id). */
  envoiId: string;
  /** En-tête svix-id : un avis livré deux fois garde le même. */
  avisId: string | null;
  adresse: string | null;
  emailId: string | null;
  /** Adresse du lien cliqué. */
  lien?: string;
  /** Type du rebond : « Permanent » ou « Temporary ». */
  rebond?: string;
}

const COMPTEUR: Record<TypeAvis, string | null> = {
  delivered: 'delivered_count',
  opened: 'opened_count',
  clicked: 'clicked_count',
  bounced: 'bounced_count',
  complained: null,
};

/** Le lien sans ce qui suit « ? » : il peut porter le jeton personnel d'un lecteur. */
function sansParametres(lien: string | undefined): string | undefined {
  return lien?.split(/[?#]/, 1)[0];
}

/**
 * Range un avis. Lève une erreur si la base refuse : la route répond alors 500,
 * et Resend redonne l'avis plus tard.
 */
export async function enregistrerAvis(avis: AvisNumero): Promise<'enregistre' | 'doublon' | 'inconnu'> {
  if (!isValidUUID(avis.envoiId)) return 'inconnu';
  const supabase = createServiceClient();
  if (!supabase) throw new Error('Supabase service client unavailable');

  const { data: numero, error: erreurNumero } = await supabase
    .from('newsletter_issues')
    .select('id, envoi_premium_id')
    .or(`envoi_premium_id.eq.${avis.envoiId},envoi_free_id.eq.${avis.envoiId}`)
    .maybeSingle();
  if (erreurNumero) throw new Error(`Avis Resend, numéro illisible : ${erreurNumero.message}`);
  if (!numero) return 'inconnu';

  // Le statut d'abord : rejoué, il ne change rien, alors qu'un avis déjà rangé
  // s'arrête avant d'arriver jusque-là. Un rebond passager (boîte pleine) ne
  // retire personne de la liste.
  const adresse = avis.adresse ? normalizeEmail(avis.adresse) : null;
  if (adresse && avis.type === 'complained') await sortirDeLaListe(adresse, 'complained');
  if (adresse && avis.type === 'bounced' && !/^(temporary|transient)$/i.test(avis.rebond ?? '')) {
    await sortirDeLaListe(adresse, 'bounced');
  }

  let abonne: string | null = null;
  if (adresse) {
    const { data, error } = await supabase.from('newsletter_subscribers').select('id').eq('email', adresse).maybeSingle();
    if (error) throw new Error(`Avis Resend, abonné illisible (${error.code ?? 'sans code'})`);
    abonne = data?.id ?? null;
  }

  const { error: refus } = await supabase.from('newsletter_events').insert({
    issue_id: numero.id,
    subscriber_id: abonne,
    event_type: avis.type,
    avis_id: avis.avisId,
    meta: {
      resend_id: avis.emailId,
      version: numero.envoi_premium_id === avis.envoiId ? 'premium' : 'free',
      ...(avis.lien ? { lien: sansParametres(avis.lien) } : {}),
      ...(avis.rebond ? { rebond: avis.rebond } : {}),
    },
  });
  if (refus?.code === '23505') return 'doublon';
  if (refus) throw new Error(`Avis Resend non enregistré (${refus.code ?? 'sans code'})`);

  // Le compteur affiché dans l'admin ; les avis rangés restent la référence.
  const compteur = COMPTEUR[avis.type];
  if (compteur) {
    const { error } = await supabase.rpc('increment_newsletter_counter', { p_issue_id: numero.id, p_field: compteur });
    if (error) Sentry.captureException(error, { tags: { context: 'webhook-resend-counter' } });
  }
  return 'enregistre';
}

/**
 * Un lecteur s'est désabonné chez Resend (le bouton de Gmail ou de l'iPhone).
 * Son contact est ensuite effacé de Resend : s'il se réabonne un jour sur le
 * site, il repartira d'un contact neuf, et non d'un contact resté désabonné.
 */
export async function desabonnerDepuisResend(contact: { id: string; email: string }): Promise<void> {
  await sortirDeLaListe(contact.email, 'unsubscribed');
  const api = apiResend();
  if (api) await retirerContact(api, { id: contact.id }, { sansReprise: true });
}
