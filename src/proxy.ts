import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import {
  PAGE_ATTENTE,
  PRE_LANCEMENT_PAR_DEFAUT,
  decidePorte,
  estInfrastructure,
  type DecisionPorte,
} from '@/lib/pre-lancement';
import { COOKIE_APERCU, envoiEnApercu, RIEN_NE_PART } from '@/lib/apercu';
import { cspAvecNonce, cspStatique, estPageANonce, estSectionANonce } from '@/lib/politique-securite';

/**
 * Réglage « pré-lancement » lu en base, gardé 30 secondes par instance. Une
 * base lente ne doit jamais bloquer le site : délai de 2 secondes, puis dernier
 * état connu, sinon porte fermée (voir PRE_LANCEMENT_PAR_DEFAUT).
 */
const DUREE_REGLAGE_MS = 30_000;
const NOUVEL_ESSAI_APRES_PANNE_MS = 5_000;
let reglage: { valeur: boolean; jusqua: number } | null = null;
let lectureEnCours: Promise<boolean> | null = null;

async function lirePreLancement(url: string, key: string): Promise<boolean> {
  if (reglage && Date.now() < reglage.jusqua) return reglage.valeur;
  if (!lectureEnCours) {
    lectureEnCours = (async () => {
      try {
        const supabase = createClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data, error } = await supabase
          .from('site_features')
          .select('prelaunch_enabled')
          .eq('id', 1)
          .abortSignal(AbortSignal.timeout(2_000))
          .maybeSingle();
        if (error || !data) throw error ?? new Error('site_features sans ligne');
        const valeur = data.prelaunch_enabled === true;
        reglage = { valeur, jusqua: Date.now() + DUREE_REGLAGE_MS };
        return valeur;
      } catch {
        const valeur = reglage?.valeur ?? PRE_LANCEMENT_PAR_DEFAUT;
        reglage = { valeur, jusqua: Date.now() + NOUVEL_ESSAI_APRES_PANNE_MS };
        return valeur;
      } finally {
        lectureEnCours = null;
      }
    })();
  }
  return lectureEnCours;
}

/** Rôle admin des comptes connectés, gardé 60 secondes (même règle que src/lib/viewer.ts). */
const DUREE_ROLE_MS = 60_000;
const roles = new Map<string, { admin: boolean; jusqua: number }>();

