'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart3, Shield, Loader2, Download, Building2,
  FileText, Newspaper, LineChart, Zap, BookOpen,
  Mail, CreditCard, Users, Activity, MessageSquare,
  Eye,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { appelAdmin } from '@/app/admin/lib/appel-admin';
import { EtatListe } from '@/app/admin/lib/EtatListe';
import { ArticlesManager } from './ArticlesManager';
import { CommentsManager } from './CommentsManager';
import { MarketDataManager } from './MarketDataManager';
import { FlashBannerManager } from './FlashBannerManager';
import { EducationManager } from './EducationManager';
import { NigerPresentationManager } from './NigerPresentationManager';
import { LegalSectionsManager } from './LegalSectionsManager';
import { StatsManager } from './StatsManager';
import { MessagesManager } from './MessagesManager';
import { StrategicEnterprisesManager } from './StrategicEnterprisesManager';
import { SiteFeaturesManager } from './SiteFeaturesManager';
import { OverviewTab } from './OverviewTab';
import { UsersTab } from './UsersTab';
import { PaymentsTab } from './PaymentsTab';
import { AuditTab } from './AuditTab';

// ─── Types ───────────────────────────────────────────────────────────────────

interface UserStats {
  total: number;
  readers: number;
  premium: number;
  activeSubscriptions: number;
  blockedUsers: number;
  pendingPayments: number;
}

interface OverviewData {
  mrr: number;
  arr: number;
  thisMonthRevenue: number;
  lastMonthRevenue: number;
  /** Null quand la période de comparaison vaut zéro. */
  revenueGrowthPercent: number | null;
  totalRevenue: number;
  monthlyRevenue: { month: string; revenue: number }[];
  premiumActive: number;
  newPremiumThisMonth: number;
  expiredThisMonth: number;
  churnRate: number;
  ltv: number;
  totalUsers: number;
  newUsersThisMonth: number;
  newUsersGrowthPercent: number | null;
  conversionRate: number;
  totalArticles: number;
  articlesThisMonth: number;
  topArticle: { id: string; title: string; views: number } | null;
  viewsThisMonth: number;
  viewsLastMonth: number;
  viewsGrowthPercent: number | null;
  monthlyRevenue_chart: { month: string; revenue: number }[];
  monthlyUsers_chart: { month: string; users: number }[];
}

/** Echec du chargement d'un bloc d'indicateurs, distinct d'un cockpit vide. */
interface EchecChargement {
  message: string;
  horsLigne: boolean;
}

const EXPORTS: { type: string; libelle: string }[] = [
  { type: 'users', libelle: 'Utilisateurs' },
  { type: 'payments', libelle: 'Paiements' },
  { type: 'articles', libelle: 'Articles' },
  { type: 'messages', libelle: 'Messages' },
  { type: 'stats', libelle: 'Statistiques' },
];

type TabId = 'overview' | 'articles' | 'comments' | 'market' | 'flash' | 'education' | 'niger' | 'enterprises' | 'legal' | 'users' | 'payments' | 'stats' | 'audit' | 'messages' | 'site';

// ─── Component ───────────────────────────────────────────────────────────────

