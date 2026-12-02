'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Calculator, TrendingUp, Percent, Banknote, BarChart3, Wallet, ArrowRight, Lock, Wrench } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { paragrapheFr } from '@/lib/typographie-fr';

interface ToolData {
  _id: string;
  name: string;
  slug: string | { current: string };
  icon?: string;
  isPremium?: boolean;
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Calculator,
  TrendingUp,
  Percent,
  // Le nom « DollarSign » reste la clé des données ; l'icône est un billet,
  // le salaire se comptant en francs CFA (30/11/2026).
  DollarSign: Banknote,
  BarChart3,
  Wallet,
  Wrench,
};

function getIcon(iconName?: string) {
  return (iconName && iconMap[iconName]) || Wrench;
}

function getSlug(slug: string | { current: string }): string {
  return typeof slug === 'string' ? slug : slug.current;
}

interface PlanCardProps {
  title: string;
  badge: string;
  tools: ToolData[];
  isPremium?: boolean;
  isSubscribed?: boolean;
}

function PlanCard({ title, badge, tools, isPremium = false, isSubscribed = false }: PlanCardProps) {
  return (
    <div
      className={`rounded-xl overflow-hidden border transition-all duration-300 ${
        isPremium
          ? 'bg-[#111] text-white border-white/10'
          : 'bg-white border-black/6 hover:border-black/10'
      }`}
    >
      <div
        className={`px-6 pt-6 pb-5 ${isPremium ? 'border-b border-white/6' : 'border-b border-black/5'}`}
      >
        <span
          className={`inline-block text-[10px] font-semibold tracking-[0.15em] uppercase mb-3 px-2.5 py-0.5 rounded-full ${
            isPremium ? 'bg-[#8a8e95]/20 text-[#8a8e95]' : 'text-gray-500'
          }`}
        >
          {badge}
        </span>
        {/* 19 px sous 360 px : « Vos simulateurs Premium » (abonné) tient sur une ligne
            à 320 px au lieu de laisser « Premium » seul en dessous (26/11/2026). */}
        <h3 className={`text-[19px] min-[360px]:text-[22px] font-semibold ${isPremium ? 'text-white' : ''}`}>{title}</h3>
      </div>

      <div className="p-3">
        {tools.map((tool) => {
          const Icon = getIcon(tool.icon);
          const slug = getSlug(tool.slug);
          return (
            <Link
              key={tool._id}
              href={`/simulateurs/${slug}`}
              className={`flex items-center gap-4 p-4 rounded-lg transition-all duration-200 group/item ${
                isPremium ? 'hover:bg-white/5' : 'hover:bg-background'
              }`}
            >
              <div
                className={`w-10 h-10 flex items-center justify-center rounded-lg ${
                  isPremium ? 'bg-white/8' : 'bg-secondary'
                }`}
              >
                <Icon className={`w-5 h-5 ${isPremium ? 'text-white/70' : 'text-gray-500'}`} />
              </div>
              <div className="flex-1">
                <p className={`text-[14px] ${isPremium ? 'text-white/90' : 'text-gray-700'}`}>
                  {paragrapheFr(tool.name)}
                </p>
              </div>
              <ArrowRight
                className={`w-4 h-4 opacity-0 -translate-x-1 group-hover/item:opacity-100 group-hover/item:translate-x-0 transition-all ${
                  isPremium ? 'text-white/40' : 'text-gray-300'
                }`}
              />
            </Link>
          );
        })}
      </div>

      <div className="px-6 pb-6 pt-2">
        <Link
          href={isPremium && !isSubscribed ? '/pricing' : `/simulateurs/${tools[0] ? getSlug(tools[0].slug) : ''}`}
          className={`flex items-center justify-center gap-2 w-full py-3 rounded-lg text-[13px] transition-all duration-300 ${
            isPremium
              ? isSubscribed
                ? 'bg-white text-black hover:bg-white/90'
                : 'bg-white text-black hover:bg-white/90'
              : 'bg-[#111] text-white hover:bg-[#333]'
          }`}
        >
          {isPremium && !isSubscribed && <Lock className="w-3.5 h-3.5" />}
          {isPremium ? (isSubscribed ? 'Accéder aux simulateurs' : 'Débloquer Premium') : 'Accéder gratuitement'}
        </Link>
      </div>
    </div>
  );
}

