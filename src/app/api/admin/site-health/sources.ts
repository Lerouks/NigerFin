import type { createServiceClient } from '@/lib/supabase';

/**
 * Carte « Sources de données » de la santé du site : la part des appels aux
 * fournisseurs de données externes (cours, devises, matières premières) qui
 * ont réussi sur 24 heures. api_health_log est rempli par logHealth
 * (src/lib/services/base-service.ts), à chaque appel d'un fournisseur.
 *
 * Avant le 23/12/2026, la carte s'appelait « Cron jobs » et lisait d'abord
 * audit_log avec entity_type 'cron', qu'aucun code n'écrit : elle affichait
 * « Cron sains » en mesurant en réalité ces appels aux sources, et une tâche
 * programmée arrêtée restait invisible. Les tâches programmées ne sont pas
 * encore journalisées : cette carte n'en dit donc rien.
 */

export type EtatSante = 'ok' | 'warn' | 'error';

export interface SourcesCheck {
  status: EtatSante;
  message: string;
  lastEventAt: string | null;
  successCount: number;
  failureCount: number;
}

const VINGT_QUATRE_HEURES_MS = 24 * 60 * 60 * 1000;

/**
 * Le bilan des appels : l'état et la phrase de la carte. Le pourcentage est
 * arrondi vers le bas, pour que « 100 % » ne s'affiche que sans aucun échec.
 */
export function bilanSources(total: number, echecs: number): Pick<SourcesCheck, 'status' | 'message' | 'successCount' | 'failureCount'> {
  const failureCount = Math.max(0, Math.min(echecs, total));
  const successCount = Math.max(0, total - failureCount);
  if (total <= 0) {
    return {
      status: 'warn',
      message: 'Aucun appel aux sources de données sur 24\u00a0h.',
      successCount: 0,
      failureCount: 0,
    };
  }
  const taux = successCount / total;
  const pourcentage = Math.floor(taux * 100);
  return {
    status: taux >= 0.95 ? 'ok' : taux >= 0.7 ? 'warn' : 'error',
    message: `${pourcentage}\u00a0% des appels réussis sur 24\u00a0h.`,
    successCount,
    failureCount,
  };
}

function indisponible(message: string, status: EtatSante = 'warn'): SourcesCheck {
  return { status, message, lastEventAt: null, successCount: 0, failureCount: 0 };
}

/**
 * Compte tous les appels des 24 dernières heures, pas seulement les cent
 * derniers : le pourcentage annoncé porte bien sur 24 heures.
 */
export async function checkSources(
  serviceClient: ReturnType<typeof createServiceClient>,
  maintenant = Date.now(),
): Promise<SourcesCheck> {
  if (!serviceClient) return indisponible('Base de données injoignable.', 'error');

  try {
    const depuis = new Date(maintenant - VINGT_QUATRE_HEURES_MS).toISOString();
    const [tous, echecs, dernier] = await Promise.all([
      serviceClient.from('api_health_log').select('*', { count: 'exact', head: true }).gte('checked_at', depuis),
      serviceClient
        .from('api_health_log')
        .select('*', { count: 'exact', head: true })
        .gte('checked_at', depuis)
        .eq('status', 'error'),
      serviceClient
        .from('api_health_log')
        .select('checked_at')
        .order('checked_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    if (tous.error || echecs.error || dernier.error) {
      return indisponible('Vérification des sources indisponible.');
    }

    const brut = (dernier.data as { checked_at?: unknown } | null)?.checked_at;
    return {
      ...bilanSources(tous.count ?? 0, echecs.count ?? 0),
      lastEventAt: typeof brut === 'string' ? brut : null,
    };
  } catch {
    return indisponible('Vérification des sources indisponible.');
  }
}