export function AdminDashboard() {
  const { isSignedIn, isLoading, userRole } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabId>('overview');

  const [stats, setStats] = useState<UserStats>({ total: 0, readers: 0, premium: 0, activeSubscriptions: 0, blockedUsers: 0, pendingPayments: 0 });
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [unreadMessages, setUnreadMessages] = useState(0);

  // Chargement, echec et vide tenus separes : un appel qui echoue ne doit plus
  // se confondre avec un cockpit reellement sans donnees.
  const [chargementCockpit, setChargementCockpit] = useState(true);
  const [echecStats, setEchecStats] = useState<EchecChargement | null>(null);
  const [echecOverview, setEchecOverview] = useState<EchecChargement | null>(null);
  const echecCockpit = echecStats ?? echecOverview;

  useEffect(() => {
    if (!isLoading && (!isSignedIn || userRole !== 'admin')) {
      router.push('/');
    }
  }, [isLoading, isSignedIn, userRole, router]);

  const fetchStats = useCallback(async () => {
    const resultat = await appelAdmin<UserStats | null>('/api/admin/stats');
    if (!resultat.ok) {
      // On garde les chiffres deja affiches : un echec n'efface rien.
      setEchecStats({ message: resultat.message, horsLigne: resultat.horsLigne });
      return;
    }
    setEchecStats(null);
    if (resultat.donnees) setStats(resultat.donnees);
  }, []);

  const fetchUnreadCount = useCallback(async () => {
    const resultat = await appelAdmin<{ unread?: number } | null>('/api/admin/messages?count_only=true');
    // Ce compteur n'alimente qu'une pastille. S'il echoue, on conserve la
    // derniere valeur connue au lieu d'afficher un zero invente : l'onglet
    // Messages signale lui-meme la panne quand on l'ouvre.
    if (resultat.ok) setUnreadMessages(resultat.donnees?.unread ?? 0);
  }, []);

  const fetchOverview = useCallback(async () => {
    const resultat = await appelAdmin<OverviewData | null>('/api/admin/overview');
    if (!resultat.ok) {
      setEchecOverview({ message: resultat.message, horsLigne: resultat.horsLigne });
      return;
    }
    setEchecOverview(null);
    setOverview(resultat.donnees ?? null);
  }, []);

  const chargerCockpit = useCallback(async () => {
    setChargementCockpit(true);
    await Promise.all([fetchStats(), fetchUnreadCount(), fetchOverview()]);
    setChargementCockpit(false);
  }, [fetchStats, fetchUnreadCount, fetchOverview]);

  useEffect(() => {
    if (userRole === 'admin') {
      chargerCockpit();
    }
  }, [userRole, chargerCockpit]);

  const handleExport = (type: string) => {
    window.open(`/api/admin/export?type=${type}`, '_blank');
  };

  // ─── Loading ─────────────────────────────────────────────────────────────

  if (isLoading || userRole !== 'admin') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-gray-500" />
      </div>
    );
  }

  // ─── Tabs config ────────────────────────────────────────────────────────

  const tabs: { id: TabId; label: string; icon: typeof BarChart3; badge?: number }[] = [
    { id: 'overview', label: 'Vue d’ensemble', icon: BarChart3 },
    { id: 'articles', label: 'Articles', icon: Newspaper },
    { id: 'comments', label: 'Commentaires', icon: MessageSquare },
    { id: 'market', label: 'Marchés', icon: LineChart },
    { id: 'flash', label: 'Flash Info', icon: Zap },
    { id: 'site', label: 'Visibilité site', icon: Eye },
    { id: 'education', label: 'Éducation', icon: BookOpen },
    { id: 'niger', label: 'Niger', icon: Activity },
    { id: 'enterprises', label: 'Entreprises', icon: Building2 },
    { id: 'legal', label: 'Pages', icon: FileText },
    { id: 'users', label: 'Utilisateurs', icon: Users },
    { id: 'messages', label: 'Messages', icon: Mail, badge: unreadMessages },
    { id: 'payments', label: 'Paiements', icon: CreditCard, badge: stats.pendingPayments },
    { id: 'stats', label: 'Statistiques', icon: BarChart3 },
    { id: 'audit', label: 'Journal', icon: FileText },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* En-tête. Les boutons d'export passent à la ligne : sur un iPhone,
          la rangée de cinq sortait de l'écran. */}
      <section className="bg-[#111] text-white py-6 sm:py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-3">
              <Shield className="w-6 h-6 text-red-400 shrink-0" />
              <h1 className="text-2xl font-bold">Ancien tableau de bord</h1>
            </div>
            <div>
              <p className="text-white/50 text-[12px] mb-2">Exports Excel</p>
              <div className="flex flex-wrap gap-2">
                {EXPORTS.map(({ type, libelle }) => (
                  <button
                    key={type}
                    onClick={() => handleExport(type)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] bg-white/10 hover:bg-white/20 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {libelle}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Tab navigation. Les onglets passent à la ligne : sur une ligne qui défile, les
            derniers étaient coupés par le bord de l'écran, même sur un écran de 1920 px (24/12/2026). */}
        <div className="flex flex-wrap gap-2 mb-6" role="tablist" aria-label="Sections d’administration">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-[13px] transition-all whitespace-nowrap ${
                activeTab === tab.id ? 'bg-[#111] text-white' : 'bg-white border border-black/6 text-gray-600 hover:bg-gray-50'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
              {tab.badge ? (
                <span className="ml-1 px-1.5 py-0.5 bg-red-500 text-white text-[10px] rounded-full font-bold">
                  {tab.badge}
                </span>
              ) : null}
            </button>
          ))}
        </div>

        {/* Tab content */}
        {activeTab === 'overview' && (
          <>
            {/* Chargement, echec de chargement, ou cockpit vraiment sans donnees */}
            <EtatListe
              chargement={chargementCockpit}
              erreur={echecCockpit ? echecCockpit.message : null}
              horsLigne={echecCockpit?.horsLigne}
              vide={overview === null}
              texteVide="Aucun indicateur à afficher pour le moment."
              onReessayer={chargerCockpit}
            />
            {!chargementCockpit && echecCockpit === null && overview !== null && (
              <OverviewTab overview={overview} stats={stats} />
            )}
          </>
        )}
        {activeTab === 'articles' && <ArticlesManager />}
        {activeTab === 'comments' && <CommentsManager />}
        {activeTab === 'market' && <MarketDataManager />}
        {activeTab === 'flash' && <FlashBannerManager />}
        {activeTab === 'site' && <SiteFeaturesManager />}
        {activeTab === 'education' && <EducationManager />}
        {activeTab === 'niger' && <NigerPresentationManager />}
        {activeTab === 'enterprises' && <StrategicEnterprisesManager />}
        {activeTab === 'legal' && <LegalSectionsManager />}
        {activeTab === 'users' && <UsersTab onStatsRefresh={fetchStats} />}
        {activeTab === 'messages' && <MessagesManager />}
        {activeTab === 'payments' && <PaymentsTab onStatsRefresh={fetchStats} />}
        {activeTab === 'stats' && <StatsManager />}
        {activeTab === 'audit' && <AuditTab />}
      </div>
    </div>
  );
}
