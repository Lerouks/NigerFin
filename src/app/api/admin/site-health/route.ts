import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { checkSources, type SourcesCheck } from './sources';

export const dynamic = 'force-dynamic';

interface CheckResult {
  status: 'ok' | 'warn' | 'error';
  message: string;
}

interface SiteCheck {
  online: boolean;
  status: 'ok' | 'warn' | 'error';
  latencyMs: number | null;
  lastChecked: string;
  message: string;
}

interface SupabaseCheck {
  online: boolean;
  status: 'ok' | 'warn' | 'error';
  latencyMs: number | null;
  message: string;
}

interface IpayMoneyCheck extends CheckResult {
  avgDelayMs: number | null;
  verifiedCount: number;
  pendingOldCount: number;
}

interface SiteHealthResponse {
  site: SiteCheck;
  supabase: SupabaseCheck;
  /** Appels aux fournisseurs de données externes sur 24 h (voir ./sources.ts). */
  sources: SourcesCheck;
  /**
   * Ancien nom de « sources », gardé à l'identique pour les lecteurs qui le
   * lisent encore. Il n'a jamais mesuré les tâches programmées.
   */
  cron: SourcesCheck;
  ipaymoney: IpayMoneyCheck;
  checkedAt: string;
}

const PUBLIC_SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ||
  'https://www.nfireport.com';
const FETCH_TIMEOUT_MS = 5000;

/** « 1 250 ms », à la française : séparateur de milliers, unité soudée au nombre. */
function enMs(duree: number): string {
  return `${duree.toLocaleString('fr-FR')}\u00a0ms`;
}

/** « 1 paiement validé », « 3 paiements validés » : le pluriel commence à deux, le nombre reste soudé à son nom. */
function paiements(nombre: number, singulier: string, pluriel: string): string {
  return `${nombre.toLocaleString('fr-FR')}\u00a0${nombre >= 2 ? pluriel : singulier}`;
}

export async function GET() {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const { serviceClient } = auth;
  const checkedAt = new Date().toISOString();

  const [site, supabase, sources, ipaymoney] = await Promise.all([
    checkSite(),
    checkSupabase(serviceClient),
    checkSources(serviceClient),
    checkIpayMoney(serviceClient),
  ]);

  const response: SiteHealthResponse = {
    site,
    supabase,
    sources,
    cron: sources,
    ipaymoney,
    checkedAt,
  };

  return NextResponse.json(response);
}

async function checkSite(): Promise<SiteCheck> {
  const lastChecked = new Date().toISOString();
  const started = Date.now();

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    // Tente d'abord /api/health, fallback racine si pas dispo
    let res = await fetch(`${PUBLIC_SITE_URL}/api/health`, {
      method: 'GET',
      signal: controller.signal,
      cache: 'no-store',
    }).catch(() => null);

    if (!res || !res.ok) {
      res = await fetch(`${PUBLIC_SITE_URL}/`, {
        method: 'HEAD',
        signal: controller.signal,
        cache: 'no-store',
      }).catch(() => null);
    }

    clearTimeout(timeoutId);
    const latencyMs = Date.now() - started;

    if (!res) {
      return {
        online: false,
        status: 'error',
        latencyMs: null,
        lastChecked,
        message: 'Le site ne répond pas.',
      };
    }

    if (!res.ok) {
      return {
        online: false,
        status: 'error',
        latencyMs,
        lastChecked,
        message: `Le site répond par une erreur ${res.status}.`,
      };
    }

    // Latence acceptable < 2s, sinon warn
    const status: 'ok' | 'warn' = latencyMs > 2000 ? 'warn' : 'ok';
    return {
      online: true,
      status,
      latencyMs,
      lastChecked,
      message:
        status === 'warn'
          ? `Réponse lente, en ${enMs(latencyMs)}.`
          : `Réponse en ${enMs(latencyMs)}.`,
    };
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? `Aucune réponse en ${FETCH_TIMEOUT_MS / 1000}\u00a0secondes.`
        : 'La vérification du site a échoué.';
    return {
      online: false,
      status: 'error',
      latencyMs: null,
      lastChecked,
      message,
    };
  }
}

