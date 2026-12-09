import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { moisDeFormule, montantRecu } from '@/config/pricing';

export async function GET() {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const { serviceClient } = auth;
  const now = new Date();
  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const yesterdayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0);
  const yesterdayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);

  // ─── Parallel queries ──────────────────────────────────────────────────────

  const [
    totalUsersRes,
    premiumActiveRes,
    newUsersThisMonthRes,
    newUsersLastMonthRes,
    newPremiumThisMonthRes,
    expiredThisMonthRes,
    totalArticlesRes,
    articlesThisMonthRes,
    viewsThisMonthRes,
    viewsLastMonthRes,
    allPaymentsRes,
    allSubscriptionsRes,
    topArticleViewsRes,
    usersStartOfMonthRes,
    monthlyUsersRawRes,
  ] = await Promise.all([
    // Total users
    serviceClient.from('user_profiles').select('*', { count: 'exact', head: true }),
    // Premium active
    serviceClient.from('user_profiles').select('*', { count: 'exact', head: true }).eq('subscription_status', 'active'),
    // New users this month
    serviceClient.from('user_profiles').select('*', { count: 'exact', head: true }).gte('created_at', thisMonthStart.toISOString()),
    // New users last month
    serviceClient.from('user_profiles').select('*', { count: 'exact', head: true })
      .gte('created_at', lastMonthStart.toISOString())
      .lte('created_at', lastMonthEnd.toISOString()),
    // New premium subscribers this month (subscription started this month)
    serviceClient.from('user_profiles').select('*', { count: 'exact', head: true })
      .eq('subscription_status', 'active')
      .gte('subscription_start', thisMonthStart.toISOString()),
    // Expired subscriptions this month
    serviceClient.from('user_profiles').select('*', { count: 'exact', head: true })
      .eq('subscription_status', 'expired')
      .gte('subscription_end', thisMonthStart.toISOString())
      .lte('subscription_end', now.toISOString()),
    // Total articles published
    serviceClient.from('articles').select('*', { count: 'exact', head: true }).eq('status', 'published'),
    // Articles published this month
    serviceClient.from('articles').select('*', { count: 'exact', head: true })
      .eq('status', 'published')
      .gte('published_at', thisMonthStart.toISOString()),
    // Page views this month
    serviceClient.from('page_views').select('*', { count: 'exact', head: true })
      .gte('viewed_at', thisMonthStart.toISOString()),
    // Page views last month
    serviceClient.from('page_views').select('*', { count: 'exact', head: true })
      .gte('viewed_at', lastMonthStart.toISOString())
      .lte('viewed_at', lastMonthEnd.toISOString()),
    // All verified payments (for revenue calculations)
    serviceClient.from('payment_requests')
      .select('user_id, amount, tier, billing_cycle, payment_method, created_at, verified_at, subscription_expires_at, status')
      .eq('status', 'verified')
      .order('created_at', { ascending: true }),
    // All subscriptions for LTV calculation (active + expired)
    serviceClient.from('user_profiles')
      .select('subscription_start, subscription_end, subscription_status, billing_cycle')
      .not('subscription_start', 'is', null),
    // Top articles by views this month
    serviceClient.from('page_views')
      .select('article_id, page_path')
      .not('article_id', 'is', null)
      .gte('viewed_at', thisMonthStart.toISOString()),
    // Users at start of month (created before this month) for churn denominator
    serviceClient.from('user_profiles').select('*', { count: 'exact', head: true })
      .eq('subscription_status', 'active')
      .lt('subscription_start', thisMonthStart.toISOString()),
    // Monthly user registrations for the last 6 months (raw data)
    serviceClient.from('user_profiles')
      .select('created_at')
      .gte('created_at', new Date(now.getFullYear(), now.getMonth() - 5, 1).toISOString())
      .order('created_at', { ascending: true }),
  ]);

  // Today and yesterday stats (parallel)
  const [
    viewsTodayRes,
    viewsYesterdayRes,
    newUsersTodayRes,
    newUsersYesterdayRes,
    articlesPublishedTodayRes,
    paymentsTodayRes,
    paymentsYesterdayRes,
    last7DaysViewsRes,
  ] = await Promise.all([
    serviceClient.from('page_views').select('*', { count: 'exact', head: true })
      .gte('viewed_at', todayStart.toISOString()),
    serviceClient.from('page_views').select('*', { count: 'exact', head: true })
      .gte('viewed_at', yesterdayStart.toISOString())
      .lt('viewed_at', yesterdayEnd.toISOString()),
    serviceClient.from('user_profiles').select('*', { count: 'exact', head: true })
      .gte('created_at', todayStart.toISOString()),
    serviceClient.from('user_profiles').select('*', { count: 'exact', head: true })
      .gte('created_at', yesterdayStart.toISOString())
      .lt('created_at', yesterdayEnd.toISOString()),
    serviceClient.from('articles').select('*', { count: 'exact', head: true })
      .eq('status', 'published')
      .gte('published_at', todayStart.toISOString()),
    serviceClient.from('payment_requests').select('amount, payment_method')
      .eq('status', 'verified')
      .gte('verified_at', todayStart.toISOString()),
    serviceClient.from('payment_requests').select('amount, payment_method')
      .eq('status', 'verified')
      .gte('verified_at', yesterdayStart.toISOString())
      .lt('verified_at', yesterdayEnd.toISOString()),
    serviceClient.from('page_views').select('viewed_at')
      .gte('viewed_at', new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()),
  ]);

  // ─── Revenue calculations ─────────────────────────────────────────────────

  const payments = allPaymentsRes.data || [];
  let totalRevenue = 0;
  let thisMonthRevenue = 0;
  let lastMonthRevenue = 0;
  const monthlyRevenueMap: Record<string, number> = {};

  // Les revenus sont ce que NFI reçoit vraiment, frais d'iPay déduits.
  for (const p of payments) {
    const amount = montantRecu(p);
    totalRevenue += amount;
    const date = new Date(p.verified_at || p.created_at);
    if (date >= thisMonthStart) thisMonthRevenue += amount;
    if (date >= lastMonthStart && date <= lastMonthEnd) lastMonthRevenue += amount;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    monthlyRevenueMap[key] = (monthlyRevenueMap[key] || 0) + amount;
  }

  const revenueGrowthPercent = lastMonthRevenue > 0
    ? Math.round(((thisMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100)
    : thisMonthRevenue > 0 ? 100 : 0;

  // MRR: active subscribers x monthly equivalent price
  const premiumActive = premiumActiveRes.count || 0;
  const subscriptions = allSubscriptionsRes.data || [];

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
    if (debut <= now && now < fin) {
      mrr += montantRecu(p) / mois;
      if (p.user_id) payeursActifs.add(p.user_id);
    }
  }
  mrr = Math.round(mrr);

  const arr = mrr * 12;

  // Monthly revenue time series (last 6 months)
  const monthlyRevenue: { month: string; revenue: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
    monthlyRevenue.push({ month: label, revenue: monthlyRevenueMap[key] || 0 });
  }

  // ─── Subscriber metrics ───────────────────────────────────────────────────

  const totalUsers = totalUsersRes.count || 0;
  const newUsersThisMonth = newUsersThisMonthRes.count || 0;
  const newUsersLastMonth = newUsersLastMonthRes.count || 0;
  const newPremiumThisMonth = newPremiumThisMonthRes.count || 0;
  const expiredThisMonth = expiredThisMonthRes.count || 0;
  const subscribersStartOfMonth = (usersStartOfMonthRes.count || 0) + newPremiumThisMonth;

  // Churn rate
  const churnRate = subscribersStartOfMonth > 0
    ? parseFloat(((expiredThisMonth / subscribersStartOfMonth) * 100).toFixed(1))
    : 0;

  // LTV: average MRR per subscriber x average subscription duration
  let ltv = 0;
  const completedSubs = subscriptions.filter(s => s.subscription_start && s.subscription_end);
  if (completedSubs.length > 0 && premiumActive > 0) {
    let totalMonths = 0;
    for (const sub of completedSubs) {
      const start = new Date(sub.subscription_start);
      const end = new Date(sub.subscription_end);
      const months = Math.max(1, (end.getTime() - start.getTime()) / (30 * 24 * 60 * 60 * 1000));
      totalMonths += months;
    }
    const avgMonths = totalMonths / completedSubs.length;
    const avgMrrPerSub = payeursActifs.size > 0 ? mrr / payeursActifs.size : 0;
    ltv = Math.round(avgMrrPerSub * avgMonths);
  }

  // Conversion rate
  const conversionRate = totalUsers > 0
    ? parseFloat(((premiumActive / totalUsers) * 100).toFixed(1))
    : 0;

  // ─── Content metrics ──────────────────────────────────────────────────────

  const totalArticles = totalArticlesRes.count || 0;
  const articlesThisMonth = articlesThisMonthRes.count || 0;
  const viewsThisMonth = viewsThisMonthRes.count || 0;
  const viewsLastMonth = viewsLastMonthRes.count || 0;
  const viewsGrowthPercent = viewsLastMonth > 0
    ? Math.round(((viewsThisMonth - viewsLastMonth) / viewsLastMonth) * 100)
    : viewsThisMonth > 0 ? 100 : 0;

  // Top article this month
  const articleViewMap: Record<string, number> = {};
  if (topArticleViewsRes.data) {
    for (const row of topArticleViewsRes.data) {
      articleViewMap[row.article_id] = (articleViewMap[row.article_id] || 0) + 1;
    }
  }
  let topArticle: { id: string; title: string; views: number } | null = null;
  const topArticleId = Object.entries(articleViewMap).sort(([, a], [, b]) => b - a)[0];
  if (topArticleId) {
    const { data: articleData } = await serviceClient
      .from('articles')
      .select('id, title')
      .eq('id', topArticleId[0])
      .single();
    if (articleData) {
      topArticle = { id: articleData.id, title: articleData.title, views: topArticleId[1] };
    }
  }

  // ─── Monthly users time series (last 6 months) ────────────────────────────

  const monthlyUsersMap: Record<string, number> = {};
  if (monthlyUsersRawRes.data) {
    for (const row of monthlyUsersRawRes.data) {
      const d = new Date(row.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyUsersMap[key] = (monthlyUsersMap[key] || 0) + 1;
    }
  }

  const monthlyUsers: { month: string; users: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
    monthlyUsers.push({ month: label, users: monthlyUsersMap[key] || 0 });
  }

  // New users growth
  const newUsersGrowthPercent = newUsersLastMonth > 0
    ? Math.round(((newUsersThisMonth - newUsersLastMonth) / newUsersLastMonth) * 100)
    : newUsersThisMonth > 0 ? 100 : 0;

  // ─── Today vs Yesterday metrics (for Cockpit hero cards) ─────────────────

  const viewsToday = viewsTodayRes.count || 0;
  const viewsYesterday = viewsYesterdayRes.count || 0;
  const viewsTodayGrowthPercent = viewsYesterday > 0
    ? Math.round(((viewsToday - viewsYesterday) / viewsYesterday) * 100)
    : viewsToday > 0 ? 100 : 0;

  const newUsersToday = newUsersTodayRes.count || 0;
  const newUsersYesterday = newUsersYesterdayRes.count || 0;
  const newUsersTodayGrowthPercent = newUsersYesterday > 0
    ? Math.round(((newUsersToday - newUsersYesterday) / newUsersYesterday) * 100)
    : newUsersToday > 0 ? 100 : 0;

  const articlesPublishedToday = articlesPublishedTodayRes.count || 0;

  const revenueToday = (paymentsTodayRes.data || []).reduce((sum, p) => sum + montantRecu(p), 0);
  const revenueYesterday = (paymentsYesterdayRes.data || []).reduce((sum, p) => sum + montantRecu(p), 0);
  const revenueTodayGrowthPercent = revenueYesterday > 0
    ? Math.round(((revenueToday - revenueYesterday) / revenueYesterday) * 100)
    : revenueToday > 0 ? 100 : 0;

  // 7-day sparkline data (views per day)
  const viewsSparkline: number[] = [];
  if (last7DaysViewsRes.data) {
    const buckets: Record<string, number> = {};
    for (const row of last7DaysViewsRes.data) {
      const d = new Date(row.viewed_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      buckets[key] = (buckets[key] || 0) + 1;
    }
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      viewsSparkline.push(buckets[key] || 0);
    }
  }

  return NextResponse.json({
    // Revenue
    mrr,
    arr,
    thisMonthRevenue,
    lastMonthRevenue,
    revenueGrowthPercent,
    totalRevenue,
    monthlyRevenue,

    // Subscribers
    premiumActive,
    newPremiumThisMonth,
    expiredThisMonth,
    churnRate,
    ltv,

    // Acquisition
    totalUsers,
    newUsersThisMonth,
    newUsersGrowthPercent,
    conversionRate,

    // Content
    totalArticles,
    articlesThisMonth,
    topArticle,
    viewsThisMonth,
    viewsLastMonth,
    viewsGrowthPercent,

    // Today (Cockpit hero cards)
    viewsToday,
    viewsTodayGrowthPercent,
    newUsersToday,
    newUsersTodayGrowthPercent,
    articlesPublishedToday,
    revenueToday,
    revenueTodayGrowthPercent,
    viewsSparkline,

    // Charts
    monthlyRevenue_chart: monthlyRevenue,
    monthlyUsers_chart: monthlyUsers,
  });
}
