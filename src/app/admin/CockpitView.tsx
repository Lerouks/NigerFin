'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Bell,
  Play,
  RefreshCw,
  Sparkles,
  Wallet,
  MessageSquare,
  UserPlus,
  Newspaper,
  WifiOff,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAdminApiPolling } from './hooks/useAdminApi';
import { EtatListe } from '@/app/admin/lib/EtatListe';
import { NotificationsManager } from './NotificationsManager';
import { premierDuMois } from '@/lib/typographie-fr';
import { EVENEMENT_VUS, lireDerniereVisite, marquerCommentairesVus } from '@/app/admin/lib/commentaires-vus';

interface OverviewData {
  mrr: number;
  viewsToday: number;
  viewsTodayGrowthPercent: number;
  newUsersToday: number;
  newUsersTodayGrowthPercent: number;
  articlesPublishedToday: number;
  revenueToday: number;
  revenueTodayGrowthPercent: number;
  viewsSparkline: number[];
  premiumActive: number;
  newPremiumThisMonth: number;
  topArticle: { id: string; title: string; views: number } | null;
}

interface ProfileGreeting {
  initials: string;
  firstName: string;
}

/**
 * Traduit l'erreur rendue par useAdminApi en quelque chose d'affichable.
 * Le hook met deja une phrase en francais dans .message, et « HorsLigne » dans
 * .name quand la connexion est coupee.
 */
function lireErreur(erreur: unknown): { message: string; horsLigne: boolean } | null {
  if (!erreur) return null;
  if (erreur instanceof Error) {
    return {
      message: erreur.message.trim() || "Les données n'ont pas pu être chargées.",
      horsLigne: erreur.name === 'HorsLigne',
    };
  }
  return { message: "Les données n'ont pas pu être chargées.", horsLigne: false };
}

export function CockpitView({ greeting }: { greeting: ProfileGreeting }) {
  const {
    data: overview,
    error,
    isLoading,
    mutate,
  } = useAdminApiPolling<OverviewData>('overview', 30000);
  const echec = lireErreur(error);
  const today = formatToday();

  /**
   * Rien n'a pu etre lu : on n'affiche AUCUN chiffre. Un zero ou un tiret mis a
   * la place d'une valeur qui n'a pas pu etre chargee fait mentir le tableau de
   * bord, ce qui est pire qu'un ecran en panne.
   */
  const chiffresIndisponibles = echec !== null && !overview;

  return (
    <div className="max-w-[640px] lg:max-w-[820px] mx-auto px-5 pt-3">
      <CockpitHeader greeting={greeting} today={today} />

      {echec && overview && (
        <BandeauErreur
          titre="Chiffres non actualisés"
          message={`${echec.message} Ceux affichés ci-dessous viennent de la dernière mise à jour réussie.`}
          horsLigne={echec.horsLigne}
          ton="attention"
          onReessayer={() => {
            void mutate();
          }}
        />
      )}

      {chiffresIndisponibles && echec ? (
        <BandeauErreur
          titre={
            echec.horsLigne
              ? 'Connexion perdue'
              : "Les chiffres du jour n'ont pas pu être chargés"
          }
          message={echec.message}
          horsLigne={echec.horsLigne}
          ton="echec"
          onReessayer={() => {
            void mutate();
          }}
        />
      ) : (
        <>
          <HeroCardViews
            value={overview?.viewsToday ?? null}
            growthPercent={overview?.viewsTodayGrowthPercent ?? null}
            sparkline={overview?.viewsSparkline ?? []}
          />

          <StatsRow
            newUsers={overview?.newUsersToday ?? null}
            newUsersGrowth={overview?.newUsersTodayGrowthPercent ?? null}
            mrr={overview?.mrr ?? null}
            mrrGrowth={overview?.revenueTodayGrowthPercent ?? null}
          />
        </>
      )}

      <ActivitySection />

      <NotificationsManager />

      <TopArticleSection top={overview?.topArticle ?? null} isLoading={isLoading} />

      {!chiffresIndisponibles && <BriefingCard overview={overview ?? null} />}
    </div>
  );
}

/**
 * Panne d'un bloc de chiffres. Deux tons : rouge quand rien n'a pu etre lu,
 * ambre quand on montre encore les valeurs de la derniere lecture reussie.
 */
