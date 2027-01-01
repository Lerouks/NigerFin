import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { isValidUUID, safeParseJSON } from '@/lib/validation';
import { serverError } from '@/lib/api-error';
import { mettreALaCorbeille } from '@/lib/corbeille';
import {
  ceQuiManque,
  getIssue,
  NumeroParti,
  updateIssue,
  type NewsletterAudience,
  type NewsletterStatus,
  type UpdateIssueInput,
} from '@/lib/newsletter/issues';
import { dateACorriger } from '@/emails/brief/jour';
import type { NewsletterIssue } from '@/emails/types';

const VALID_AUDIENCES: NewsletterAudience[] = ['premium', 'all', 'free'];
/** « sending » et « sent » n'appartiennent qu'à l'envoi : ils ne se posent pas à la main. */
const VALID_STATUSES: NewsletterStatus[] = ['draft', 'scheduled', 'cancelled'];

interface Params { id: string; }

export async function GET(_req: NextRequest, ctx: { params: Promise<Params> }) {
  try {
    const auth = await requireAdmin();
    if ('error' in auth) return auth.error;
    const { id } = await ctx.params;
    if (!isValidUUID(id)) {
      return NextResponse.json({ error: 'Identifiant de numéro invalide.' }, { status: 400 });
    }
    const issue = await getIssue(id);
    if (!issue) {
      return NextResponse.json({ error: 'Ce numéro n’existe plus.' }, { status: 404 });
    }
    return NextResponse.json({ issue });
  } catch (err) {
    return serverError(err, 'admin-newsletter-get');
  }
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<Params> }) {
  try {
    const auth = await requireAdmin();
    if ('error' in auth) return auth.error;
    const { id } = await ctx.params;
    if (!isValidUUID(id)) {
      return NextResponse.json({ error: 'Identifiant de numéro invalide.' }, { status: 400 });
    }

    const body = (await safeParseJSON(req)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: 'Demande illisible. Rechargez la page, puis recommencez.' }, { status: 400 });
    }

    const patch: UpdateIssueInput = {};

    if (typeof body.subject === 'string') patch.subject = body.subject.slice(0, 200);
    if (body.preheader === null || typeof body.preheader === 'string') {
      patch.preheader = body.preheader as string | null;
    }
    if (typeof body.slug === 'string' && /^[a-z0-9-]+$/.test(body.slug)) {
      patch.slug = body.slug;
    }
    if (typeof body.audience === 'string' && VALID_AUDIENCES.includes(body.audience as NewsletterAudience)) {
      patch.audience = body.audience as NewsletterAudience;
    }
    if (typeof body.status === 'string' && VALID_STATUSES.includes(body.status as NewsletterStatus)) {
      patch.status = body.status as NewsletterStatus;
    }
    if (body.scheduled_at === null) patch.scheduled_at = null;
    if (typeof body.scheduled_at === 'string') {
      const depart = new Date(body.scheduled_at);
      if (Number.isNaN(depart.getTime())) {
        return NextResponse.json({ error: 'La date de départ est illisible.' }, { status: 400 });
      }
      patch.scheduled_at = depart.toISOString();
    }
    if (body.content && typeof body.content === 'object') {
      patch.content = body.content as NewsletterIssue;
    }

    // Un numéro programmé part sans que personne ne le relise : on refuse tout
    // de suite ce qui l'empêcherait de partir, ou le ferait partir vide.
    const actuel = await getIssue(id);
    if (!actuel) return NextResponse.json({ error: 'Ce numéro n’existe plus.' }, { status: 404 });
    const voulu = { ...actuel, ...patch };
    if (voulu.status === 'scheduled') {
      const depart = voulu.scheduled_at ? Date.parse(voulu.scheduled_at) : null;
      if (depart === null) {
        return NextResponse.json({ error: 'Choisissez une date de départ, ou annulez la programmation.' }, { status: 400 });
      }
      const nouveauDepart = actuel.status !== 'scheduled' || !actuel.scheduled_at || depart !== Date.parse(actuel.scheduled_at);
      if (nouveauDepart && depart <= Date.now()) {
        return NextResponse.json({ error: 'Ce départ est déjà passé. Choisissez une autre date.' }, { status: 400 });
      }
      const manque = ceQuiManque(voulu);
      if (manque) {
        return NextResponse.json({ error: `Il manque ${manque}. Complétez le numéro avant de le programmer.` }, { status: 422 });
      }
      // La date en haut du mail dit si le numéro porte la citation : elle doit être celle du départ.
      const date = voulu.content.brief ? dateACorriger(voulu.content.issueDateLabel ?? '', new Date(depart).toISOString()) : null;
      if (date) {
        return NextResponse.json({ error: `La date en haut du mail n’est pas celle du départ. Écrivez « ${date} », puis recommencez.` }, { status: 422 });
      }
    }

    const issue = await updateIssue(id, patch);
    return NextResponse.json({ issue });
  } catch (err) {
    if (err instanceof NumeroParti) return NextResponse.json({ error: err.message }, { status: 409 });
    return serverError(err, 'admin-newsletter-update');
  }
}

// DELETE: le numéro part à la corbeille, avec ses événements d'envoi. Un
// numéro déjà envoyé, ou en cours d'envoi, reste impossible à supprimer : la
// corbeille applique ce refus elle-même, dans la même transaction.
export async function DELETE(_req: NextRequest, ctx: { params: Promise<Params> }) {
  try {
    const auth = await requireAdmin();
    if ('error' in auth) return auth.error;
    const { id } = await ctx.params;
    if (!isValidUUID(id)) {
      return NextResponse.json({ error: 'Identifiant de numéro invalide.' }, { status: 400 });
    }
    const resultat = await mettreALaCorbeille(auth.serviceClient, 'newsletter_issues', id, auth.user.id);
    if (!resultat.ok) return NextResponse.json({ error: resultat.motif }, { status: resultat.statut });
    return NextResponse.json({ success: true, corbeille: true, idCorbeille: resultat.idCorbeille });
  } catch (err) {
    return serverError(err, 'admin-newsletter-delete');
  }
}
