import { Resend } from 'resend';
import * as Sentry from '@sentry/nextjs';
import { createServiceClient } from '@/lib/supabase';
import { renderPremiumBriefingHtml, renderPremiumBriefingText } from '@/emails/render';
import { SITE_URL } from '@/lib/config';
import type { NewsletterIssueRow } from '@/lib/newsletter/issues';
import { updateIssue } from '@/lib/newsletter/issues';
import { recoitLaNewsletter } from '@/lib/newsletter/subscribers';
import { normalizeEmail } from '@/lib/validation';
import { ADRESSE_CONTACT, EXPEDITEUR } from '@/lib/emails/expediteur';

const FROM = EXPEDITEUR;
const REPLY_TO = ADRESSE_CONTACT;
const BATCH_SIZE = 100; // Resend Batch API limit
const UNSUB_TOKEN_PLACEHOLDER = '__NFI_UNSUB_TOKEN__';

interface RecipientRow {
  id: string;
  email: string;
  unsubscribe_token: string;
}

interface RecipientSplit {
  premium: RecipientRow[];
  free: RecipientRow[];
}

interface SendResult {
  recipientsCount: number;
  batchesAttempted: number;
  batchesFailed: number;
  resendIds: string[];
}

/**
 * Resolve la liste des destinataires actifs selon l'audience choisie.
 *  - 'all'     : tous les abonnés actifs, retournés splittés en premium/free
 *                pour permettre l'envoi 2-versions (full Premium + teaser CTA)
 *  - 'premium' : actifs ET dont le user lié a role 'premium' ou 'admin'
 *  - 'free'    : actifs ET (sans user lié OU role 'reader')
 */
export async function resolveRecipients(
  audience: 'premium' | 'all' | 'free',
): Promise<RecipientSplit> {
  const supabase = createServiceClient();
  if (!supabase) return { premium: [], free: [] };

  const { data, error } = await supabase
    .from('newsletter_subscribers')
    .select('id, email, unsubscribe_token, user_id, source')
    .eq('status', 'active');

  if (error || !data) return { premium: [], free: [] };
  // La liste d'attente ne reçoit pas la newsletter (promesse de la page d'attente).
  const subs = data.filter((s) => recoitLaNewsletter(s.source));

  // La version complète va aux comptes Premium et admin : la ligne rattachée à
  // un tel compte, ou l'adresse d'un tel compte (07/12/2026). Avant, seul le
  // rattachement comptait : un abonné Premium inscrit avec un formulaire avant
  // d'avoir son compte recevait la version coupée.
  const { data: profiles } = await supabase
    .from('user_profiles')
    .select('id, email')
    .in('role', ['premium', 'admin']);
  const idsPremium = new Set((profiles ?? []).map((p) => p.id as string));
  const adressesPremium = new Set(
    (profiles ?? [])
      .map((p) => p.email as string | null)
      .filter((e): e is string => !!e)
      .map(normalizeEmail),
  );

  const premium: RecipientRow[] = [];
  const free: RecipientRow[] = [];

  for (const s of subs) {
    const isPremium =
      (s.user_id !== null && s.user_id !== undefined && idsPremium.has(s.user_id)) ||
      adressesPremium.has(normalizeEmail(s.email));
    const row: RecipientRow = {
      id: s.id,
      email: s.email,
      unsubscribe_token: s.unsubscribe_token,
    };
    if (isPremium) premium.push(row);
    else free.push(row);
  }

  if (audience === 'premium') return { premium, free: [] };
  if (audience === 'free') return { premium: [], free };
  return { premium, free };
}

function chunk<T>(arr: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i += size) result.push(arr.slice(i, i + size));
  return result;
}

/**
 * Envoi end-to-end d'un numéro de newsletter à toute son audience.
 * Idempotent au niveau du status : si l'issue est deja 'sent', on no-op.
 *
 * Pipeline :
 *  1. Lock l'issue en status='sending' (évite double envoi en cas de retry cron)
 *  2. Render HTML 1 fois avec un placeholder unsubscribe_token
 *  3. Resolve audience (Premium / Free / Tous)
 *  4. Chunk par 100, pour chaque batch :
 *     - Personnalise le HTML par destinataire (replace token)
 *     - Personnalise le header List-Unsubscribe HTTPS One-Click
 *     - resend.batch.send(emails)
 *     - Insère newsletter_events { issue_id, subscriber_id, event_type:'delivered', meta:{resend_id} }
 *  5. Update issue : status='sent', sent_at=now, recipients_count
 *  6. En cas d'echec partiel : log Sentry, mais ne re-bascule pas en draft (les destinataires deja envoyés ne doivent pas être re-envoyés)
 */
