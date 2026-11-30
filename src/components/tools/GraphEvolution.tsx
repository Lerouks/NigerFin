'use client';

import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { ChartTooltip } from './ChartTooltip';
import { graduationFr } from './format';

// Charte NFI (30/11/2026) : noir pour la série principale, argent pour la
// seconde, jamais de rouge.
const ARGENT = '#8a8e95';

interface DataPoint {
  label: string;
  capitalRestant: number;
  interetsCumules: number;
}

interface GraphEvolutionProps {
  data: DataPoint[];
  /** Titre du bloc. Défaut : contexte emprunt. */
  title?: string;
  /** Libellé de la série principale (capital restant pour un prêt, valeur du placement pour une épargne…). */
  capitalLabel?: string;
  /** Libellé de la série secondaire (intérêts cumulés dans les deux cas, mais laissé configurable). */
  interestLabel?: string;
}

export function GraphEvolution({
  data,
  title = 'Évolution du remboursement',
  capitalLabel = 'Capital restant',
  interestLabel = 'Intérêts cumulés',
}: GraphEvolutionProps) {
  if (data.length === 0) return null;

  return (
    <div
      className="bg-white border border-black/6 rounded-xl p-6"
      aria-label={`Graphique d'évolution : ${capitalLabel} et ${interestLabel} dans le temps`}
    >
      <h2 className="text-[15px] font-semibold text-[#111] mb-4">
        {title}
      </h2>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
            <defs>
              <linearGradient id="colorCapital" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#111111" stopOpacity={0.15} />
                <stop offset="95%" stopColor="#111111" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="colorInterets" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={ARGENT} stopOpacity={0.15} />
                <stop offset="95%" stopColor={ARGENT} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 12, fill: '#6b7280' }}
              axisLine={{ stroke: '#e5e5e5' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 12, fill: '#6b7280' }}
              axisLine={false}
              tickLine={false}
              width={60}
              tickFormatter={(v) => graduationFr(v)}
            />
            <Tooltip
              content={<ChartTooltip
                formatValue={(v) => `${v.toLocaleString('fr-FR')} FCFA`}
                formatName={(n) => n === 'capitalRestant' ? capitalLabel : interestLabel}
              />}
              isAnimationActive={false}
              cursor={{ stroke: '#d4d4d4', strokeWidth: 1 }}
            />
            <Area
              type="monotone"
              dataKey="capitalRestant"
              stroke="#111111"
              strokeWidth={2}
              fill="url(#colorCapital)"
              dot={false}
            />
            <Area
              type="monotone"
              dataKey="interetsCumules"
              stroke={ARGENT}
              strokeWidth={2}
              fill="url(#colorInterets)"
              dot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {/* Chaque entrée de légende reste sur une ligne (« Capital / restant » à 320 px). */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-4">
        <div className="flex items-center gap-2 whitespace-nowrap">
          <div className="w-3 h-0.5 bg-[#111]" />
          <span className="text-[12px] text-gray-500">{capitalLabel}</span>
        </div>
        <div className="flex items-center gap-2 whitespace-nowrap">
          <div className="w-3 h-0.5 bg-[#8a8e95]" />
          <span className="text-[12px] text-gray-500">{interestLabel}</span>
        </div>
      </div>
    </div>
  );
}