async function estAdmin(userId: string): Promise<boolean> {
  const connu = roles.get(userId);
  if (connu && Date.now() < connu.jusqua) return connu.admin;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return false;
  try {
    const supabase = createClient(url, service, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase
      .from('user_profiles')
      .select('role')
      .eq('id', userId)
      .abortSignal(AbortSignal.timeout(2_000))
      .maybeSingle();
    if (error) return false;
    const admin = data?.role === 'admin';
    if (roles.size > 500) roles.clear();
    roles.set(userId, { admin, jusqua: Date.now() + DUREE_ROLE_MS });
    return admin;
  } catch {
    return false;
  }
}

/**
 * Traduit la décision de la porte en réponse. `suite` est la réponse « laisser
 * passer » déjà préparée (en-têtes de requête, cookies de session rafraîchis) :
 * les cookies sont recopiés sur toute autre réponse pour ne pas perdre un
 * rafraîchissement de session.
 */
function appliquerPorte(
  decision: DecisionPorte,
  request: NextRequest,
  requestHeaders: Headers,
  suite: NextResponse,
): NextResponse {
  if (decision === 'passer') return suite;

  let reponse: NextResponse;
  if (decision === 'attente') {
    reponse = NextResponse.rewrite(new URL(PAGE_ATTENTE, request.url), {
      request: { headers: requestHeaders },
    });
  } else if (decision === 'connexion') {
    const cible = new URL('/connexion', request.url);
    cible.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search);
    reponse = NextResponse.redirect(cible, 307);
  } else if (decision === 'accueil') {
    reponse = NextResponse.redirect(new URL('/', request.url), 307);
  } else {
    reponse = request.nextUrl.pathname.startsWith('/api/')
      ? NextResponse.json({ error: 'Not found' }, { status: 404 })
      : new NextResponse('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  reponse.headers.set('Cache-Control', 'private, no-store');
  suite.cookies.getAll().forEach((cookie) => reponse.cookies.set(cookie));
  return reponse;
}

export async function proxy(request: NextRequest) {
  const host = request.headers.get('host') || '';
  if (host.startsWith('www.')) {
    const target = new URL(request.nextUrl);
    target.host = host.replace(/^www\./, '');
    return NextResponse.redirect(target, 308);
  }

  const { pathname } = request.nextUrl;
  if (pathname.length > 1 && pathname.endsWith('/')) {
    const target = new URL(request.nextUrl);
    target.pathname = pathname.replace(/\/+$/, '');
    return NextResponse.redirect(target, 308);
  }

  // L'administration regarde le site comme un lecteur (src/lib/apercu.ts) :
  // aucun mail, commentaire ni paiement ne part de là.
  if (envoiEnApercu(request.method, pathname, request.cookies.get(COOKIE_APERCU)?.value)) {
    return NextResponse.json({ error: RIEN_NE_PART }, { status: 400, headers: { 'Cache-Control': 'private, no-store' } });
  }

  // Politique de sécurité (src/lib/politique-securite.js). Un nonce neuf par
  // visite, seulement pour les pages sensibles, calculées à chaque visite :
  // Next.js le lit dans l'en-tête Content-Security-Policy de la requête et
  // l'ajoute à ses scripts. Les pages publiques, gardées en cache, reçoivent la
  // politique fixe de next.config.js.
  // Cet en-tête se pose donc ici, sur la requête, en plus de la réponse. Avant
  // le 31/12/2026, on comptait sur l'hébergeur pour recopier celui de la
  // réponse ; il a cessé de le faire, et la connexion, le compte et le paiement
  // n'avaient plus un seul script autorisé.
  const dev = process.env.NODE_ENV === 'development';
  const nonce = estPageANonce(pathname)
    ? Buffer.from(crypto.randomUUID()).toString('base64')
    : null;

  const requestHeaders = new Headers(request.headers);
  // Jamais celui qu'un visiteur enverrait lui-même.
  requestHeaders.delete('content-security-policy');
  requestHeaders.delete('content-security-policy-report-only');
  if (nonce) requestHeaders.set('content-security-policy', cspAvecNonce(nonce, dev));

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Court-circuit : sans cookie Supabase (visiteur anonyme, l'essentiel du
  // trafic), aucune vérification de session, donc aucun appel réseau ici.
  const hasSupabaseSession = request.cookies
    .getAll()
    .some((c) => c.name.startsWith('sb-'));

  let supabaseResponse = NextResponse.next({
    request: { headers: requestHeaders },
  });
  let userId: string | null = null;

  if (url && key && hasSupabaseSession) {
    const supabase = createServerClient(url, key,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value)
            );
            // La page et les API lisent la session renouvelée, pas l'ancienne :
            // sinon chacune la renouvelait une seconde fois (29/12/2026).
            requestHeaders.set('cookie', request.headers.get('cookie') ?? '');
            supabaseResponse = NextResponse.next({
              request: { headers: requestHeaders },
            });
            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options)
            );
          },
        },
      }
    );

    // Refresh the auth token (ignore errors, stale tokens are acceptable)
    try {
      const { data } = await supabase.auth.getUser();
      userId = data.user?.id ?? null;
    } catch {
      // Token refresh failure is non-critical, user will be prompted to re-auth
    }
  }

  // Porte du pré-lancement (src/lib/pre-lancement.ts). Elle est ici, et non
  // dans le layout racine, parce que le proxy voit toutes les requêtes : les
  // navigations internes, les préchargements, les API, le plan du site.
  let response = supabaseResponse;
  let decision: DecisionPorte = 'passer';
  if (!estInfrastructure(pathname)) {
    const preLancement = url && key ? await lirePreLancement(url, key) : PRE_LANCEMENT_PAR_DEFAUT;
    const admin = preLancement && userId ? await estAdmin(userId) : false;
    decision = decidePorte({
      chemin: pathname,
      preLancement,
      admin,
      session: userId !== null,
    });
    // La page d'attente est gardée en cache : elle ne porte pas de nonce.
    if (decision !== 'passer') requestHeaders.delete('content-security-policy');
    response = appliquerPorte(decision, request, requestHeaders, supabaseResponse);
  }

  // Politique à nonce pour une section sensible servie telle quelle. Politique
  // fixe pour la page d'attente, gardée en cache, quelle que soit l'adresse
  // demandée (/compte compris), et pour les redirections, réponses 404 et
  // adresses inconnues des sections sensibles : leur page introuvable est gardée
  // en cache elle aussi. Les autres adresses la reçoivent de next.config.js.
  if (nonce && decision === 'passer') {
    response.headers.set('Content-Security-Policy', cspAvecNonce(nonce, dev));
  } else if (decision === 'attente' || estSectionANonce(pathname)) {
    response.headers.set('Content-Security-Policy', cspStatique(dev));
  }
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
