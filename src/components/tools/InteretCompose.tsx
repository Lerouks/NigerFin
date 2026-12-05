'use client';

import { useState, useMemo } from 'react';
import dynamic from 'next/dynamic';

// Perf H-1 : recharts (~80 KB) charge seulement quand l'utilisateur calcule.
const GraphEvolution = dynamic(
  () => import('./GraphEvolution').then((m) => m.GraphEvolution),
  { ssr: false },
);
import { AutoAnalysis } from './AutoAnalysis';
import { EmptyState } from './EmptyState';
import { PdfDownloadButton } from '@/components/PdfDownloadButton';
import { ChevronDown, TrendingUp } from 'lucide-react';
import { ChampMolette } from './molette/ChampMolette';
import { CAPITAL, DUREE_ANS, MONTANT_MENSUEL, TAUX } from './molette/echelles';
import { BlocResultat, MiseEnPageSimulateur, Montant } from './MiseEnPageSimulateur';
import { pourcentFr, tauxSaisiFr } from './format';
import { lettreInteretsComposes } from '@/components/pdf/lettre';

function fmt(n: number): string {
  return Math.round(n).toLocaleString('fr-FR');
}

const COMPOUNDS = [
  { value: 1, label: 'Annuelle' },
  { value: 4, label: 'Trimestrielle' },
  { value: 12, label: 'Mensuelle' },
  { value: 365, label: 'Quotidienne' },
];

const CONTRIB_FREQUENCIES = [
  { value: 0, label: 'Aucun versement' },
  { value: 12, label: 'Mensuel' },
  { value: 4, label: 'Trimestriel' },
  { value: 1, label: 'Annuel' },
];

