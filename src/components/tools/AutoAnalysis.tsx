'use client';

import { TrendingUp } from 'lucide-react';
import { paragrapheFr } from '@/lib/typographie-fr';

interface AutoAnalysisProps {
  paragraphs: string[];
}

export function AutoAnalysis({ paragraphs }: AutoAnalysisProps) {
  if (paragraphs.length === 0) return null;

  return (
    <div className="bg-white border border-black/6 rounded-xl p-6">
      <div className="flex items-center gap-2 mb-4">
        <TrendingUp className="w-4 h-4 text-gray-400" aria-hidden="true" />
        <h2 className="text-[15px] font-semibold text-[#111]">
          Analyse automatique
        </h2>
      </div>
      <div className="space-y-3">
        {paragraphs.map((p, i) => (
          <p key={i} className="text-[14px] text-gray-600 leading-relaxed">
            {/* Fins de ligne soudées : jamais « 5 000 000 » / « FCFA », ni un mot-outil seul en bout de ligne. */}
            {paragrapheFr(p)}
          </p>
        ))}
      </div>
    </div>
  );
}
