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
  const { isSignedIn, isLoading, userRole } = useAuth();
  const ToolComponent = toolComponents[slug];
  const canAccess = !isPremium || (isSignedIn && (userRole === 'premium' || userRole === 'admin'));
  // Tant que la session n'est pas lue, ni mur ni simulateur : des lignes grises. Avant
  // le 27/12/2026, un membre NFI+ voyait d'abord le mur (corrigé le 23/12 sur les articles).
  const enAttente = isPremium && isLoading;

  return (
    <div className="min-h-screen bg-background">
      {/* Largeur « Côte à côte » (30/11/2026) : formulaire et résultat côte à côte
          sur ordinateur, en-tête et textes alignés sur le même bord gauche. */}
      <section className="bg-[#111] text-white py-10 md:py-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <Link href="/simulateurs" className="inline-flex items-center gap-1.5 min-h-[44px] -my-3 mb-3 text-[14px] text-white/70 hover:text-white transition-colors"><ArrowLeft className="w-4 h-4" />Tous les simulateurs</Link>
          <div className="flex items-center gap-4">
            <div className="min-w-0">
              {/* La pastille NFI+ suit le dernier mot du titre sur tous les écrans, comme un
                  mot de plus : une espace insécable l'y attache, et l'équilibrage compte sa
                  largeur. Avant le 27/12/2026, elle tombait seule sur sa ligne sur téléphone.
                  Simple `inline` : une boîte `inline-block` se détache malgré l'insécable.
                  Typographie seule pour le titre, sans les longs blocs soudés de
                  paragrapheFr, qui débordaient de l'écran sur iPhone SE. */}
              <div className="text-[length:min(26px,7.4vw)] leading-tight text-balance sm:text-3xl">
                <h1 className="inline font-bold">{typographieFr(title)}</h1>
                {isPremium && (
                  <>
                    {'\u00a0'}
                    <span className="ml-1 whitespace-nowrap rounded-full bg-white/10 px-2.5 py-1 align-middle text-[12px] font-medium text-white/70">NFI+</span>
                  </>
                )}
              </div>
              {/* Le régleur des lignes évite une fin de ligne creuse ou un début de phrase abandonné à 320 px. */}
              <ReglageLignes>
                <p className="mt-2.5 text-[14px] text-white/70 sm:mt-1">{paragrapheFr(description)}</p>
              </ReglageLignes>
            </div>
          </div>
        </div>
      </section>

      <section className="py-10 md:py-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          {enAttente ? (
            <div className="min-h-[70vh] space-y-4" aria-hidden="true">
              <div className="h-4 w-full rounded-sm bg-black/[0.06]" />
              <div className="h-4 w-11/12 rounded-sm bg-black/[0.06]" />
              <div className="h-4 w-9/12 rounded-sm bg-black/[0.06]" />
            </div>
          ) : !canAccess ? (
            /* Le mur NFI+ des articles et des leçons (accord du propriétaire du 10/12/2026).
               Rien d'autre ne change ici : ni les calculs, ni les chiffres, ni les textes. */
            <PremiumPaywall contenu="simulateur" simulateur={slug} />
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