function BandeauErreur({
  titre,
  message,
  horsLigne,
  ton,
  onReessayer,
}: {
  titre: string;
  message: string;
  horsLigne: boolean;
  ton: 'echec' | 'attention';
  onReessayer: () => void;
}) {
  const Icone = horsLigne ? WifiOff : AlertTriangle;
  const couleurs =
    ton === 'echec'
      ? 'bg-red-50 border-red-200 text-red-700'
      : 'bg-amber-50 border-amber-200 text-amber-700';
  return (
    <div role="alert" className={`my-4 p-4 rounded-2xl border flex items-start gap-3 ${couleurs}`}>
      <Icone className="w-[18px] h-[18px] shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold">{titre}</p>
        <p className="text-[13px] leading-relaxed mt-1">{message}</p>
        <button
          type="button"
          onClick={onReessayer}
          className="mt-3 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#111] text-white text-[12px] font-semibold hover:bg-[#333] transition active:scale-[0.98]"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Réessayer
        </button>
      </div>
    </div>
  );
}

function CockpitHeader({ greeting, today }: { greeting: ProfileGreeting; today: string }) {
  return (
    <header className="pt-3 pb-5 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-full bg-linear-to-br from-[#8a8e95] to-[#ff8c42] flex items-center justify-center text-white font-bold text-[14px]">
          {greeting.initials}
        </div>
        <div>
          <p className="font-bold text-[22px] text-foreground leading-none tracking-tight">
            Bonjour {greeting.firstName}
          </p>
          <p className="text-[12px] text-foreground/45 mt-1">{today}</p>
        </div>
      </div>
      <ClocheCommentaires />
    </header>
  );
}

/**
 * La cloche : le nombre de commentaires de lecteurs arrivés depuis la dernière
 * visite de la page Commentaires (voir lib/commentaires-vus). Un toucher y mène.
 */
function ClocheCommentaires() {
  const [depuis, setDepuis] = useState<string | null>(null);
  useEffect(() => {
    const relire = () => setDepuis(lireDerniereVisite());
    relire();
    window.addEventListener(EVENEMENT_VUS, relire);
    return () => window.removeEventListener(EVENEMENT_VUS, relire);
  }, []);
  const { data } = useAdminApiPolling<{ total: number }>(
    depuis ? `comments?count_only=true&depuis=${encodeURIComponent(depuis)}` : null,
    60000
  );
  const nouveaux = data?.total ?? 0;
  return (
    <Link
      href="/admin/contenu/commentaires"
      onClick={marquerCommentairesVus}
      aria-label={
        nouveaux === 0
          ? 'Aucun nouveau commentaire'
          : `${nouveaux} nouveau${nouveaux > 1 ? 'x' : ''} commentaire${nouveaux > 1 ? 's' : ''}`
      }
      className="relative w-11 h-11 rounded-full bg-black/4 flex items-center justify-center hover:bg-black/6 transition"
    >
      <Bell className="w-[18px] h-[18px]" />
      {nouveaux > 0 ? (
        <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold leading-[18px] text-center tabular-nums">
          {nouveaux > 99 ? '99+' : nouveaux}
        </span>
      ) : null}
    </Link>
  );
}

function HeroCardViews({
  value,
  growthPercent,
  sparkline,
}: {
  value: number | null;
  growthPercent: number | null;
  sparkline: number[];
}) {
  const positive = (growthPercent ?? 0) >= 0;
  return (
    <section className="mb-3">
      <div
        className="rounded-3xl p-6 border border-black/4"
        style={{
          background:
            'radial-gradient(circle at 20% 0%, rgba(255,140,66,0.08) 0%, transparent 50%), radial-gradient(circle at 80% 100%, rgba(138,142,149,0.12) 0%, transparent 50%), #ffffff',
        }}
      >
        <div className="flex items-start justify-between mb-1">
          <p className="text-[11px] tracking-widest uppercase text-foreground/45 font-semibold">
            Lecteurs aujourd&apos;hui
          </p>
          <span className="text-[11px] text-foreground/40">en direct</span>
        </div>
        <div className="flex items-baseline gap-2 mt-3">
          <span className="font-black text-[64px] leading-none tracking-tight tabular-nums">
            <AnimatedNumber value={value} />
          </span>
        </div>
        <div className="flex items-center gap-2 mt-3">
          <span
            className={[
              'inline-flex items-center gap-1 text-[12px] font-bold px-2 py-1 rounded-md',
              positive ? 'bg-[#00c805]/10 text-[#00a004]' : 'bg-red-500/10 text-red-600',
            ].join(' ')}
          >
            {positive ? (
              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
            ) : (
              <ArrowDownRight className="w-3 h-3" aria-hidden="true" />
            )}
            {growthPercent === null ? '-' : `${positive ? '+' : ''}${growthPercent}%`}
          </span>
          <span className="text-[12px] text-foreground/45">vs hier</span>
        </div>
        <Sparkline data={sparkline} className="mt-5 w-full h-[70px]" positive={positive} />
      </div>
    </section>
  );
}

