import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { NigerPresentationManager } from '../../NigerPresentationManager';

export const metadata: Metadata = {
  title: 'Niger en chiffres',
  description:
    'Carte, faits clés et régions affichés sur la page présentation Niger.',
  robots: { index: false },
};

export default function SiteNigerPage() {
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
          Niger en chiffres
        </h1>
        <p className="text-[14px] text-foreground/60 mt-2 leading-relaxed max-w-[560px]">
          Carte interactive, faits clés et régions présentés sur la page
          Niger du site public.
        </p>
      </header>
      <NigerPresentationManager />
    </div>
  );
}