export function InteretCompose() {
  // Valeurs d'exemple au départ, le résultat s'affiche tout de suite (choix de
  // Raouf du 05/12/2026 : « Rempli d'un exemple »). Ce sont les exemples d'avant.
  const [capital, setCapital] = useState<string>('1000000');
  const [rate, setRate] = useState<string>('7');
  const [years, setYears] = useState<string>('5');
  const [compoundsPerYear, setCompoundsPerYear] = useState(12);
  // Versement à zéro au départ, avec « Aucun versement » comme avant : il reste optionnel.
  const [contribAmount, setContribAmount] = useState<string>('0');
  const [contribFrequency, setContribFrequency] = useState<number>(0);

  const numCapital = Number(capital) || 0;
  const numRate = Number(rate) || 0;
  const numYears = Number(years) || 0;
  const numContrib = Number(contribAmount) || 0;
  const hasContrib = numContrib > 0 && contribFrequency > 0;
  const hasInput = numCapital > 0 && numRate > 0 && numYears > 0;

  const calc = useMemo(() => {
    if (!hasInput) return null;

    const annualRate = numRate / 100;
    // Effective monthly rate, derived from chosen compounding cadence.
    // This keeps the compounding choice honest while simulating month by month,
    // which is the finest resolution required by contribution frequencies.
    const monthlyRate = Math.pow(1 + annualRate / compoundsPerYear, compoundsPerYear / 12) - 1;
    const totalMonths = Math.round(numYears * 12);

    // Month-by-month simulation.
    let balance = numCapital;
    let totalContributions = 0;
    const schedule: { label: string; capitalRestant: number; interetsCumules: number }[] = [
      { label: 'An 0', capitalRestant: Math.round(balance), interetsCumules: 0 },
    ];

    // Contribution triggers: every N months where N = 12 / contribFrequency.
    // contribFrequency values: 12 (monthly → every 1 month), 4 (quarterly → every 3),
    // 1 (annual → every 12). 0 means no contribution.
    const contribEveryNMonths = hasContrib ? 12 / contribFrequency : 0;

    for (let m = 1; m <= totalMonths; m++) {
      // 1. Apply compound interest for this month
      balance = balance * (1 + monthlyRate);

      // 2. Add periodic contribution at end of the period (ordinary annuity)
      if (hasContrib && contribEveryNMonths > 0 && m % contribEveryNMonths === 0) {
        balance += numContrib;
        totalContributions += numContrib;
      }

      // 3. Snapshot at each year boundary for the chart/table
      if (m % 12 === 0) {
        const year = m / 12;
        schedule.push({
          label: `An ${year}`,
          capitalRestant: Math.round(balance),
          interetsCumules: Math.round(balance - numCapital - totalContributions),
        });
      }
    }

    const total = balance;
    const totalInvested = numCapital + totalContributions;
    const interest = total - totalInvested;

    // Simple interest comparison (on initial capital only, for reference)
    const simpleInterest = numCapital * annualRate * numYears;
    const bonus = interest - simpleInterest;

    return {
      total,
      interest,
      simpleInterest,
      bonus,
      schedule,
      totalContributions,
      totalInvested,
    };
  }, [hasInput, numCapital, numRate, numYears, compoundsPerYear, hasContrib, numContrib, contribFrequency]);

  const analysis = useMemo(() => {
    if (!calc) return [];
    const lines: string[] = [];
    const compoundLabel = COMPOUNDS.find((c) => c.value === compoundsPerYear)?.label.toLowerCase();

    lines.push(
      `Un capital de ${fmt(numCapital)} FCFA placé à ${tauxSaisiFr(numRate)} avec capitalisation ${compoundLabel} pendant ${numYears.toLocaleString('fr-FR')} an${numYears > 1 ? 's' : ''} atteindra ${fmt(calc.total)} FCFA.`,
    );

    if (hasContrib && calc.totalContributions > 0) {
      const freqLabel = CONTRIB_FREQUENCIES.find((f) => f.value === contribFrequency)?.label.toLowerCase();
      lines.push(
        `Vos versements ${freqLabel}s de ${fmt(numContrib)} FCFA totalisent ${fmt(calc.totalContributions)} FCFA sur la période, pour un investissement cumulé de ${fmt(calc.totalInvested)} FCFA (capital initial + versements).`,
      );
      lines.push(
        `Les intérêts générés (${fmt(calc.interest)} FCFA) représentent ${pourcentFr((calc.interest / calc.totalInvested) * 100, 1)} de votre effort d'épargne. C'est la puissance des versements réguliers combinés à la capitalisation.`,
      );
    } else {
      lines.push(
        `Les intérêts composés s'élèvent à ${fmt(calc.interest)} FCFA, contre ${fmt(calc.simpleInterest)} FCFA en intérêt simple. L'effet de la capitalisation apporte un bonus de ${fmt(calc.bonus)} FCFA.`,
      );
    }

    if (numYears >= 10) {
      lines.push(
        'Sur une durée longue, l\'effet des intérêts composés est significatif. Le capital bénéficie pleinement de l\'effet "boule de neige" de la capitalisation.',
      );
    } else if (numYears >= 5) {
      lines.push(
        'La durée est suffisante pour que l\'effet des intérêts composés se manifeste de manière notable.',
      );
    } else {
      lines.push(
        'Sur une courte durée, la différence entre intérêts simples et composés reste modérée. L\'effet se renforce avec le temps.',
      );
    }

    return lines;
  }, [calc, numCapital, numRate, numYears, compoundsPerYear, hasContrib, numContrib, contribFrequency]);

  const selecteur = 'w-full appearance-none border border-black/8 pl-4 pr-10 py-3 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-black bg-background text-[16px]';
  const chevron = <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" aria-hidden="true" />;

  return (
    <MiseEnPageSimulateur
      long
      formulaire={
        <div className="bg-white border border-black/6 rounded-xl p-5 sm:p-6">
          <h2 className="text-[15px] font-semibold text-[#111] mb-5">
            Paramètres du placement
          </h2>
          <div className="space-y-7">
            <ChampMolette id="ic-capital" libelle="Capital initial" echelle={CAPITAL} valeur={capital} surChange={setCapital} placeholder="1 000 000" />
            <ChampMolette id="ic-taux" libelle="Taux annuel" echelle={TAUX} valeur={rate} surChange={setRate} placeholder="7" />
            <ChampMolette id="ic-duree" libelle="Durée" echelle={DUREE_ANS} valeur={years} surChange={setYears} placeholder="5" />
            <div>
              <label htmlFor="ic-capitalisation" className="block text-[13px] font-medium text-gray-700 mb-2">Capitalisation</label>
              <div className="relative">
                <select id="ic-capitalisation" value={compoundsPerYear} onChange={(e) => setCompoundsPerYear(Number(e.target.value))} className={selecteur}>
                  {COMPOUNDS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
                {chevron}
              </div>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-black/6">
            <h3 className="text-[15px] font-semibold text-[#111] mb-5">
              Versements périodiques (optionnel)
            </h3>
            <div className="space-y-7">
              <ChampMolette
                id="ic-contrib-amount"
                libelle="Montant du versement"
                echelle={MONTANT_MENSUEL}
                valeur={contribAmount}
                surChange={(brute) => {
                  setContribAmount(brute);
                  // Choix de Raouf du 05/12/2026 : régler un versement alors que la
                  // fréquence est sur « Aucun versement » la passe à « Mensuel »,
                  // pour que le résultat bouge tout de suite. Le calcul ne change pas.
                  if (Number(brute) > 0 && contribFrequency === 0) setContribFrequency(12);
                }}
                placeholder="50 000"
              />
              <div>
                <label htmlFor="ic-contrib-freq" className="block text-[13px] font-medium text-gray-700 mb-2">Fréquence</label>
                <div className="relative">
                  <select id="ic-contrib-freq" value={contribFrequency} onChange={(e) => setContribFrequency(Number(e.target.value))} className={selecteur}>
                    {CONTRIB_FREQUENCIES.map((f) => (
                      <option key={f.value} value={f.value}>{f.label}</option>
                    ))}
                  </select>
                  {chevron}
                </div>
              </div>
            </div>
            <p className="text-[12px] text-gray-600 mt-3">
              Les versements sont ajoutés en fin de période et génèrent des intérêts à partir de la période suivante.
            </p>
          </div>
        </div>
      }
      vide={<EmptyState icon={TrendingUp} message="Renseignez le capital, le taux et la durée pour calculer les intérêts composés." />}
      barre={calc ? { libelle: 'Intérêts générés', valeur: <Montant valeur={fmt(calc.interest)} /> } : null}
      resultat={
        calc ? (
          <BlocResultat
            rappel={<>{fmt(numCapital)}&nbsp;FCFA à {tauxSaisiFr(numRate)} pendant {numYears.toLocaleString('fr-FR')}&nbsp;an{numYears > 1 ? 's' : ''}{hasContrib ? <>, plus {fmt(numContrib)}&nbsp;FCFA par versement</> : null}</>}
            libelle="Intérêts générés"
            valeur={<Montant valeur={fmt(calc.interest)} />}
            secondaires={[
              { libelle: 'Montant final', valeur: <Montant valeur={fmt(calc.total)} /> },
              hasContrib
                ? { libelle: 'Total investi', valeur: <Montant valeur={fmt(calc.totalInvested)} /> }
                : { libelle: 'Bonus vs intérêt simple', valeur: <Montant valeur={`+${fmt(calc.bonus)}`} /> },
            ]}
            parts={[
              { libelle: hasContrib ? 'Capital et versements' : 'Capital investi', valeur: calc.totalInvested },
              { libelle: 'Intérêts', valeur: calc.interest },
            ]}
          />
        ) : null
      }
      suite={
        calc ? (
          <div className="grid gap-6 lg:grid-cols-2 items-start">
            <GraphEvolution
              data={calc.schedule}
              title="Évolution du placement"
              capitalLabel="Valeur du placement"
              interestLabel="Intérêts cumulés"
            />
            <div className="space-y-6">
              <AutoAnalysis paragraphs={analysis} />
              <PdfDownloadButton
                hasResults={!!calc}
                options={{
                  title: 'Intérêt Composé',
                  lettre: lettreInteretsComposes({ capital: numCapital, taux: numRate, annees: numYears, parAn: compoundsPerYear, versement: hasContrib ? numContrib : 0, frequence: hasContrib ? contribFrequency : 0 }),
                  params: [
                    { label: 'Capital initial', value: `${fmt(numCapital)} FCFA` },
                    { label: 'Taux annuel', value: tauxSaisiFr(numRate) },
                    { label: 'Durée', value: `${numYears.toLocaleString('fr-FR')} an${numYears > 1 ? 's' : ''}` },
                    { label: 'Capitalisation', value: COMPOUNDS.find(c => c.value === compoundsPerYear)?.label || '' },
                    ...(hasContrib
                      ? [
                          { label: 'Versement périodique', value: `${fmt(numContrib)} FCFA` },
                          { label: 'Fréquence des versements', value: CONTRIB_FREQUENCIES.find(f => f.value === contribFrequency)?.label || '' },
                        ]
                      : []),
                  ],
                  results: [
                    { label: 'Intérêts générés', value: `${fmt(calc.interest)} FCFA` },
                    { label: 'Montant final', value: `${fmt(calc.total)} FCFA` },
                    ...(hasContrib
                      ? [
                          { label: 'Total des versements', value: `${fmt(calc.totalContributions)} FCFA` },
                          { label: 'Total investi', value: `${fmt(calc.totalInvested)} FCFA` },
                        ]
                      : [
                          { label: 'Intérêts simples (comparaison)', value: `${fmt(calc.simpleInterest)} FCFA` },
                          { label: 'Bonus capitalisation', value: `+${fmt(calc.bonus)} FCFA` },
                        ]),
                  ],
                  table: {
                    head: ['Année', 'Valeur du capital', 'Intérêts cumulés'],
                    body: calc.schedule.map((row) => [row.label, `${fmt(row.capitalRestant)} FCFA`, `${fmt(row.interetsCumules)} FCFA`]),
                  },
                }}
              />
            </div>
          </div>
        ) : null
      }
    />
  );
}