function StatsRow({
  newUsers,
  newUsersGrowth,
  mrr,
  mrrGrowth,
}: {
  newUsers: number | null;
  newUsersGrowth: number | null;
  mrr: number | null;
  mrrGrowth: number | null;
}) {
  const positive = (mrrGrowth ?? 0) >= 0;
  const newUsersPositive = (newUsersGrowth ?? 0) >= 0;
  return (
    <section className="grid grid-cols-2 gap-3 mb-6">
      <div className="bg-black/2.5 rounded-2xl p-4">
        <p className="text-[10px] tracking-widest uppercase text-foreground/45 font-semibold">
          Nouveaux lecteurs
        </p>
        <p className="font-extrabold text-[28px] leading-tight mt-2 tabular-nums">
          <AnimatedNumber value={newUsers} />
        </p>
        <span
          className={[
            'inline-flex items-center gap-1 text-[11px] font-bold mt-1',
            newUsersPositive ? 'text-[#00a004]' : 'text-red-600',
          ].join(' ')}
        >
          {newUsersPositive ? '▲' : '▼'}{' '}
          {newUsersGrowth === null ? '-' : `${newUsersPositive ? '+' : ''}${newUsersGrowth}%`}
        </span>
      </div>
      <div className="rounded-2xl p-4 border border-[#8a8e95]/15 bg-linear-to-br from-[#8a8e95]/8 to-[#ff8c42]/4">
        <p className="text-[10px] tracking-widest uppercase text-[#8a8e95] font-semibold">
          Premium MRR
        </p>
        <p className="font-extrabold text-[22px] leading-tight mt-2 tabular-nums">
          <AnimatedNumber value={mrr} />
          <span className="text-[12px] text-foreground/40 font-medium ml-1">FCFA</span>
        </p>
        <span
          className={[
            'inline-flex items-center gap-1 text-[11px] font-bold mt-1',
            positive ? 'text-[#8a8e95]' : 'text-red-600',
          ].join(' ')}
        >
          {positive ? '▲' : '▼'} {mrrGrowth === null ? '-' : `${positive ? '+' : ''}${mrrGrowth}%`}
        </span>
      </div>
    </section>
  );
}

type ActivityType = 'payment' | 'comment' | 'signup' | 'article';

interface ActivityEvent {
  id: string;
  type?: ActivityType;
  initials?: string;
  label: string;
  detail: string;
  relativeTime: string;
  highlight?: string;
}

const TYPE_VISUAL: Record<
  ActivityType,
  { icon: LucideIcon; bg: string; iconColor: string; label: string }
> = {
  payment: {
    icon: Wallet,
    bg: 'bg-linear-to-br from-[#8a8e95] to-[#ff8c42]',
    iconColor: 'text-white',
    label: 'Paiement',
  },
  comment: {
    icon: MessageSquare,
    bg: 'bg-[#00c805]/12',
    iconColor: 'text-[#00a004]',
    label: 'Commentaire',
  },
  signup: {
    icon: UserPlus,
    bg: 'bg-foreground/6',
    iconColor: 'text-foreground/70',
    label: 'Nouvel utilisateur',
  },
  article: {
    icon: Newspaper,
    bg: 'bg-foreground',
    iconColor: 'text-[#8a8e95]',
    label: 'Article',
  },
};