async function checkSupabase(
  serviceClient: ReturnType<typeof import('@/lib/supabase').createServiceClient>,
): Promise<SupabaseCheck> {
  if (!serviceClient) {
    return {
      online: false,
      status: 'error',
      latencyMs: null,
      message: 'Base de données injoignable.',
    };
  }

  const started = Date.now();
  try {
    const { error } = await serviceClient
      .from('user_profiles')
      .select('id', { count: 'exact', head: true })
      .limit(1);

    const latencyMs = Date.now() - started;

    if (error) {
      return {
        online: false,
        status: 'error',
        latencyMs,
        message: 'La base de données a refusé la lecture.',
      };
    }

    const status: 'ok' | 'warn' = latencyMs > 1000 ? 'warn' : 'ok';
    return {
      online: true,
      status,
      latencyMs,
      message:
        status === 'warn'
          ? `Réponse lente, en ${enMs(latencyMs)}.`
          : `Réponse en ${enMs(latencyMs)}.`,
    };
  } catch {
    return {
      online: false,
      status: 'error',
      latencyMs: null,
      message: 'Connexion à la base de données impossible.',
    };
  }
}

async function checkIpayMoney(
  serviceClient: ReturnType<typeof import('@/lib/supabase').createServiceClient>,
): Promise<IpayMoneyCheck> {
  if (!serviceClient) {
    return {
      status: 'error',
      message: 'Base de données injoignable.',
      avgDelayMs: null,
      verifiedCount: 0,
      pendingOldCount: 0,
    };
  }

  try {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    // Paiements verified récents pour calcul du délai webhook
    const { data: verified, error: erreurValides } = await serviceClient
      .from('payment_requests')
      .select('created_at, verified_at, payment_method')
      .eq('status', 'verified')
      .gte('verified_at', since)
      .not('verified_at', 'is', null)
      .order('verified_at', { ascending: false })
      .limit(50);

    // Paiements en attente depuis plus de 30 min (signe d un webhook coince)
    const pendingThreshold = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { count: pendingOldCount, error: erreurEnAttente } = await serviceClient
      .from('payment_requests')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending')
      .lt('created_at', pendingThreshold);

    // Une lecture refusée ne prouve pas l'absence de paiement : avant le
    // 23/12/2026, elle s'affichait « Aucun paiement à analyser », en vert.
    if (erreurValides || erreurEnAttente) {
      return {
        status: 'warn',
        message: 'Les paiements n’ont pas pu être lus. Réessayez dans un instant.',
        avgDelayMs: null,
        verifiedCount: 0,
        pendingOldCount: 0,
      };
    }

    const verifiedRows = verified ?? [];
    const verifiedCount = verifiedRows.length;
    const stalledCount = pendingOldCount ?? 0;

    if (verifiedCount === 0 && stalledCount === 0) {
      return {
        status: 'ok',
        message: 'Aucun paiement à analyser sur 7\u00a0jours.',
        avgDelayMs: null,
        verifiedCount: 0,
        pendingOldCount: 0,
      };
    }

    let totalDelayMs = 0;
    let delayCount = 0;
    for (const row of verifiedRows) {
      if (!row.verified_at || !row.created_at) continue;
      const delay =
        new Date(row.verified_at).getTime() - new Date(row.created_at).getTime();
      if (delay >= 0) {
        totalDelayMs += delay;
        delayCount += 1;
      }
    }

    const avgDelayMs = delayCount > 0 ? Math.round(totalDelayMs / delayCount) : null;

    let status: 'ok' | 'warn' | 'error' = 'ok';
    let message = `${paiements(verifiedCount, 'paiement validé', 'paiements validés')} sur 7\u00a0jours.`;

    if (stalledCount > 0) {
      status = stalledCount > 3 ? 'error' : 'warn';
      message = `${paiements(stalledCount, 'paiement bloqué', 'paiements bloqués')} en attente depuis plus de 30\u00a0min.`;
    } else if (avgDelayMs !== null && avgDelayMs > 5 * 60 * 1000) {
      status = 'warn';
      message = `Validation en ${Math.round(avgDelayMs / 60000)}\u00a0min en moyenne.`;
    } else if (avgDelayMs !== null) {
      message = `Validation en ${Math.round(avgDelayMs / 1000)}\u00a0s en moyenne.`;
    }

    return {
      status,
      message,
      avgDelayMs,
      verifiedCount,
      pendingOldCount: stalledCount,
    };
  } catch {
    return {
      status: 'warn',
      message: 'La vérification des paiements iPayMoney a échoué.',
      avgDelayMs: null,
      verifiedCount: 0,
      pendingOldCount: 0,
    };
  }
}
