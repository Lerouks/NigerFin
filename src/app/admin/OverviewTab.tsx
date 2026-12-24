import {
  Users, BarChart3, TrendingUp, DollarSign, Activity,
  Ban, UserPlus, UserMinus, Repeat, Target, FileBarChart, Crown, Eye, Newspaper, FileText, Clock,
} from 'lucide-react';
import { formatPrice } from '@/config/pricing';
import { VariationBadge } from '@/components/data/VariationBadge';
import { nombreFr } from '@/lib/typographie-fr';
import { compte } from '@/app/admin/audience/utilisateurs/acces';

// Qual H-6 : composant purement presentationnel (zero hook, zero handler).
// Pas besoin de 'use client'. Il continue de marcher en Server Component
// meme s'il est instancie depuis un Client Component (AdminDashboard).

// L'ancien tableau de bord, encore ouvert depuis la palette de commandes :
// ses indicateurs étaient en anglais (MRR, Churn Rate, LTV…). Les libellés
// sont ceux des nouvelles rubriques, et « Encaissé ce mois » y a la même
// définition qu'au Cockpit.

interface OverviewData {
  mrr: number;
  arr: number;
  thisMonthRevenue: number;
  lastMonthRevenue: number;
  /** Null quand la période de comparaison vaut zéro. */
  revenueGrowthPercent: number | null;
  totalRevenue: number;
  monthlyRevenue_chart: { month: string; revenue: number }[];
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
  monthlyUsers_chart: { month: string; users: number }[];
}

interface UserStats {
  total: number;
  readers: number;
  premium: number;
  activeSubscriptions: number;
  blockedUsers: number;
  pendingPayments: number;
}

interface OverviewTabProps {
  overview: OverviewData | null;
  stats: UserStats;
}

/** « 6,9 % » */
const pourcent = (valeur: number) => `${valeur.toLocaleString('fr-FR')}\u00a0%`;

