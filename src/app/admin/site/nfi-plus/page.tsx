import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { FenetresEtMursManager } from './FenetresEtMursManager';

export const metadata: Metadata = {
  title: 'Fenêtres et murs',
  description: 'Régler les fenêtres et les murs NFI+, et voir le site comme un lecteur.',
  robots: { index: false },
};

export default function FenetresEtMursPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-6 pt-6">
      <header className="mb-8">
        <Link
          href="/admin/site"
          className="-my-3 inline-flex items-center gap-1.5 py-3 text-[12px] text-foreground/55 transition hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Site
        </Link>
        <h1 className="mt-3 text-[26px] font-extrabold leading-tight tracking-tight">Fenêtres et murs</h1>
        <p className="mt-2 max-w-[560px] text-balance text-[14px] leading-relaxed text-foreground/60">
          Vous réglez ici ce que le site propose à vos lecteurs, et vous le voyez avec leurs yeux.
        </p>
      </header>
      <FenetresEtMursManager />
    </div>
  );
}
