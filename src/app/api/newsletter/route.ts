import { NextRequest, NextResponse } from 'next/server';
import { sendTransactionalEmail } from '@/lib/email';
import { newsletterWelcomeEmail } from '@/lib/email-templates';
import { applyOverridesTo } from '@/lib/emails/overrides';
import { isValidEmail, safeParseJSON } from '@/lib/validation';
import { checkRateLimit, getClientIP, RATE_LIMITS } from '@/lib/rate-limit';
import { lienDesinscription, upsertNewsletterSubscriber } from '@/lib/newsletter/subscribers';
import * as Sentry from '@sentry/nextjs';
import { jetonTurnstileValable, MESSAGE_TURNSTILE } from '@/lib/turnstile';
import { DEMANDE_ILLISIBLE, ERREUR_SERVEUR } from '@/lib/api/messages';

/** Les sources qu'envoient les formulaires du site (NewsletterForm, FenetreNewsletter). */
const SOURCES_PERMISES = new Set(['form', 'form_home', 'popup_scroll', 'signup']);

interface SubscribePayload {
  email?: string;
  /** Optional source hint sent by the client (e.g. 'popup', 'form_homepage'). */
  source?: string;
  /** Le jeton de Turnstile, exigé seulement quand le contrôle anti-robots est en service. */
  captchaToken?: string;
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIP(request);

    // Limite persistante : 30 par heure et par adresse IP (RATE_LIMITS.newsletter)
    const rl = await checkRateLimit(
      `newsletter:${ip}`,
      RATE_LIMITS.newsletter.limit,
      RATE_LIMITS.newsletter.windowMs,
    );
    if (rl.limited) {
      return NextResponse.json(
        { error: 'Trop de requêtes. Réessayez plus tard.' },
        { status: 429 },
      );
    }

    const body = await safeParseJSON(request);
    if (!body) {
      return NextResponse.json({ error: DEMANDE_ILLISIBLE }, { status: 400 });
    }

    const { email, source, captchaToken } = body as SubscribePayload;
    // Seules les sources du site s'enregistrent : une chaîne quelconque
    // s'afficherait dans les statistiques du Cockpit, et « prelaunch » rangerait
    // l'adresse dans la liste d'attente, qui ne reçoit pas la newsletter.
    const sourceSure = typeof source === 'string' && SOURCES_PERMISES.has(source) ? source : 'form';

    if (!(await jetonTurnstileValable(captchaToken, ip))) {
      return NextResponse.json({ error: MESSAGE_TURNSTILE, code: 'captcha' }, { status: 400 });
    }

    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'Email invalide' }, { status: 400 });
    }

    // Source de vérité : newsletter_subscribers (inscription idempotente). Le
    // compte rattaché est celui qui porte la même adresse, retrouvé par
    // upsertNewsletterSubscriber, jamais la session : avant le 07/12/2026, un
    // lecteur connecté qui inscrivait une autre adresse voyait son propre
    // compte marqué « inscrit » et l'inscription rattachée à lui.
    const result = await upsertNewsletterSubscriber({
      email: email!,
      source: sourceSure,
    });

    // Send branded welcome email only on first subscription or after reactivation.
    if (result.isNew || result.reactivated) {
      const desinscription = await lienDesinscription(result.id);
      const welcome = await applyOverridesTo('newsletter_welcome', newsletterWelcomeEmail(desinscription));
      await sendTransactionalEmail({
        to: email!,
        subject: welcome.subject,
        html: welcome.html,
        emailType: 'newsletter_welcome',
        ...(desinscription ? { unsubscribeUrl: desinscription } : {}),
      }).catch((err) => {
        // Jamais l'adresse du lecteur chez Sentry (règle de src/lib/email.ts).
        Sentry.captureException(err, {
          tags: { context: 'newsletter-welcome-email' },
        });
      });
    }

    return NextResponse.json({
      success: true,
      isNew: result.isNew,
      reactivated: result.reactivated,
    });
  } catch (err) {
    Sentry.captureException(err, { tags: { context: 'newsletter-subscribe' } });
    return NextResponse.json({ error: ERREUR_SERVEUR }, { status: 500 });
  }
}
