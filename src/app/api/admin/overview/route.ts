import { NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { requireAdmin } from '@/lib/admin-auth';
import { moisDeFormule, montantRecu } from '@/config/pricing';
import { lireToutesLesLignes } from '@/lib/pagination';
import {
  derniersJoursNiamey,
  derniersMoisNiamey,
  encaisseEntre,
  encaisseParMois,
  evolution,
  lirePaiementsVerifies,
  periodesNiamey,
} from './indicateurs';

/**
 * Les chiffres du Cockpit, d'Argent, d'Audience et de Contenu.
 *
 * Jours et mois se comptent à l'heure de Niamey (voir ./indicateurs). Les
 * nombres sont comptés par la base ; les lignes qu'il faut additionner ou
 * classer (paiements, accès, vues d'articles) sont lues par pages, sinon
 * l'API de Supabase s'arrête à 1 000 lignes sans le dire. Une lecture qui
 * échoue fait échouer la réponse : un zéro à la place d'un chiffre illisible
 * ferait mentir le tableau de bord.
 */

const CHIFFRES_ILLISIBLES = "Les chiffres n'ont pas pu être lus. Réessayez dans un instant.";

export async function GET() {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const { serviceClient } = auth;
  const maintenant = new Date();
  const { debutJour, debutHier, debutMois, debutMoisPrecedent } = periodesNiamey(maintenant);
  const septJours = derniersJoursNiamey(maintenant, 7);
  const sixMois = derniersMoisNiamey(maintenant, 6);
  const iso = (d: Date) => d.toISOString();
  const compter = (table: string) => serviceClient.from(table).select('*', { count: 'exact', head: true });

  const echec = (erreur: unknown) => {
    Sentry.captureException(erreur, { tags: { context: 'admin-overview' } });
    return NextResponse.json({ error: CHIFFRES_ILLISIBLES }, { status: 500 });
  };

  // ─── Nombres comptés par la base ───────────────────────────────────────────

  const [comptes, vuesParJour, inscritsParMois] = await Promise.all([
    Promise.all([
      /* 0 */ compter('user_profiles'),
      /* 1 */ compter('user_profiles').eq('subscription_status', 'active'),
      /* 2 */ compter('user_profiles').gte('created_at', iso(debutMois)),
      /* 3 */ compter('user_profiles').gte('created_at', iso(debutMoisPrecedent)).lt('created_at', iso(debutMois)),
      // Accès en cours ouverts ce mois.
      /* 4 */ compter('user_profiles').eq('subscription_status', 'active').gte('subscription_start', iso(debutMois)),
      // Accès arrivés à leur fin ce mois.
      /* 5 */ compter('user_profiles')
        .eq('subscription_status', 'expired')
        .gte('subscription_end', iso(debutMois))
        .lte('subscription_end', iso(maintenant)),
      /* 6 */ compter('articles').eq('status', 'published'),
      /* 7 */ compter('articles').eq('status', 'published').gte('published_at', iso(debutMois)),
      /* 8 */ compter('page_views').gte('viewed_at', iso(debutMois)).lt('viewed_at', iso(maintenant)),
      /* 9 */ compter('page_views').gte('viewed_at', iso(debutMoisPrecedent)).lt('viewed_at', iso(debutMois)),
      // Accès en cours ouverts avant ce mois, pour le taux de désabonnement.
      /* 10 */ compter('user_profiles').eq('subscription_status', 'active').lt('subscription_start', iso(debutMois)),
      /* 11 */ compter('page_views').gte('viewed_at', iso(debutJour)),
      /* 12 */ compter('page_views').gte('viewed_at', iso(debutHier)).lt('viewed_at', iso(debutJour)),
      /* 13 */ compter('user_profiles').gte('created_at', iso(debutJour)),
      /* 14 */ compter('user_profiles').gte('created_at', iso(debutHier)).lt('created_at', iso(debutJour)),
      /* 15 */ compter('articles').eq('status', 'published').gte('published_at', iso(debutJour)),
      // Vues d'articles de ce mois : le nombre de lignes à lire pour l'article qui monte.
      /* 16 */ compter('page_views')
        .not('article_id', 'is', null)
        .gte('viewed_at', iso(debutMois))
        .lt('viewed_at', iso(maintenant)),
    ]),
    Promise.all(septJours.map((j) => compter('page_views').gte('viewed_at', iso(j.debut)).lt('viewed_at', iso(j.fin)))),
    Promise.all(sixMois.map((m) => compter('user_profiles').gte('created_at', iso(m.debut)).lt('created_at', iso(m.fin)))),
  ]);

  const erreurComptage = [...comptes, ...vuesParJour, ...inscritsParMois].find((r) => r.error)?.error;
  if (erreurComptage) return echec(erreurComptage);
  const nombre = (i: number) => comptes[i]?.count ?? 0;

  // ─── Lignes lues par pages ─────────────────────────────────────────────────

  const [paiementsRes, accesRes, vuesArticlesRes] = await Promise.all([
    lirePaiementsVerifies(serviceClient),
    lireToutesLesLignes<{ subscription_start: string; subscription_end: string | null }>((debut, fin) =>
      serviceClient
        .from('user_profiles')
        .select('subscription_start, subscription_end')
        .not('subscription_start', 'is', null)
        .order('id', { ascending: true })
        .range(debut, fin),
    ),
    lireToutesLesLignes<{ article_id: string }>(
      (debut, fin) =>
        serviceClient
          .from('page_views')
          .select('article_id')
          .not('article_id', 'is', null)
          .gte('viewed_at', iso(debutMois))
          .lt('viewed_at', iso(maintenant))
          .order('viewed_at', { ascending: true })
          .order('id', { ascending: true })
          .range(debut, fin),
      { total: nombre(16) },
    ),
  ]);
  const erreurLecture = paiementsRes.error ?? accesRes.error ?? vuesArticlesRes.error;
  if (erreurLecture) return echec(erreurLecture);

  // ─── Encaissements ─────────────────────────────────────────────────────────

  // Ce que NFI reçoit vraiment, frais d'iPay déduits, au mois de la validation.
  const payments = paiementsRes.data;
  const parMois = encaisseParMois(payments);
  const totalRevenue = Object.values(parMois).reduce((somme, montant) => somme + montant, 0);
  const thisMonthRevenue = parMois[sixMois[5]!.cle] ?? 0;
  const lastMonthRevenue = parMois[sixMois[4]!.cle] ?? 0;
  const revenueGrowthPercent = evolution(thisMonthRevenue, lastMonthRevenue);

  const premiumActive = nombre(1);

  // Revenu mensuel récurrent : les seuls paiements dont la période couvre
  // aujourd'hui, ramenés au mois (un an à 50 000 FCFA compte pour un
  // douzième). Un accès offert par l'admin ne rapporte rien et ne compte pas.
  let mrr = 0;
  const payeursActifs = new Set<string>();
  for (const p of payments) {
    const mois = moisDeFormule(p.billing_cycle);
    if (!mois || !p.subscription_expires_at) continue;
    const fin = new Date(p.subscription_expires_at);
    const debut = new Date(fin);
    debut.setUTCMonth(debut.getUTCMonth() - mois);
    if (debut <= maintenant && maintenant < fin) {
      mrr += montantRecu(p) / mois;
      if (p.user_id) payeursActifs.add(p.user_id);
    }
  }
  mrr = Math.round(mrr);
  const arr = mrr * 12;

  const monthlyRevenue = sixMois.map((m) => ({ month: m.libelle, revenue: parMois[m.cle] ?? 0 }));

  // ─── Membres NFI+ ──────────────────────────────────────────────────────────

  const totalUsers = nombre(0);
  const newUsersThisMonth = nombre(2);
  const newUsersLastMonth = nombre(3);
  const newPremiumThisMonth = nombre(4);
  const expiredThisMonth = nombre(5);
  const subscribersStartOfMonth = nombre(10) + newPremiumThisMonth;

  const churnRate = subscribersStartOfMonth > 0
    ? parseFloat(((expiredThisMonth / subscribersStartOfMonth) * 100).toFixed(1))
    : 0;

  // Valeur moyenne d'un membre : revenu mensuel par payeur x durée moyenne des accès.
  let ltv = 0;
  const completedSubs = accesRes.data.filter((s) => s.subscription_start && s.subscription_end);
  if (completedSubs.length > 0 && premiumActive > 0) {
    let totalMonths = 0;
    for (const sub of completedSubs) {
      const start = new Date(sub.subscription_start);
      const end = new Date(sub.subscription_end as string);
      totalMonths += Math.max(1, (end.getTime() - start.getTime()) / (30 * 24 * 60 * 60 * 1000));
    }
    const avgMonths = totalMonths / completedSubs.length;
    const avgMrrPerSub = payeursActifs.size > 0 ? mrr / payeursActifs.size : 0;
    ltv = Math.round(avgMrrPerSub * avgMonths);
  }

  const conversionRate = totalUsers > 0
    ? parseFloat(((premiumActive / totalUsers) * 100).toFixed(1))
    : 0;

  // ─── Contenu ───────────────────────────────────────────────────────────────

  const totalArticles = nombre(6);
  const articlesThisMonth = nombre(7);
  const viewsThisMonth = nombre(8);
  const viewsLastMonth = nombre(9);
  const viewsGrowthPercent = evolution(viewsThisMonth, viewsLastMonth);

  // L'article qui monte : le plus lu depuis le 1er du mois, toutes ses vues comptées.
  const vuesParArticle: Record<string, number> = {};
  for (const ligne of vuesArticlesRes.data) {
    vuesParArticle[ligne.article_id] = (vuesParArticle[ligne.article_id] ?? 0) + 1;
  }
  let topArticle: { id: string; title: string; views: number } | null = null;
  const premier = Object.entries(vuesParArticle).sort(([, a], [, b]) => b - a)[0];
  if (premier) {
    const { data: articleData } = await serviceClient
      .from('articles')
      .select('id, title')
      .eq('id', premier[0])
      .single();
    if (articleData) {
      topArticle = { id: articleData.id, title: articleData.title, views: premier[1] };
    }
  }

  const monthlyUsers = sixMois.map((m, i) => ({ month: m.libelle, users: inscritsParMois[i]?.count ?? 0 }));
  const newUsersGrowthPercent = evolution(newUsersThisMonth, newUsersLastMonth);

  // ─── Aujourd'hui et hier, à Niamey (Cockpit) ───────────────────────────────

  const viewsToday = nombre(11);
  const viewsYesterday = nombre(12);
  const viewsTodayGrowthPercent = evolution(viewsToday, viewsYesterday);

  const newUsersToday = nombre(13);
  const newUsersYesterday = nombre(14);
  const newUsersTodayGrowthPercent = evolution(newUsersToday, newUsersYesterday);

  const articlesPublishedToday = nombre(15);

  const revenueToday = encaisseEntre(payments, debutJour, septJours[6]!.fin);
  const revenueYesterday = encaisseEntre(payments, debutHier, debutJour);
  const revenueTodayGrowthPercent = evolution(revenueToday, revenueYesterday);

  // Les vues des sept derniers jours de Niamey, aujourd'hui compris.
  const viewsSparkline = vuesParJour.map((r) => r.count ?? 0);

  return NextResponse.json({
    // Encaissements
    mrr,
    arr,
    thisMonthRevenue,
    lastMonthRevenue,
    revenueGrowthPercent,
    totalRevenue,
    monthlyRevenue,

    // Membres NFI+
    premiumActive,
    newPremiumThisMonth,
    expiredThisMonth,
    churnRate,
    ltv,

    // Inscriptions
    totalUsers,
    newUsersThisMonth,
    newUsersGrowthPercent,
    conversionRate,

    // Contenu
    totalArticles,
    articlesThisMonth,
    topArticle,
    viewsThisMonth,
    viewsLastMonth,
    viewsGrowthPercent,

    // Aujourd'hui (Cockpit)
    viewsToday,
    viewsTodayGrowthPercent,
    newUsersToday,
    newUsersTodayGrowthPercent,
    articlesPublishedToday,
    revenueToday,
    revenueTodayGrowthPercent,
    viewsSparkline,

    // Graphiques
    monthlyRevenue_chart: monthlyRevenue,
    monthlyUsers_chart: monthlyUsers,
  });
}