function ActivitySection() {
  const { data, error, isLoading, mutate } = useAdminApiPolling<{ events: ActivityEvent[] }>(
    'activity',
    30000
  );
  const echec = lireErreur(error);
  const events = data?.events ?? [];
  /**
   * Echec sans aucune donnee : la liste est en panne, pas vide. Dire « Aucune
   * activité récente » dans ce cas est exactement le mensonge qu'on corrige.
   */
  const echecListe = echec && !data ? echec : null;
  const reessayer = () => {
    void mutate();
  };
  // Une panne connue reste affichee pendant que le hook retente, sinon l'ecran
  // repasserait en squelette toutes les trente secondes sans jamais rien dire.
  const montrerSquelette = isLoading && echecListe === null;
  const montrerEtat = !montrerSquelette && (echecListe !== null || events.length === 0);
  const montrerListe = !montrerSquelette && events.length > 0;

  return (
    <section className="mb-6">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-bold text-[16px]">Activité en direct</h2>
        <Link
          href="/admin/legacy"
          className="text-[12px] text-[#8a8e95] font-semibold hover:underline"
        >
          Tout voir
        </Link>
      </div>

      {echec && data && (
        <BandeauErreur
          titre="Activité non actualisée"
          message={`${echec.message} La liste ci-dessous vient de la dernière mise à jour réussie.`}
          horsLigne={echec.horsLigne}
          ton="attention"
          onReessayer={reessayer}
        />
      )}

      {montrerSquelette && <ActivitySkeleton />}
      {montrerEtat && (
        <div className="bg-white border border-black/6 rounded-2xl">
          <EtatListe
            chargement={false}
            erreur={echecListe?.message ?? null}
            horsLigne={echecListe?.horsLigne}
            vide={events.length === 0}
            texteVide="Aucune activité récente. Profite du calme."
            onReessayer={reessayer}
          />
        </div>
      )}
      {montrerListe && (
        <div className="space-y-2.5">
          {events.slice(0, 5).map((e) => (
            <div
              key={e.id}
              className="flex items-center gap-3 bg-white border border-black/6 rounded-2xl p-3.5"
            >
              <EventVisual type={e.type} initials={e.initials} />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold leading-tight text-foreground">
                  {e.label}{' '}
                  <span className="text-foreground/45 font-normal">{e.detail}</span>
                </p>
                <p className="text-[11px] text-foreground/45 mt-0.5">
                  {e.relativeTime}
                  {e.highlight ? (
                    <>
                      {' · '}
                      <span className="text-[#8a8e95] font-semibold">{e.highlight}</span>
                    </>
                  ) : null}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function ActivitySkeleton() {
  return (
    <div className="space-y-2.5">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex items-center gap-3 bg-white border border-black/6 rounded-2xl p-3.5 animate-pulse"
        >
          <div className="w-10 h-10 rounded-full bg-black/6 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3 bg-black/6 rounded-sm w-3/4" />
            <div className="h-2 bg-black/4 rounded-sm w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

function Avatar({ initials }: { initials: string }) {
  return (
    <div className="w-10 h-10 rounded-full bg-linear-to-br from-[#8a8e95] to-[#ff8c42] flex items-center justify-center text-white font-bold text-[12px] shrink-0">
      {initials}
    </div>
  );
}

function EventVisual({ type, initials }: { type?: ActivityType; initials?: string }) {
  // Payment = personne reelle qui paye => avatar gradient avec ses initiales.
  // Comment / signup / article = visuel distinct par type d'evenement.
  if (type === 'payment' || (!type && initials)) {
    return <Avatar initials={initials ?? '••'} />;
  }
  const visual = type ? TYPE_VISUAL[type] : TYPE_VISUAL.signup;
  const Icon = visual.icon;
  return (
    <div
      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${visual.bg}`}
      aria-label={visual.label}
    >
      <Icon className={`w-[18px] h-[18px] ${visual.iconColor}`} aria-hidden="true" />
    </div>
  );
}

function TopArticleSection({
  top,
  isLoading,
}: {
  top: { id: string; title: string; views: number } | null;
  isLoading: boolean;
}) {
  if (isLoading) return null;
  if (!top) return null;
  return (
    <section className="mb-6">
      <h2 className="font-bold text-[16px] mb-3">Article qui monte</h2>
      <Link
        href={`/admin/legacy?tab=articles&article=${top.id}`}
        className="block rounded-2xl p-4 text-white bg-linear-to-br from-black to-foreground hover:from-foreground hover:to-[#2a2a2a] transition"
      >
        <div className="text-[10px] tracking-widest uppercase text-[#8a8e95] font-semibold mb-2 flex items-center gap-1">
          <Sparkles className="w-3 h-3" aria-hidden="true" /> Top du moment
        </div>
        <p className="font-semibold text-[14px] leading-tight line-clamp-2">{top.title}</p>
        <p className="text-[11px] font-mono text-white/70 mt-3 tabular-nums">
          {top.views.toLocaleString('fr-FR')} vues ce mois
        </p>
      </Link>
    </section>
  );
}

function BriefingCard({ overview }: { overview: OverviewData | null }) {
  // Sans chiffres lus, on ne raconte rien : « Pas encore d'activité » alors que
  // la lecture n'a pas abouti serait une affirmation fausse.
  const narrative = overview
    ? buildNarrative({
        viewsToday: overview.viewsToday,
        revenueToday: overview.revenueToday,
        newUsersToday: overview.newUsersToday,
      })
    : 'Chiffres du jour en cours de chargement.';
  return (
    <section className="mb-10">
      <div className="rounded-3xl p-5 text-white bg-linear-to-br from-foreground to-black">
        <div className="flex items-center gap-4">
          <button
            type="button"
            aria-label="Écouter le briefing (bientôt)"
            disabled
            className="w-14 h-14 rounded-full bg-linear-to-br from-[#8a8e95] to-[#ff8c42] flex items-center justify-center shrink-0 shadow-lg opacity-70 cursor-not-allowed"
          >
            <Play className="w-[18px] h-[18px] text-white fill-current" />
          </button>
          <div>
            <p className="text-[11px] tracking-widest uppercase text-[#8a8e95] font-bold">
              Briefing du jour
            </p>
            <p className="text-[15px] font-bold mt-1">Aujourd&apos;hui en bref</p>
            <p className="text-[12px] text-white/55 mt-0.5">
              Audio bientôt disponible
            </p>
          </div>
        </div>
        <p className="text-[13px] text-white/80 leading-relaxed mt-4">{narrative}</p>
      </div>
    </section>
  );
}

function buildNarrative({
  viewsToday,
  revenueToday,
  newUsersToday,
}: {
  viewsToday: number;
  revenueToday: number;
  newUsersToday: number;
}): string {
  if (viewsToday === 0 && revenueToday === 0 && newUsersToday === 0) {
    return 'Pas encore d\'activité aujourd\'hui. La journée commence à peine.';
  }
  const parts: string[] = [];
  if (viewsToday > 0) {
    parts.push(
      `${viewsToday.toLocaleString('fr-FR')} ${
        viewsToday > 1 ? 'pages lues' : 'page lue'
      }`
    );
  }
  if (newUsersToday > 0) {
    parts.push(
      `${newUsersToday.toLocaleString('fr-FR')} ${
        newUsersToday > 1 ? 'nouveaux lecteurs' : 'nouveau lecteur'
      }`
    );
  }
  if (revenueToday > 0) {
    parts.push(`${revenueToday.toLocaleString('fr-FR')} FCFA encaissés`);
  }
  return `Aujourd'hui : ${parts.join(', ')}.`;
}

function AnimatedNumber({ value }: { value: number | null }) {
  const [display, setDisplay] = useState<number>(0);

  useEffect(() => {
    if (value === null || value === undefined) return;
    const start = display;
    const end = value;
    if (start === end) return;
    const duration = 600;
    const startTime = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const elapsed = t - startTime;
      const ratio = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - ratio, 3);
      setDisplay(Math.round(start + (end - start) * eased));
      if (ratio < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Aucune valeur connue : on ne descend jamais sur le zero de l'animation,
  // sinon un chiffre invente s'affiche a la place d'une donnee manquante.
  if (value === null) return <span className="text-foreground/20">-</span>;
  return <>{display.toLocaleString('fr-FR')}</>;
}

function Sparkline({
  data,
  className,
  positive,
}: {
  data: number[];
  className?: string;
  positive: boolean;
}) {
  if (!data || data.length === 0) {
    return <div className={[className, 'opacity-30'].filter(Boolean).join(' ')} />;
  }
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  const width = 320;
  const height = 70;
  const points = data.map((v, i) => {
    const x = (i / (data.length - 1 || 1)) * width;
    const y = height - ((v - min) / range) * height;
    return `${x},${y}`;
  });
  const path = `M${points.join(' L')}`;
  const area = `${path} L${width},${height} L0,${height} Z`;
  const color = positive ? '#00c805' : '#dc2626';
  const gradientId = positive ? 'spark-pos' : 'spark-neg';

  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradientId})`} />
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function formatToday(): string {
  const now = new Date();
  return premierDuMois(now.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }));
}
