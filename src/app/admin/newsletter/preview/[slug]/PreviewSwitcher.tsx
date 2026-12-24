'use client';

import { useState } from 'react';
import { ApercuParAdresse } from '@/app/admin/lib/ApercuParAdresse';

type Viewport = 'desktop' | 'tablet' | 'mobile';

const VIEWPORTS: { id: Viewport; label: string; width: number; description: string }[] = [
  { id: 'desktop', label: 'Ordinateur', width: 700, description: 'Gmail, Outlook 365 web\u00a0: cadre de 700\u00a0px' },
  { id: 'tablet', label: 'Tablette', width: 540, description: 'iPad Mail, Apple Mail compact' },
  { id: 'mobile', label: 'Mobile', width: 375, description: 'iPhone Mail, Gmail iOS, Android' },
];

export default function PreviewSwitcher({ slug }: { slug: string }) {
  const [viewport, setViewport] = useState<Viewport>('desktop');
  const current = VIEWPORTS.find((v) => v.id === viewport)!;
  const previewUrl = `/api/newsletter/premium/preview?issue=${slug}`;

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex max-w-full rounded-lg border border-foreground/10 bg-white p-1 shadow-xs">
          {VIEWPORTS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setViewport(v.id)}
              className={`rounded-md px-3 sm:px-4 py-1.5 text-sm font-semibold transition ${
                viewport === v.id
                  ? 'bg-primary text-white'
                  : 'text-foreground hover:bg-muted'
              }`}
              aria-pressed={viewport === v.id}
            >
              {v.label}
              <span className="ml-2 hidden text-xs font-normal opacity-60 sm:inline">
                {`${v.width}\u00a0px`}
              </span>
            </button>
          ))}
        </div>
        <p className="text-xs italic text-foreground/60">{current.description}</p>
      </div>

      {/* Le mail est rendu à la largeur choisie ; sur un écran plus étroit, il est réduit
          à celle de l'écran au lieu d'être coupé (24/12/2026). */}
      <div className="flex justify-center">
        <div
          className="w-full rounded-2xl bg-white p-2 shadow-xl ring-1 ring-foreground/10 sm:p-4"
          style={{ maxWidth: `${current.width + 32}px` }}
        >
          <ApercuParAdresse
            key={`${viewport}-${slug}`}
            titre={`Aperçu du Relevé NFI, ${current.label.toLowerCase()}`}
            adresse={previewUrl}
            largeurMin={current.width}
            hauteur="92vh"
            className="rounded-lg bg-[#fafafa]"
          />
        </div>
      </div>
    </section>
  );
}