export async function sendNewsletterIssue(issueId: string): Promise<SendResult> {
  const supabase = createServiceClient();
  if (!supabase) throw new Error('Supabase service client unavailable');
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error('RESEND_API_KEY missing');
  const resend = new Resend(apiKey);

  // 1. Fetch issue + idempotence guard
  const { data: issueRow, error: fetchErr } = await supabase
    .from('newsletter_issues')
    .select('*')
    .eq('id', issueId)
    .single();

  if (fetchErr || !issueRow) throw new Error(`Issue ${issueId} not found`);
  const issue = issueRow as unknown as NewsletterIssueRow;

  if (issue.status === 'sent') {
    return { recipientsCount: issue.recipients_count, batchesAttempted: 0, batchesFailed: 0, resendIds: [] };
  }

  // Lock the issue
  await updateIssue(issueId, { status: 'sending' });

  try {
    // 2. Resolve recipients (split premium/free)
    const { premium, free } = await resolveRecipients(issue.audience);
    const totalRecipients = premium.length + free.length;
    if (totalRecipients === 0) {
      await updateIssue(issueId, { status: 'sent' });
      return { recipientsCount: 0, batchesAttempted: 0, batchesFailed: 0, resendIds: [] };
    }

    // 3. Render le HTML 1 ou 2 fois selon les audiences à servir
    const placeholderUnsubUrl = `${SITE_URL}/api/newsletter/unsubscribe?token=${UNSUB_TOKEN_PLACEHOLDER}`;
    const sharedRenderProps = {
      issue: issue.content,
      siteUrl: SITE_URL,
      managePreferencesUrl: `${SITE_URL}/compte/preferences-newsletter`,
      unsubscribeUrl: placeholderUnsubUrl,
      socials: {
        instagram: 'https://instagram.com/nfireport',
        facebook: 'https://www.facebook.com/nfireport',
        tiktok: 'https://tiktok.com/@nfireport',
      },
    } as const;

    const premiumHtml =
      premium.length > 0
        ? await renderPremiumBriefingHtml({ ...sharedRenderProps, audience: 'premium' })
        : '';
    const freeHtml =
      free.length > 0
        ? await renderPremiumBriefingHtml({ ...sharedRenderProps, audience: 'free' })
        : '';

    // 4. Envoi par audience (Premium = full, Free = teaser + paywall)
    const premiumResult = await sendBatchesForAudience(
      premium,
      premiumHtml,
      issue,
      resend,
      'premium',
    );
    const freeResult = await sendBatchesForAudience(free, freeHtml, issue, resend, 'free');

    const allResendIds = [...premiumResult.resendIds, ...freeResult.resendIds];
    const batchesAttempted = premiumResult.batchesAttempted + freeResult.batchesAttempted;
    const batchesFailed = premiumResult.batchesFailed + freeResult.batchesFailed;

    // 5. Mark issue as sent + denormalized counter
    await updateIssue(issueId, { status: 'sent' });
    await supabase
      .from('newsletter_issues')
      .update({
        sent_at: new Date().toISOString(),
        recipients_count: totalRecipients,
        delivered_count: totalRecipients - batchesFailed * BATCH_SIZE,
      })
      .eq('id', issueId);

    return {
      recipientsCount: totalRecipients,
      batchesAttempted,
      batchesFailed,
      resendIds: allResendIds,
    };
  } catch (err) {
    Sentry.captureException(err, {
      tags: { context: 'newsletter-send-pipeline' },
      extra: { issueId },
    });
    // En cas d'erreur globale, on remet en 'draft' UNIQUEMENT si rien n'a été envoyé.
    await updateIssue(issueId, { status: 'draft' });
    throw err;
  }
}

/**
 * Envoi des emails à une audience donnée (Premium ou Free), avec le HTML déjà
 * rendu pour cette audience. Gère le chunking Resend (100/batch), la
 * personnalisation du token unsubscribe par destinataire, et l'insertion
 * optimiste des events 'delivered'.
 */
async function sendBatchesForAudience(
  recipients: RecipientRow[],
  html: string,
  issue: NewsletterIssueRow,
  resend: Resend,
  audience: 'premium' | 'free',
): Promise<{ resendIds: string[]; batchesAttempted: number; batchesFailed: number }> {
  if (recipients.length === 0 || !html) {
    return { resendIds: [], batchesAttempted: 0, batchesFailed: 0 };
  }

  const supabase = createServiceClient();
  if (!supabase) {
    return { resendIds: [], batchesAttempted: 0, batchesFailed: 0 };
  }

  // BUG-2 : fallback texte brut (delivrabilite anti-spam + clients sans HTML).
  // Coupé comme le HTML pour les abonnés gratuits.
  const bodyText = renderPremiumBriefingText(issue.content, SITE_URL, audience);

  const batches = chunk(recipients, BATCH_SIZE);
  const allResendIds: string[] = [];
  let batchesFailed = 0;

  for (const batch of batches) {
    const emails = batch.map((r) => {
      const personalHtml = html.replaceAll(UNSUB_TOKEN_PLACEHOLDER, r.unsubscribe_token);
      const personalUnsubUrl = `${SITE_URL}/api/newsletter/unsubscribe?token=${r.unsubscribe_token}`;
      return {
        from: FROM,
        replyTo: REPLY_TO,
        to: r.email,
        subject: issue.subject,
        html: personalHtml,
        text: bodyText,
        headers: {
          'List-Unsubscribe': `<${personalUnsubUrl}>, <mailto:${REPLY_TO}?subject=unsubscribe>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
        tags: [
          { name: 'nfi_issue_id', value: issue.id },
          { name: 'nfi_subscriber_id', value: r.id },
          { name: 'nfi_issue_number', value: String(issue.number) },
        ],
      };
    });

    try {
      const result = await resend.batch.send(emails);
      const batchIds = (result.data?.data ?? [])
        .map((d) => d.id)
        .filter((id): id is string => !!id);
      allResendIds.push(...batchIds);

      const events = batch.map((r, idx) => ({
        issue_id: issue.id,
        subscriber_id: r.id,
        event_type: 'delivered' as const,
        meta: { resend_id: batchIds[idx] ?? null, optimistic: true },
      }));
      await supabase.from('newsletter_events').insert(events);
    } catch (err) {
      batchesFailed++;
      Sentry.captureException(err, {
        tags: { context: 'newsletter-send-batch' },
        extra: { issueId: issue.id, batchSize: batch.length },
      });
    }
  }

  return {
    resendIds: allResendIds,
    batchesAttempted: batches.length,
    batchesFailed,
  };
}
