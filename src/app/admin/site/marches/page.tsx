import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { MarketDataManager } from '../../MarketDataManager';

export const metadata: Metadata = {
  title: 'Marchés BRVM',
  description:
    'Gestion des indices, devises et matières premières affichés sur le site.',
  robots: { index: false },
};

export default function SiteMarchesPage() {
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
          Marchés BRVM
        </h1>
        <p className="text-[14px] text-foreground/60 mt-2 leading-relaxed max-w-[560px]">
          Indices, devises et matières premières affichés sur la page d’accueil et
          dans le bandeau Marchés.
        </p>
      </header>
      <MarketDataManager />
    </div>
  );
}
