import { NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { requireAdmin } from '@/lib/admin-auth';
import { lireToutesLesLignes } from '@/lib/pagination';
import {
  cleJourNiamey,
  derniersJoursNiamey,
  encaisseDuMois,
  lirePaiementsVerifies,
  periodesNiamey,
} from '../overview/indicateurs';

/**
 * Les Statistiques de l'admin (Audience, Statistiques).
 *
 * « Aujourd'hui », « 7 jours » et « 30 jours » sont des jours entiers du
 * calendrier de Niamey, aujourd'hui compris : la barre du 23 décembre compte
 * les vues du 23 décembre à Niamey, pas une tranche de 24 heures à l'heure
 * UTC du serveur. Les vues des 30 jours sont lues par pages (l'API de
 * Supabase s'arrête à 1 000 lignes sans le dire), et une lecture qui échoue
 * fait échouer la réponse au lieu d'afficher des zéros.
 */

const CHIFFRES_ILLISIBLES = "Les statistiques n'ont pas pu être lues. Réessayez dans un instant.";

export async function GET() {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const { serviceClient } = auth;
  const maintenant = new Date();
  const { debutJour, debutMois } = periodesNiamey(maintenant);
  const trenteJours = derniersJoursNiamey(maintenant, 30);
  const debutSeptJours = trenteJours[23]!.debut;
  const debutTrenteJours = trenteJours[0]!.debut;
  const iso = (d: Date) => d.toISOString();
  const compter = (table: string) => serviceClient.from(table).select('*', { count: 'exact', head: true });

  const echec = (erreur: unknown) => {
    Sentry.captureException(erreur, { tags: { context: 'admin-views' } });
    return NextResponse.json({ error: CHIFFRES_ILLISIBLES }, { status: 500 });
  };

  const comptes = await Promise.all([
    /* 0 */ compter('page_views'),
    /* 1 */ compter('page_views').gte('viewed_at', iso(debutJour)),
    /* 2 */ compter('page_views').gte('viewed_at', iso(debutSeptJours)),
    // Borné à maintenant, comme la lecture des lignes qui suit : le nombre
    // annoncé et les lignes lues portent sur la même tranche.
    /* 3 */ compter('page_views').gte('viewed_at', iso(debutTrenteJours)).lt('viewed_at', iso(maintenant)),
    /* 4 */ compter('user_profiles').gte('created_at', iso(debutMois)),
    /* 5 */ compter('user_profiles'),
    /* 6 */ compter('user_profiles').eq('subscription_status', 'active'),
  ]);
  const erreurComptage = comptes.find((r) => r.error)?.error;
  if (erreurComptage) return echec(erreurComptage);
  const nombre = (i: number) => comptes[i]?.count ?? 0;

  const [vuesRes, paiementsRes] = await Promise.all([
    lireToutesLesLignes<{ article_id: string | null; page_path: string; viewed_at: string }>(
      (debut, fin) =>
        serviceClient
          .from('page_views')
          .select('article_id, page_path, viewed_at')
          .gte('viewed_at', iso(debutTrenteJours))
          .lt('viewed_at', iso(maintenant))
          .order('viewed_at', { ascending: true })
          .order('id', { ascending: true })
          .range(debut, fin),
      { total: nombre(3) },
    ),
    lirePaiementsVerifies(serviceClient),
  ]);
  const erreurLecture = vuesRes.error ?? paiementsRes.error;
  if (erreurLecture) return echec(erreurLecture);

  // Une seule lecture des vues sert aux trois classements.
  const vuesParArticle: Record<string, { count: number; path: string }> = {};
  const vuesParPage: Record<string, number> = {};
  const vuesParJour: Record<string, number> = {};
  for (const vue of vuesRes.data) {
    if (vue.article_id) {
      const article = (vuesParArticle[vue.article_id] ??= { count: 0, path: vue.page_path });
      article.count += 1;
    }
    vuesParPage[vue.page_path] = (vuesParPage[vue.page_path] ?? 0) + 1;
    const jour = cleJourNiamey(new Date(vue.viewed_at));
    vuesParJour[jour] = (vuesParJour[jour] ?? 0) + 1;
  }

  const topArticleIds = Object.entries(vuesParArticle)
    .sort(([, a], [, b]) => b.count - a.count)
    .slice(0, 10)
    .map(([id]) => id);

  let articleTitles: Record<string, string> = {};
  if (topArticleIds.length > 0) {
    const { data: articles } = await serviceClient
      .from('articles')
      .select('id, title')
      .in('id', topArticleIds);
    if (articles) {
      articleTitles = Object.fromEntries(articles.map((a: { id: string; title: string }) => [a.id, a.title]));
    }
  }

  const topArticles = topArticleIds.map((id) => ({
    id,
    title: articleTitles[id] || vuesParArticle[id]?.path || 'Sans titre',
    views: vuesParArticle[id]?.count ?? 0,
  }));

  const topPages = Object.entries(vuesParPage)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10)
    .map(([path, views]) => ({ path, views }));

  const dailyViews = trenteJours.map((jour) => ({ date: jour.cle, views: vuesParJour[jour.cle] ?? 0 }));

  // « Encaissé ce mois » : la même définition qu'au Cockpit et dans Argent,
  // ce que NFI reçoit des paiements validés ce mois, frais d'iPay déduits.
  const revenueThisMonth = encaisseDuMois(paiementsRes.data, maintenant);

  const totalUsers = nombre(5);
  const premiumActive = nombre(6);
  const conversionRate = totalUsers > 0 ? parseFloat(((premiumActive / totalUsers) * 100).toFixed(1)) : 0;

  return NextResponse.json({
    views: {
      total: nombre(0),
      today: nombre(1),
      week: nombre(2),
      month: nombre(3),
    },
    topArticles,
    topPages,
    dailyViews,
    users: {
      total: totalUsers,
      newThisMonth: nombre(4),
      premiumActive,
      conversionRate,
    },
    revenueThisMonth,
  });
}
