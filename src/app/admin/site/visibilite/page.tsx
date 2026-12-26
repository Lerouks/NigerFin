import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { SiteFeaturesManager } from '../../SiteFeaturesManager';

export const metadata: Metadata = {
  title: 'Visibilité du site',
  description:
    'Activer ou désactiver les modules visibles sur le site (bandeau Marchés, etc.).',
  robots: { index: false },
};

export default function SiteVisibilitePage() {
  return (
    <div className="max-w-[1280px] mx-auto px-5 pt-6 pb-6">
      <header className="mb-6">
        <Link
          href="/admin/site"
          className="inline-flex items-center gap-1.5 text-[12px] text-foreground/55 hover:text-foreground transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Site
        </Link>
        <h1 className="font-extrabold text-[26px] leading-tight tracking-tight mt-3">
          Visibilité du site
        </h1>
        <p className="text-[14px] text-foreground/60 mt-2 leading-relaxed max-w-[560px]">
          Active ou coupe les modules visibles sur le site public. Effet
          immédiat après sauvegarde.
        </p>
      </header>
      <SiteFeaturesManager />
    </div>
  );
}
