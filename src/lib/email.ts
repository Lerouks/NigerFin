import { Resend } from 'resend';
import * as Sentry from '@sentry/nextjs';
import { ADRESSE_CONTACT, EXPEDITEUR } from '@/lib/emails/expediteur';

let resendInstance: Resend | null = null;

function getResend(): Resend | null {
  if (!process.env.RESEND_API_KEY) {
    console.error('[EMAIL] RESEND_API_KEY is not configured');
    return null;
  }
  if (!resendInstance) {
    resendInstance = new Resend(process.env.RESEND_API_KEY);
  }
  return resendInstance;
}

/** Strip HTML tags to produce a plain-text version of the email */
function htmlToPlainText(html: string): string {
  return html
    // En-tête (styles du mode sombre), ligne d'aperçu cachée et commentaires Outlook : rien à lire.
    .replace(/<head[\s\S]*?<\/head>/gi, '')
    .replace(/<!--apercu-->[\s\S]*?<!--\/apercu-->/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<div class="img-sombre"[\s\S]*?<\/div>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    // Pied de fiche (référence d'un paiement) : « Référence : NFI-… », comme une ligne de la fiche.
    .replace(/(<p[^>]*\bclass="fpl\b[^>]*>[\s\S]*?)<\/p>\s*/gi, '$1 : ')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    // Fiche : « Formule : Premium, 1 an », le libellé (cellule fl) puis sa valeur.
    .replace(/(<td[^>]*\bclass="fl\b[^>]*>[\s\S]*?)<\/td>/gi, '$1 :</td>')
    // Deux cellules voisines ne se collent plus : « 1 Les articles Premium ».
    .replace(/<\/td>\s*<td/gi, '</td> <td')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<li[^>]*>/gi, '  • ')
    // Logos des réseaux (une image dans un lien) : « Facebook : https://… », sinon
    // la version texte perdait tous ces liens (23/12/2026).
    .replace(/<a[^>]*href="([^"]*)"[^>]*>\s*<img[^>]*\/reseau-[a-z]+\.png"[^>]*alt="([^"]+)"[^>]*>\s*<\/a>/gi,
      (_m, href: string, nom: string) => `${nom} : ${href}\n`)
    // Un lien garde son libellé, suivi de son adresse.
    .replace(/<a[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/gi, (_m, href: string, libelle: string) => {
      const l = libelle.replace(/&nbsp;|\u00a0/g, ' ').replace(/\s*→\s*$/, '').trim();
      // « Contact : contact@nfireport.com » : ni « mailto: » ni objet codé, que personne ne lit.
      const adresse = /^mailto:/i.test(href) ? href.slice(7).replace(/\?.*$/, '') : href;
      return l && l !== adresse ? `${l} : ${adresse}` : adresse;
    })
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&zwnj;/g, '')
    .replace(/&middot;/g, '·')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    // Ni espace en début ou en fin de ligne, ni ligne faite d'une seule espace.
    .replace(/^[ \t\u00a0]+|[ \t\u00a0]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export interface EmailAttachment {
  /** File name shown to the recipient (e.g. "facture-FAC-2026-0001.pdf"). */
  filename: string;
  /** Raw bytes of the attachment. */
  content: Buffer;
  /** Optional, defaults to 'application/octet-stream' if omitted. */
  contentType?: string;
}

export async function sendTransactionalEmail({
  to,
  subject,
  html,
  attachments,
  unsubscribeUrl,
  emailType,
  userId,
}: {
  to: string;
  subject: string;
  html: string;
  attachments?: EmailAttachment[];
  /**
   * URL HTTPS de désabonnement one-click (RFC 8058). Si fournie,
   * ajoute les headers `List-Unsubscribe` HTTPS + mailto et le
   * `List-Unsubscribe-Post` qui débloque le bouton "Se désabonner"
   * dans Gmail / Yahoo / Apple Mail.
   */
  unsubscribeUrl?: string;
  /**
   * Type d'e-mail transactionnel (cle du registre). Pose comme tag Resend
   * `nfi_email_type` pour que le webhook puisse corréler ouverture/clic/rebond
   * dans transactional_email_events. Optionnel : sans lui, l'e-mail part quand
   * même mais n'est pas tracké.
   */
  emailType?: string;
  /** Id du destinataire (tag Resend `nfi_user_id`), pour le suivi par utilisateur. */
  userId?: string;
}) {
  const resend = getResend();
  if (!resend) {
    const msg = '[EMAIL] Cannot send email: Resend not configured';
    // Jamais l'adresse du destinataire dans les journaux ni chez Sentry : l'objet et le type suffisent.
    console.error(msg, { subject, emailType });
    Sentry.captureMessage(msg, { level: 'error', extra: { subject, emailType } });
    return null;
  }

  try {
    // RFC 8058 + 2369, seulement pour un mail de la newsletter (unsubscribeUrl
    // fourni) : HTTPS + mailto + One-Click, ce qui affiche le bouton « Se
    // désabonner » de Gmail, Yahoo et Apple Mail. Les mails de compte, de
    // paiement, de facture et de la liste d'attente n'en portent aucun, sinon
    // ce bouton apparaîtrait aussi en haut d'un mail de mot de passe
    // (décision du propriétaire, 23/11/2026).
    const headers: Record<string, string> = {};
    if (unsubscribeUrl) {
      headers['List-Unsubscribe'] = `<${unsubscribeUrl}>, <mailto:${ADRESSE_CONTACT}?subject=unsubscribe>`;
      headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
    }

    // Tags Resend (Phase 3) : corrélation webhook -> transactional_email_events.
    // Valeurs restreintes par Resend a [A-Za-z0-9_-] ; email_type et UUID valides.
    const tags: { name: string; value: string }[] = [];
    if (emailType && /^[A-Za-z0-9_-]+$/.test(emailType)) tags.push({ name: 'nfi_email_type', value: emailType });
    if (userId && /^[A-Za-z0-9_-]+$/.test(userId)) tags.push({ name: 'nfi_user_id', value: userId });

    const result = await resend.emails.send({
      from: EXPEDITEUR,
      replyTo: ADRESSE_CONTACT,
      to,
      subject,
      html,
      text: htmlToPlainText(html),
      ...(unsubscribeUrl ? { headers } : {}),
      ...(tags.length ? { tags } : {}),
      attachments: attachments?.map((a) => ({
        filename: a.filename,
        content: a.content,
        contentType: a.contentType,
      })),
    });

    if (result.error) {
      console.error('[EMAIL] Resend API error:', result.error, { subject, emailType });
      Sentry.captureMessage('[EMAIL] Resend API error', {
        level: 'error',
        extra: { subject, emailType, error: result.error },
      });
      return null;
    }

    Sentry.captureMessage('[EMAIL] Sent successfully', {
      level: 'info',
      extra: { subject, id: result.data?.id },
    });
    return result;
  } catch (err) {
    console.error('[EMAIL] Failed to send:', err, { subject, emailType });
    Sentry.captureException(err, {
      tags: { context: 'email-send' },
      extra: { subject, emailType },
    });
    throw err;
  }
}
