'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { paragrapheFr, typographieFr } from '@/lib/typographie-fr';
import { AvertissementSimulateur } from '@/components/AvertissementSimulateur';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { PremiumPaywall } from '@/components/PremiumPaywall';

const Spinner = () => <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-gray-400" /></div>;

const SimulateurEmprunt = dynamic(() => import('@/components/tools/SimulateurEmprunt').then(m => ({ default: m.SimulateurEmprunt })), { loading: Spinner });
const InteretSimple = dynamic(() => import('@/components/tools/InteretSimple').then(m => ({ default: m.InteretSimple })), { loading: Spinner });
const SimulateurSalaire = dynamic(() => import('@/components/tools/SimulateurSalaire').then(m => ({ default: m.SimulateurSalaire })), { loading: Spinner });
const IndicesEconomiques = dynamic(() => import('@/components/tools/IndicesEconomiques').then(m => ({ default: m.IndicesEconomiques })), { loading: Spinner });
const InteretCompose = dynamic(() => import('@/components/tools/InteretCompose').then(m => ({ default: m.InteretCompose })), { loading: Spinner });
const BudgetFamilial = dynamic(() => import('@/components/tools/BudgetFamilial').then(m => ({ default: m.BudgetFamilial })), { loading: Spinner });

interface ToolContentProps {
  slug: string;
  title: string;
  description: string;
  isPremium: boolean;
}

const toolComponents: Record<string, React.ComponentType> = {
  'emprunt': SimulateurEmprunt,
  'interets-simples': InteretSimple,
  'salaire': SimulateurSalaire,
  'indices-economiques': IndicesEconomiques,
  'interets-composes': InteretCompose,
  'budget-familial': BudgetFamilial,
};

export function ToolContent({ slug, title, description, isPremium }: ToolContentProps) {
  const { isSignedIn, userRole } = useAuth();
  const ToolComponent = toolComponents[slug];
  const canAccess = !isPremium || (isSignedIn && (userRole === 'premium' || userRole === 'admin'));
  const needsGate = !canAccess;

  return (
    <div className="min-h-screen bg-background">
      {/* Largeur « Côte à côte » (30/11/2026) : formulaire et résultat côte à côte
          sur ordinateur, en-tête et textes alignés sur le même bord gauche. */}
      <section className="bg-[#111] text-white py-10 md:py-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <Link href="/simulateurs" className="inline-flex items-center gap-1.5 min-h-[44px] -my-3 mb-3 text-[14px] text-white/70 hover:text-white transition-colors"><ArrowLeft className="w-4 h-4" />Tous les simulateurs</Link>
          <div className="flex items-center gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                {/* Titre en gros caractères : typographie seule, sans les longs blocs
                    soudés de paragrapheFr, qui débordaient de l'écran sur iPhone SE. */}
                <h1 className="text-[26px] leading-tight sm:text-3xl font-bold">{typographieFr(title)}</h1>
                {isPremium && <span className="text-[12px] font-medium bg-white/10 text-white/70 px-2.5 py-1 rounded-full">NFI+</span>}
              </div>
              {/* Le régleur des lignes évite une fin de ligne creuse ou un début de phrase abandonné à 320 px. */}
              <ReglageLignes>
                <p className="text-white/70 text-[14px] mt-1">{paragrapheFr(description)}</p>
              </ReglageLignes>
            </div>
          </div>
        </div>
      </section>

      <section className="py-10 md:py-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          {needsGate ? (
            /* Le mur NFI+ des articles et des leçons (accord de Raouf du 10/12/2026),
               à la place de l'ancien encadré « Simulateur Premium ». Rien d'autre ne
               change ici : ni les calculs, ni les chiffres, ni les textes. */
            <PremiumPaywall contenu="simulateur" fond="gris" fondu={false} />
          ) : ToolComponent ? (
            <>
              <ToolComponent />
              <AvertissementSimulateur />
            </>
          ) : null}
        </div>
      </section>
    </div>
  );
}
