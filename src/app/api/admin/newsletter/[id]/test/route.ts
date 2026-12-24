import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { requireAdmin } from '@/lib/admin-auth';
import { isValidUUID, safeParseJSON, isValidEmail } from '@/lib/validation';
import { serverError } from '@/lib/api-error';
import { getIssue } from '@/lib/newsletter/issues';
import { renderPremiumBriefingHtml } from '@/emails/render';
import { sendTransactionalEmail } from '@/lib/email';
import { logAuditEvent } from '@/lib/audit';
import { SITE_URL } from '@/lib/config';
import { RESEAUX_DES_MAILS } from '@/lib/reseaux-sociaux';

interface Params { id: string; }

/**
 * POST /api/admin/newsletter/:id/test
 * Body : { to?: string }   (default = current admin email)
 * Sends the rendered newsletter to a single address for QA. Admin only.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<Params> }) {
  try {
    const auth = await requireAdmin();
    if ('error' in auth) return auth.error;
    const { user } = auth;
    const { id } = await ctx.params;
    if (!isValidUUID(id)) {
      return NextResponse.json({ error: 'Identifiant de numéro invalide.' }, { status: 400 });
    }

    const body = (await safeParseJSON(req)) as { to?: string } | null;
    const to = body?.to && isValidEmail(body.to) ? body.to : user.email;
    if (!to || !isValidEmail(to)) {
      return NextResponse.json({ error: 'L’adresse du test est invalide.' }, { status: 400 });
    }

    const issue = await getIssue(id);
    if (!issue) {
      return NextResponse.json({ error: 'Ce numéro n’existe plus.' }, { status: 404 });
    }

    const html = await renderPremiumBriefingHtml({
      issue: issue.content,
      siteUrl: SITE_URL,
      managePreferencesUrl: `${SITE_URL}/compte/preferences-newsletter`,
      unsubscribeUrl: `${SITE_URL}/api/newsletter/unsubscribe?token=TEST`,
      socials: RESEAUX_DES_MAILS,
    });

    const result = await sendTransactionalEmail({
      to,
      subject: `[TEST] ${issue.subject || 'Newsletter NFI REPORT'}`,
      html,
    });

    if (!result) {
      Sentry.captureMessage('Newsletter test send returned null', {
        level: 'warning',
        extra: { issueId: id, to },
      });
      return NextResponse.json({ error: 'L’envoi n’est pas réglé sur ce serveur. Rien n’est parti.' }, { status: 500 });
    }

    await logAuditEvent(user.id, 'newsletter.test', 'newsletter', id, { to });
    return NextResponse.json({ success: true, sentTo: to });
  } catch (err) {
    return serverError(err, 'admin-newsletter-test');
  }
}