function KpiCard({ label, value, sub, variation, icon: Icon, color, bg }: {
  label: string;
  value: string;
  sub?: string;
  /** Null ou absente : aucune évolution affichée. */
  variation?: number | null;
  icon: typeof Users;
  color: string;
  bg: string;
}) {
  const avecEvolution = typeof variation === 'number';
  return (
    <div className="bg-white rounded-xl border border-black/6 p-4 sm:p-5 min-w-0">
      <div className="flex items-start justify-between gap-2 mb-2">
        <p className="text-[12px] sm:text-[13px] text-gray-500 leading-snug">{label}</p>
        <div className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center shrink-0`}>
          <Icon className={`w-4 h-4 ${color}`} />
        </div>
      </div>
      <p className={`text-xl sm:text-2xl font-bold tabular-nums ${color}`}>{value}</p>
      {avecEvolution && (
        <div className="flex flex-wrap items-center gap-1 mt-1">
          <VariationBadge value={variation} pill decimals={0} />
          <span className="text-[11px] text-gray-500 ml-0.5">sur le mois dernier</span>
        </div>
      )}
      {sub && !avecEvolution && (
        <p className="text-[11px] text-gray-500 mt-1">{sub}</p>
      )}
    </div>
  );
}

function TitreDeSection({ icon: Icon, children }: { icon: typeof Users; children: React.ReactNode }) {
  return (
    <h3 className="text-sm font-semibold text-gray-600 mb-3 flex items-center gap-2">
      <Icon className="w-4 h-4" /> {children}
    </h3>
  );
}

export function OverviewTab({ overview, stats }: OverviewTabProps) {
  return (
    <div className="space-y-6">

      {/* Revenu récurrent, membres NFI+, désabonnement */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-black/6 p-6">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[13px] text-gray-500">Revenu mensuel récurrent</p>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
              <DollarSign className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
          <p className="text-3xl sm:text-4xl font-bold text-emerald-600">{overview ? formatPrice(overview.mrr) : '-'}</p>
          <p className="text-[11px] text-gray-500 mt-1">Les accès payés en cours, ramenés au mois.</p>
        </div>
        <div className="bg-white rounded-xl border border-black/6 p-6">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[13px] text-gray-500">Membres NFI+</p>
            <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
              <Crown className="w-4 h-4 text-blue-600" />
            </div>
          </div>
          <p className="text-3xl sm:text-4xl font-bold text-blue-600">{overview ? nombreFr(overview.premiumActive) : '-'}</p>
          {overview && overview.newPremiumThisMonth > 0 && (
            <div className="flex items-center gap-1 mt-1">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-[11px] text-emerald-600 font-medium">+{nombreFr(overview.newPremiumThisMonth)} ce mois</span>
            </div>
          )}
        </div>
        <div className="bg-white rounded-xl border border-black/6 p-6">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[13px] text-gray-500">Taux de désabonnement</p>
            <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center">
              <UserMinus className="w-4 h-4 text-red-600" />
            </div>
          </div>
          <p className={`text-3xl sm:text-4xl font-bold ${overview && overview.churnRate > 5 ? 'text-red-600' : overview && overview.churnRate > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
            {overview ? pourcent(overview.churnRate) : '-'}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">
            {overview ? `${compte(overview.expiredThisMonth, 'accès expiré', 'accès expirés')} ce mois` : ''}
          </p>
        </div>
      </div>

      {/* Encaissements */}
      <div>
        <TitreDeSection icon={DollarSign}>Encaissements</TitreDeSection>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard label="Revenu annuel récurrent" value={overview ? formatPrice(overview.arr) : '-'} sub="Le revenu mensuel récurrent sur douze mois." icon={BarChart3} color="text-emerald-600" bg="bg-emerald-50" />
          <KpiCard label="Encaissé ce mois" value={overview ? formatPrice(overview.thisMonthRevenue) : '-'} sub="Frais d’iPay déduits." variation={overview?.revenueGrowthPercent} icon={TrendingUp} color="text-blue-600" bg="bg-blue-50" />
          <KpiCard label="Encaissé depuis le début" value={overview ? formatPrice(overview.totalRevenue) : '-'} sub="Tous les paiements validés." icon={DollarSign} color="text-gray-700" bg="bg-gray-100" />
          <KpiCard label="Valeur moyenne d’un membre" value={overview ? (overview.ltv > 0 ? formatPrice(overview.ltv) : 'Pas assez de données') : '-'} sub="Sur la durée moyenne des accès." icon={Target} color="text-purple-600" bg="bg-purple-50" />
        </div>
      </div>

      {/* Membres NFI+ */}
      <div>
        <TitreDeSection icon={Users}>Membres NFI+</TitreDeSection>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard label="Nouveaux membres" value={overview ? nombreFr(overview.newPremiumThisMonth) : '-'} sub="Ce mois" icon={UserPlus} color="text-emerald-600" bg="bg-emerald-50" />
          <KpiCard label="Accès expirés" value={overview ? nombreFr(overview.expiredThisMonth) : '-'} sub="Ce mois" icon={UserMinus} color="text-red-600" bg="bg-red-50" />
          <KpiCard label="Taux de conversion" value={overview ? pourcent(overview.conversionRate) : '-'} sub="Inscrits devenus membres NFI+" icon={Repeat} color="text-amber-600" bg="bg-amber-50" />
          <KpiCard label="Paiements en attente" value={nombreFr(stats.pendingPayments)} icon={Clock} color="text-amber-600" bg="bg-amber-50" />
        </div>
      </div>

      {/* Inscriptions */}
      <div>
        <TitreDeSection icon={UserPlus}>Inscriptions</TitreDeSection>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <KpiCard label="Total inscrits" value={overview ? nombreFr(overview.totalUsers) : '-'} sub="Lecteurs et membres NFI+" icon={Users} color="text-blue-600" bg="bg-blue-50" />
          <KpiCard label="Nouveaux inscrits" value={overview ? nombreFr(overview.newUsersThisMonth) : '-'} sub="Ce mois" variation={overview?.newUsersGrowthPercent} icon={UserPlus} color="text-emerald-600" bg="bg-emerald-50" />
          <KpiCard label="Commentaires interdits" value={nombreFr(stats.blockedUsers)} sub="Comptes qui ne peuvent plus commenter" icon={Ban} color="text-red-600" bg="bg-red-50" />
        </div>
      </div>

      {/* Graphiques sur six mois */}
      {overview && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-black/6 p-5 sm:p-6">
            <h3 className="font-semibold mb-4 flex items-center gap-2 text-sm">
              <Activity className="w-4 h-4 text-gray-500 shrink-0" />
              Encaissé par mois, en FCFA
            </h3>
            <div className="flex items-end gap-2 sm:gap-3 h-40">
              {overview.monthlyRevenue_chart.map((m) => {
                const max = Math.max(...overview.monthlyRevenue_chart.map((x) => x.revenue), 1);
                const height = (m.revenue / max) * 100;
                return (
                  <div key={m.month} className="flex-1 min-w-0 flex flex-col items-center gap-1">
                    <span className="text-[9px] text-gray-500 font-medium tabular-nums">
                      {m.revenue > 0 ? nombreFr(m.revenue) : ''}
                    </span>
                    <div
                      className="w-full bg-emerald-500 rounded-t transition-all min-h-[2px]"
                      style={{ height: `${Math.max(height, 2)}%` }}
                    />
                    <span className="text-[10px] text-gray-500 font-medium whitespace-nowrap">{m.month}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-black/6 p-5 sm:p-6">
            <h3 className="font-semibold mb-4 flex items-center gap-2 text-sm">
              <Users className="w-4 h-4 text-gray-500 shrink-0" />
              Nouveaux inscrits par mois
            </h3>
            <div className="flex items-end gap-2 sm:gap-3 h-40">
              {overview.monthlyUsers_chart.map((m) => {
                const max = Math.max(...overview.monthlyUsers_chart.map((x) => x.users), 1);
                const height = (m.users / max) * 100;
                return (
                  <div key={m.month} className="flex-1 min-w-0 flex flex-col items-center gap-1">
                    <span className="text-[9px] text-gray-500 font-medium tabular-nums">
                      {m.users > 0 ? nombreFr(m.users) : ''}
                    </span>
                    <div
                      className="w-full bg-blue-500 rounded-t transition-all min-h-[2px]"
                      style={{ height: `${Math.max(height, 2)}%` }}
                    />
                    <span className="text-[10px] text-gray-500 font-medium whitespace-nowrap">{m.month}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Contenu et lecture */}
      <div>
        <TitreDeSection icon={FileBarChart}>Contenu et lecture</TitreDeSection>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard label="Articles publiés" value={overview ? nombreFr(overview.totalArticles) : '-'} sub="Depuis le début" icon={Newspaper} color="text-gray-700" bg="bg-gray-100" />
          <KpiCard label="Articles ce mois" value={overview ? nombreFr(overview.articlesThisMonth) : '-'} icon={FileText} color="text-blue-600" bg="bg-blue-50" />
          <KpiCard label="Vues ce mois" value={overview ? nombreFr(overview.viewsThisMonth) : '-'} variation={overview?.viewsGrowthPercent} icon={Eye} color="text-purple-600" bg="bg-purple-50" />
          <KpiCard label="Vues du mois dernier" value={overview ? nombreFr(overview.viewsLastMonth) : '-'} icon={Eye} color="text-gray-500" bg="bg-gray-100" />
        </div>

        {overview?.topArticle && (
          <div className="mt-4 bg-white rounded-xl border border-black/6 p-5">
            <p className="text-[13px] text-gray-500 mb-2">Article le plus lu ce mois</p>
            <div className="flex items-center justify-between gap-4">
              <p className="font-semibold text-sm truncate min-w-0">{overview.topArticle.title}</p>
              <span className="text-sm text-purple-600 font-medium whitespace-nowrap flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" />
                {compte(overview.topArticle.views, 'vue', 'vues')}
              </span>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
