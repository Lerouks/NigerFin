'use client';

import Link from 'next/link';
import { Calculator, TrendingUp, Percent, Banknote, BarChart3, Wallet, ArrowRight, Lock, Wrench } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { SIMULATEURS_MENU } from '@/lib/navigation';
import { paragrapheFr } from '@/lib/typographie-fr';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { PUBLIC_NFI } from '@/components/page/public-nfi';
import { regle } from '@/components/page/texte-regle';

/**
 * La phrase sous le titre du bloc, sur l'accueil : les mots validés du pied de
 * /simulateurs (« font en francs CFA les calculs d'argent les plus courants »)
 * et le public de la promesse de nos profils. Avant le 23/12/2026, ce bloc
 * visait « les investisseurs et professionnels au Niger et en Afrique ».
 * « francs CFA » ne se coupe jamais (« francs / CFA » sur iPhone SE, 23/12/2026).
 */
const PHRASE_SIMULATEURS = `Nos simulateurs font en francs\u00a0CFA les calculs d’argent les plus courants, ${PUBLIC_NFI}.`;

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
  /** h3 sous le titre de section de l'accueil, h2 sur /simulateurs, juste sous le H1. */
  niveauTitre?: 2 | 3;
}

function PlanCard({ title, badge, tools, isPremium = false, isSubscribed = false, niveauTitre = 3 }: PlanCardProps) {
  const Titre = niveauTitre === 2 ? 'h2' : 'h3';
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
        {/* Les deux étiquettes ont un fond : sans le sien, « Gratuit » paraissait
            décalé de sa marge intérieure par rapport au titre de la carte (23/12/2026). */}
        <span
          className={`inline-block text-[12px] font-semibold mb-3 px-2.5 py-0.5 rounded-full ${
            isPremium ? 'bg-[#8a8e95]/20 text-[#a3a7ad]' : 'bg-secondary text-gray-600'
          }`}
        >
          {badge}
        </span>
        {/* 19 px sous 360 px : le titre de la carte (« Vos simulateurs NFI+ » pour un membre)
            tient sur une ligne à 320 px (26/11/2026). */}
        <Titre className={`text-[19px] min-[360px]:text-[22px] font-semibold ${isPremium ? 'text-white' : ''}`}>{title}</Titre>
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
              <div className="min-w-0 flex-1">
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
          href={isPremium && !isSubscribed ? '/plus/tarifs' : `/simulateurs/${tools[0] ? getSlug(tools[0].slug) : ''}`}
          className={`flex items-center justify-center gap-2 w-full py-3 rounded-lg text-[13px] transition-all duration-300 ${
            isPremium
              ? isSubscribed
                ? 'bg-white text-black hover:bg-white/90'
                : 'bg-white text-black hover:bg-white/90'
              : 'bg-[#111] text-white hover:bg-[#333]'
          }`}
        >
          {isPremium && !isSubscribed && <Lock className="w-3.5 h-3.5" />}
          {isPremium ? (isSubscribed ? 'Accéder aux simulateurs' : 'Rejoindre NFI+') : 'Accéder gratuitement'}
        </Link>
      </div>
    </div>
  );
}

/**
 * Le nom d'un simulateur est celui du menu, lu à sa source : avant le
 * 23/12/2026, les cartes disaient « Simulateur de salaire » ou « Intérêt
 * simple » quand le menu disait « Salaire net » ou « Intérêts simples ».
 */
function nomDuMenu(slug: string): string {
  return SIMULATEURS_MENU.find((s) => s.href === `/simulateurs/${slug}`)?.label ?? slug;
}

const defaultFreeTools: ToolData[] = [
  { _id: 'f1', name: nomDuMenu('emprunt'), slug: 'emprunt', icon: 'Calculator', isPremium: false },
  { _id: 'f2', name: nomDuMenu('interets-simples'), slug: 'interets-simples', icon: 'Percent', isPremium: false },
  { _id: 'f4', name: nomDuMenu('indices-economiques'), slug: 'indices-economiques', icon: 'BarChart3', isPremium: false },
];

const defaultPremiumTools: ToolData[] = [
  { _id: 'f3', name: nomDuMenu('salaire'), slug: 'salaire', icon: 'DollarSign', isPremium: true },
  { _id: 'f5', name: nomDuMenu('interets-composes'), slug: 'interets-composes', icon: 'TrendingUp', isPremium: true },
  { _id: 'f6', name: nomDuMenu('budget-familial'), slug: 'budget-familial', icon: 'Wallet', isPremium: true },
];

export function PracticalTools({ avecEnTete = true }: { avecEnTete?: boolean } = {}) {
  const { userRole } = useAuth();
  const isSubscribed = userRole === 'premium' || userRole === 'admin';
  // La liste est écrite ici, une fois : la route /api/tools, supprimée le
  // 23/12/2026, renvoyait la même et coûtait un appel à chaque visite.
  const freeTools = defaultFreeTools;
  const premiumTools = defaultPremiumTools;

  return (
    <section id="simulateurs" className={`${avecEnTete ? 'py-20 md:py-28' : 'pt-10 pb-20 md:pt-14 md:pb-28'} scroll-mt-[180px]`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Sur /simulateurs, l'en-tête de la page présente déjà les simulateurs :
            cet en-tête de section n'y est pas répété (24/11/2026). */}
        {avecEnTete ? (
          <div className="max-w-xl mb-14">
            {/* Sur téléphone, la taille suit la largeur de l'écran pour que le titre
                tienne sur une ligne : en 30 px, il mesure 402 px et finissait sur
                « simulez, anticipez » ou « anticipez » seul jusqu'à 440 px (02/12/2026). */}
            <h2 className="text-[length:clamp(20px,7.35vw_-_2.8px,30px)] leading-[1.2] md:text-4xl mb-4">Calculez, simulez, anticipez</h2>
            {/* Fins de ligne choisies sur le rendu réel, comme la phrase du pouls économique. */}
            <ReglageLignes>
              <p className="text-gray-500 text-[15px] leading-relaxed" dangerouslySetInnerHTML={regle(PHRASE_SIMULATEURS)} />
            </ReglageLignes>
          </div>
        ) : null}

        {/* Toute la largeur, comme les cartes des rubriques de l'accueil et les
            articles des pages de rubrique : sur ordinateur, limitées à 896 px, les
            deux cartes laissaient le tiers droit vide (23/12/2026). */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Sur l'accueil, les cartes viennent sous le h2 « Calculez, simulez,
              anticipez » ; sur /simulateurs, sans cet en-tête, juste sous le H1 :
              leur titre passe alors en h2 (23/12/2026). */}
          <PlanCard title="Simulateurs gratuits" badge="Gratuit" tools={freeTools} niveauTitre={avecEnTete ? 3 : 2} />
          <PlanCard
            title={isSubscribed ? 'Vos simulateurs NFI+' : 'Simulateurs NFI+'}
            badge={isSubscribed ? 'Débloqué' : 'NFI+'}
            tools={premiumTools}
            isPremium
            isSubscribed={isSubscribed}
            niveauTitre={avecEnTete ? 3 : 2}
          />
        </div>
        {/* Plus de note « adaptés au contexte économique africain » (23/12/2026) : le
            salaire suit les barèmes du Niger, l'emprunt le taux de l'usure de l'UMOA,
            et « en francs CFA » est déjà dit au-dessus, sur l'accueil comme sur /simulateurs. */}
      </div>
    </section>
  );
}