const defaultFreeTools: ToolData[] = [
  { _id: 'f1', name: "Simulateur d'emprunt", slug: 'emprunt', icon: 'Calculator', isPremium: false },
  { _id: 'f2', name: 'Intérêt simple', slug: 'interets-simples', icon: 'Percent', isPremium: false },
  { _id: 'f4', name: 'Indices économiques', slug: 'indices-economiques', icon: 'BarChart3', isPremium: false },
];

const defaultPremiumTools: ToolData[] = [
  { _id: 'f3', name: 'Simulateur de salaire', slug: 'salaire', icon: 'DollarSign', isPremium: true },
  { _id: 'f5', name: 'Intérêt composé', slug: 'interets-composes', icon: 'TrendingUp', isPremium: true },
  { _id: 'f6', name: 'Budget familial', slug: 'budget-familial', icon: 'Wallet', isPremium: true },
];

export function PracticalTools({ avecEnTete = true }: { avecEnTete?: boolean } = {}) {
  const { userRole } = useAuth();
  const isSubscribed = userRole === 'premium' || userRole === 'admin';
  const [freeTools, setFreeTools] = useState<ToolData[]>(defaultFreeTools);
  const [premiumTools, setPremiumTools] = useState<ToolData[]>(defaultPremiumTools);

  useEffect(() => {
    fetch('/api/tools')
      .then((res) => res.json())
      .then((data: ToolData[]) => {
        if (Array.isArray(data) && data.length > 0) {
          const free: ToolData[] = [];
          const premium: ToolData[] = [];
          for (const t of data) {
            (t.isPremium ? premium : free).push(t);
          }
          setFreeTools(free);
          setPremiumTools(premium);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <section id="simulateurs" className={`${avecEnTete ? 'py-20 md:py-28' : 'pt-10 pb-20 md:pt-14 md:pb-28'} scroll-mt-[180px]`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Sur /simulateurs, l'en-tête de la page présente déjà les simulateurs :
            cet en-tête de section n'y est pas répété (24/11/2026). */}
        {avecEnTete ? (
          <div className="max-w-xl mb-14">
            <span className="text-[11px] tracking-[0.15em] uppercase text-gray-500 block mb-3">
              Simulateurs
            </span>
            {/* Sur téléphone, la taille suit la largeur de l'écran pour que le titre
                tienne sur une ligne : en 30 px, il mesure 402 px et finissait sur
                « simulez, anticipez » ou « anticipez » seul jusqu'à 440 px (02/12/2026). */}
            <h2 className="text-[length:clamp(20px,7.35vw_-_2.8px,30px)] leading-[1.2] md:text-4xl mb-4">Calculez, simulez, anticipez</h2>
            <p className="text-gray-500 text-[15px] leading-relaxed">
              {paragrapheFr(
                'Des calculateurs et simulateurs professionnels conçus pour les investisseurs et professionnels au Niger et en Afrique.',
              )}
            </p>
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
          <PlanCard title="Plan gratuit" badge="GRATUIT" tools={freeTools} />
          <PlanCard title={isSubscribed ? 'Vos simulateurs Premium' : 'Plan Premium'} badge={isSubscribed ? 'DÉBLOQUÉ' : 'PREMIUM'} tools={premiumTools} isPremium isSubscribed={isSubscribed} />
        </div>

        <div className="text-center mt-10">
          <p className="text-[12px] text-gray-500">
            {paragrapheFr('Tous les simulateurs sont adaptés au contexte économique africain.')}
          </p>
        </div>
      </div>
    </section>
  );
}
