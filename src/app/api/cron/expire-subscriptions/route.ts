import { NextRequest, NextResponse } from 'next/server';
import { verifyBearerSecret } from '@/lib/secret-compare';
import { createServiceClient } from '@/lib/supabase';
import { AUTEUR_SYSTEME } from '@/lib/audit';
import { purgerLaCorbeille } from '@/lib/corbeille';
import type { SupabaseClient } from '@supabase/supabase-js';
import * as Sentry from '@sentry/nextjs';

/**
 * Cron endpoint: expires subscriptions that have passed their end date.
 * Updates user_profiles status to 'expired', role to 'reader', and logs to
 * audit. No email here: the end-of-access reminders (expiration-warning) do it.
 *
 * Call daily via Vercel Cron or external scheduler:
 * GET /api/cron/expire-subscriptions
 * Header: Authorization: Bearer <CRON_SECRET>
 *
 * Même tâche de nuit, une fois les abonnements traités : la corbeille des
 * contenus supprime pour de bon les entrées dont le dernier jour récupérable
 * (la date affichée, trente jours après la suppression, heure de Niamey) est
 * passé. La tâche tourne à 2 h UTC, soit 3 h à Niamey.
 * Elle tourne déjà chaque nuit, et la purge ne prend que quelques
 * millisecondes : pas besoin d'une tâche planifiée de plus. Une purge en
 * panne est signalée et ne fait jamais échouer l'expiration des abonnements.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  if (!verifyBearerSecret(authHeader, cronSecret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const service = createServiceClient();
  if (!service) {
    return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
  }

  const now = new Date().toISOString();

  // Find users with active subscription that have passed their end date
  const { data: expiredUsers, error: erreurLecture } = await service
    .from('user_profiles')
    .select('id, full_name, subscription_end, role')
    .eq('subscription_status', 'active')
    .not('subscription_end', 'is', null)
    .lt('subscription_end', now);

  if (erreurLecture) {
    Sentry.captureException(new Error('expiration: comptes illisibles'), {
      tags: { context: 'cron-expiration-lecture' },
      extra: { code: erreurLecture.code },
    });
  }

  if (!expiredUsers || expiredUsers.length === 0) {
    return repondreApresLaCorbeille(service, { expired: 0 });
  }

  // Les admins gardent leur rôle ; les autres repassent lecteurs. Chaque
  // écriture renvoie les comptes qu'elle a vraiment changés : le journal ne
  // compte qu'eux, et une écriture refusée est signalée au lieu d'être tue.
  const adminIds = expiredUsers.filter((u) => u.role === 'admin').map((u) => u.id);
  const nonAdminIds = expiredUsers.filter((u) => u.role !== 'admin').map((u) => u.id);

  const ecritures = await Promise.all([
    nonAdminIds.length
      ? service
          .from('user_profiles')
          .update({ subscription_status: 'expired', role: 'reader', subscription_updated_at: now, updated_at: now })
          .in('id', nonAdminIds)
          .eq('subscription_status', 'active')
          .lt('subscription_end', now)
          .select('id')
      : Promise.resolve({ data: [] as { id: string }[], error: null }),
    adminIds.length
      ? service
          .from('user_profiles')
          .update({ subscription_status: 'expired', subscription_updated_at: now, updated_at: now })
          .in('id', adminIds)
          .eq('subscription_status', 'active')
          .lt('subscription_end', now)
          .select('id')
      : Promise.resolve({ data: [] as { id: string }[], error: null }),
  ]);

  const expires = new Set<string>();
  for (const { data, error } of ecritures) {
    if (error) {
      Sentry.captureException(new Error('expiration: comptes non expirés'), {
        tags: { context: 'cron-expiration-profils' },
        extra: { code: error.code },
      });
      continue;
    }
    for (const ligne of data ?? []) expires.add(ligne.id);
  }

  if (expires.size) {
    const { error: erreurAbonnements } = await service
      .from('subscriptions')
      .update({ status: 'expired', updated_at: now })
      .in('user_id', [...expires])
      .eq('status', 'active');
    if (erreurAbonnements) {
      Sentry.captureException(new Error('expiration: abonnements non expirés'), {
        tags: { context: 'cron-expiration-abonnements' },
        extra: { code: erreurAbonnements.code },
      });
    }
  }

  // Aucun mail ici : le rappel du jour de la fin et celui de 3 jours après
  // (tâche du matin, /api/cron/expiration-warning) préviennent le lecteur.

  // Sec M-6 : l'action est faite par la tâche de nuit, pas par le lecteur qui
  // expire. Elle s'écrit sans auteur, marquée « système » (migration 00034).
  const auditRows = expiredUsers
    .filter((user) => expires.has(user.id))
    .map((user) => ({
      ...AUTEUR_SYSTEME,
      action: 'subscription_expired',
      entity_type: 'user',
      entity_id: user.id,
      details: {
        userName: user.full_name,
        expiredAt: user.subscription_end,
        action: 'expiration automatique',
      },
    }));

  if (auditRows.length) {
    const { error: erreurJournal } = await service.from('audit_log').insert(auditRows);
    if (erreurJournal) {
      Sentry.captureException(new Error('journal: expirations refusées par la base'), {
        tags: { context: 'cron-expiration-journal' },
        extra: { lignes: auditRows.length, code: erreurJournal.code },
      });
    }
  }

  return repondreApresLaCorbeille(service, { expired: expires.size, total: expiredUsers.length });
}

/** La réponse de la tâche, une fois la corbeille purgée (purgerLaCorbeille ne lève jamais). */
async function repondreApresLaCorbeille(service: SupabaseClient, corps: Record<string, unknown>) {
  const corbeille = await purgerLaCorbeille(service, 'tache-planifiee');
  return NextResponse.json({ ...corps, corbeille });
}
