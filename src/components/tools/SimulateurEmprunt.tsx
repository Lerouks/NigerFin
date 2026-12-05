'use client';

import { useState, useMemo } from 'react';
import dynamic from 'next/dynamic';

// Perf H-1 : recharts (~80 KB) charge seulement quand l'utilisateur calcule
// pour la premiere fois.
const GraphEvolution = dynamic(
  () => import('./GraphEvolution').then((m) => m.GraphEvolution),
  { ssr: false },
);
import { AutoAnalysis } from './AutoAnalysis';
import { EmptyState } from './EmptyState';
import { PdfDownloadButton } from '@/components/PdfDownloadButton';
import { Calculator } from 'lucide-react';
import { ChampMolette } from './molette/ChampMolette';
import { DUREE_MOIS, MONTANT_EMPRUNT, TAUX } from './molette/echelles';
import { BlocResultat, MiseEnPageSimulateur, Montant } from './MiseEnPageSimulateur';
import { pourcentFr, tauxSaisiFr } from './format';
import { lettreEmprunt } from '@/components/pdf/lettre';

function fmt(n: number): string {
  return Math.round(n).toLocaleString('fr-FR');
}

export function SimulateurEmprunt() {
  // Valeurs d'exemple au départ, le résultat s'affiche tout de suite (choix de
  // Raouf du 05/12/2026 : « Rempli d'un exemple »). Ce sont les exemples d'avant.
  const [amount, setAmount] = useState<string>('5000000');
  const [rate, setRate] = useState<string>('8');
  const [duration, setDuration] = useState<string>('24');

  const numAmount = Number(amount) || 0;
  const numRate = Number(rate) || 0;
  const numDuration = Number(duration) || 0;
  const hasInput = numAmount > 0 && numRate > 0 && numDuration > 0;

  const calc = useMemo(() => {
    if (!hasInput) return null;
    const monthlyRate = numRate / 100 / 12;
    const monthly = monthlyRate > 0
      ? (numAmount * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -numDuration))
      : numAmount / numDuration;
    const totalCost = monthly * numDuration;
    const totalInterest = totalCost - numAmount;

    // Amortization schedule for chart
    const schedule: { label: string; capitalRestant: number; interetsCumules: number }[] = [];
    const remaining = numAmount;
    const step = Math.max(1, Math.floor(numDuration / 12));
    for (let m = 0; m <= numDuration; m += step) {
      if (m === 0) {
        schedule.push({ label: 'M0', capitalRestant: remaining, interetsCumules: 0 });
        continue;
      }
      // Calculate remaining after m months
      let rem = numAmount;
      let cumInt = 0;
      for (let i = 0; i < m; i++) {
        const intPayment = rem * monthlyRate;
        const principalPayment = monthly - intPayment;
        rem -= principalPayment;
        cumInt += intPayment;
      }
      schedule.push({
        label: `M${m}`,
        capitalRestant: Math.max(0, Math.round(rem)),
        interetsCumules: Math.round(cumInt),
      });
    }
    // Ensure last month is included
    if (schedule[schedule.length - 1]?.label !== `M${numDuration}`) {
      schedule.push({
        label: `M${numDuration}`,
        capitalRestant: 0,
        interetsCumules: Math.round(totalInterest),
      });
    }

    return { monthly, totalCost, totalInterest, schedule };
  }, [hasInput, numAmount, numRate, numDuration]);

  const analysis = useMemo(() => {
    if (!calc) return [];
    const years = numDuration / 12;
    const lines: string[] = [];

    lines.push(
      `Pour un emprunt de ${fmt(numAmount)} FCFA sur ${years < 1 ? `${numDuration} mois` : `${years.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} an${years > 1 ? 's' : ''}`} à un taux de ${tauxSaisiFr(numRate)}, la mensualité estimée est de ${fmt(calc.monthly)} FCFA.`
    );

    const interestRatio = (calc.totalInterest / calc.totalCost) * 100;
    lines.push(
      `Sur la durée totale, les intérêts représentent ${pourcentFr(interestRatio, 1)} du coût du crédit, soit ${fmt(calc.totalInterest)} FCFA.`
    );

    // Rate interpretation
    if (numRate <= 5) {
      lines.push('Le taux appliqué est faible, ce qui est favorable pour l\'emprunteur. Les conditions de ce prêt sont avantageuses.');
    } else if (numRate <= 10) {
      lines.push('Le taux appliqué est dans la moyenne du marché. Comparez plusieurs offres pour optimiser le coût total.');
    } else {
      lines.push('Le taux appliqué est élevé. Envisagez de négocier avec votre banque ou de raccourcir la durée pour réduire le coût total des intérêts.');
    }

    // Duration interpretation
    if (numDuration <= 12) {
      lines.push('La durée courte limite le coût total des intérêts mais entraîne des mensualités plus élevées.');
    } else if (numDuration <= 60) {
      lines.push('La durée est modérée, offrant un bon équilibre entre mensualité et coût total.');
    } else {
      lines.push('La durée longue réduit la mensualité mais augmente significativement le coût total des intérêts. Réduire la durée du prêt diminuerait le coût total mais augmenterait la mensualité.');
    }

    return lines;
  }, [calc, numAmount, numRate, numDuration]);

  return (
    <MiseEnPageSimulateur
      long
      formulaire={
        <div className="bg-white border border-black/6 rounded-xl p-5 sm:p-6">
          <h2 className="text-[15px] font-semibold text-[#111] mb-5">
            Paramètres de l&apos;emprunt
          </h2>
          <div className="space-y-7">
            <ChampMolette id="emprunt-montant" libelle="Montant" echelle={MONTANT_EMPRUNT} valeur={amount} surChange={setAmount} placeholder="5 000 000" />
            <ChampMolette id="emprunt-taux" libelle="Taux annuel" echelle={TAUX} valeur={rate} surChange={setRate} placeholder="8" />
            <ChampMolette id="emprunt-duree" libelle="Durée" echelle={DUREE_MOIS} valeur={duration} surChange={setDuration} placeholder="24" />
          </div>
        </div>
      }
      vide={<EmptyState icon={Calculator} />}
      barre={calc ? { libelle: 'Mensualité', valeur: <Montant valeur={fmt(calc.monthly)} /> } : null}
      resultat={
        calc ? (
          <BlocResultat
            rappel={<>{fmt(numAmount)}&nbsp;FCFA à {tauxSaisiFr(numRate)} sur {numDuration}&nbsp;mois</>}
            libelle="Mensualité"
            valeur={<Montant valeur={fmt(calc.monthly)} />}
            secondaires={[
              { libelle: 'Coût total du crédit', valeur: <Montant valeur={fmt(calc.totalCost)} /> },
              { libelle: 'Total des intérêts', valeur: <Montant valeur={fmt(calc.totalInterest)} /> },
            ]}
            parts={[
              { libelle: 'Capital', valeur: numAmount },
              { libelle: 'Intérêts', valeur: calc.totalInterest },
            ]}
          />
        ) : null
      }
      suite={
        calc ? (
          <div className="grid gap-6 lg:grid-cols-2 items-start">
            <GraphEvolution data={calc.schedule} />
            <div className="space-y-6">
              <AutoAnalysis paragraphs={analysis} />
              <PdfDownloadButton
                hasResults={!!calc}
                options={{
                  title: "Simulateur d'Emprunt",
                  lettre: lettreEmprunt({ capital: numAmount, taux: numRate, mois: numDuration }),
                  params: [
                    { label: 'Montant emprunté', value: `${fmt(numAmount)} FCFA` },
                    { label: 'Taux annuel', value: tauxSaisiFr(numRate) },
                    { label: 'Durée', value: `${numDuration} mois` },
                  ],
                  results: [
                    { label: 'Mensualité estimée', value: `${fmt(calc.monthly)} FCFA` },
                    { label: 'Coût total du crédit', value: `${fmt(calc.totalCost)} FCFA` },
                    { label: 'Total des intérêts', value: `${fmt(calc.totalInterest)} FCFA` },
                  ],
                  table: {
                    head: ['Mois', 'Capital restant', 'Intérêts cumulés'],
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
