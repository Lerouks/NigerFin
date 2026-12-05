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
import { Percent } from 'lucide-react';
import { ChampMolette } from './molette/ChampMolette';
import { CAPITAL, DUREE_ANS, TAUX } from './molette/echelles';
import { BlocResultat, MiseEnPageSimulateur, Montant } from './MiseEnPageSimulateur';
import { pourcentFr, tauxSaisiFr } from './format';
import { lettreInteretsSimples } from '@/components/pdf/lettre';

function fmt(n: number): string {
  return Math.round(n).toLocaleString('fr-FR');
}

export function InteretSimple() {
  // Valeurs d'exemple au départ, le résultat s'affiche tout de suite (choix de
  // Raouf du 05/12/2026 : « Rempli d'un exemple »). Ce sont les exemples d'avant.
  const [capital, setCapital] = useState<string>('1000000');
  const [rate, setRate] = useState<string>('5');
  const [years, setYears] = useState<string>('3');

  const numCapital = Number(capital) || 0;
  const numRate = Number(rate) || 0;
  const numYears = Number(years) || 0;
  const hasInput = numCapital > 0 && numRate > 0 && numYears > 0;

  const calc = useMemo(() => {
    if (!hasInput) return null;
    const interest = numCapital * (numRate / 100) * numYears;
    const total = numCapital + interest;
    const annualInterest = numCapital * (numRate / 100);

    // Evolution data per year
    const schedule: { label: string; capitalRestant: number; interetsCumules: number }[] = [];
    for (let y = 0; y <= numYears; y++) {
      schedule.push({
        label: `An ${y}`,
        capitalRestant: numCapital,
        interetsCumules: Math.round(numCapital * (numRate / 100) * y),
      });
    }

    return { interest, total, annualInterest, schedule };
  }, [hasInput, numCapital, numRate, numYears]);

  const analysis = useMemo(() => {
    if (!calc) return [];
    const lines: string[] = [];

    lines.push(
      `Pour un placement de ${fmt(numCapital)} FCFA à un taux d'intérêt simple de ${tauxSaisiFr(numRate)} sur ${numYears.toLocaleString('fr-FR')} an${numYears > 1 ? 's' : ''}, les intérêts générés s'élèvent à ${fmt(calc.interest)} FCFA.`
    );

    lines.push(
      `Le montant total récupéré à l'échéance sera de ${fmt(calc.total)} FCFA, soit un gain de ${pourcentFr((calc.interest / numCapital) * 100, 1)} sur le capital initial.`
    );

    if (numRate <= 3) {
      lines.push('Le taux est faible. Ce placement est conservateur et protège le capital, mais le rendement reste limité face à l\'inflation.');
    } else if (numRate <= 7) {
      lines.push('Le taux est dans la moyenne du marché. Ce placement offre un rendement correct avec un risque modéré.');
    } else {
      lines.push('Le taux est élevé. Vérifiez la fiabilité de l\'émetteur car un rendement supérieur implique généralement un risque plus important.');
    }

    lines.push(
      `Chaque année, le placement génère ${fmt(calc.annualInterest)} FCFA d'intérêts. Contrairement aux intérêts composés, ce montant reste constant.`
    );

    return lines;
  }, [calc, numCapital, numRate, numYears]);

  return (
    <MiseEnPageSimulateur
      long
      formulaire={
        <div className="bg-white border border-black/6 rounded-xl p-5 sm:p-6">
          <h2 className="text-[15px] font-semibold text-[#111] mb-5">
            Paramètres du placement
          </h2>
          <div className="space-y-7">
            <ChampMolette id="is-capital" libelle="Capital" echelle={CAPITAL} valeur={capital} surChange={setCapital} placeholder="1 000 000" />
            <ChampMolette id="is-taux" libelle="Taux annuel" echelle={TAUX} valeur={rate} surChange={setRate} placeholder="5" />
            <ChampMolette id="is-duree" libelle="Durée" echelle={DUREE_ANS} valeur={years} surChange={setYears} placeholder="3" />
          </div>
        </div>
      }
      vide={<EmptyState icon={Percent} message="Saisissez le capital, le taux et la durée pour voir les résultats." />}
      barre={calc ? { libelle: 'Intérêts gagnés', valeur: <Montant valeur={fmt(calc.interest)} /> } : null}
      resultat={
        calc ? (
          <BlocResultat
            rappel={<>{fmt(numCapital)}&nbsp;FCFA à {tauxSaisiFr(numRate)} sur {numYears.toLocaleString('fr-FR')}&nbsp;an{numYears > 1 ? 's' : ''}</>}
            libelle="Intérêts gagnés"
            valeur={<Montant valeur={fmt(calc.interest)} />}
            secondaires={[
              { libelle: 'Montant total', valeur: <Montant valeur={fmt(calc.total)} /> },
              { libelle: 'Intérêt annuel', valeur: <Montant valeur={fmt(calc.annualInterest)} /> },
            ]}
            parts={[
              { libelle: 'Capital initial', valeur: numCapital },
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
              capitalLabel="Capital initial"
              interestLabel="Intérêts cumulés"
            />
            <div className="space-y-6">
              <AutoAnalysis paragraphs={analysis} />
              <PdfDownloadButton
                hasResults={!!calc}
                options={{
                  title: 'Intérêt Simple',
                  lettre: lettreInteretsSimples({ capital: numCapital, taux: numRate, annees: numYears }),
                  params: [
                    { label: 'Capital initial', value: `${fmt(numCapital)} FCFA` },
                    { label: 'Taux annuel', value: tauxSaisiFr(numRate) },
                    { label: 'Durée', value: `${numYears.toLocaleString('fr-FR')} an${numYears > 1 ? 's' : ''}` },
                  ],
                  results: [
                    { label: 'Intérêts gagnés', value: `${fmt(calc.interest)} FCFA` },
                    { label: 'Montant total', value: `${fmt(calc.total)} FCFA` },
                    { label: 'Intérêt annuel', value: `${fmt(calc.annualInterest)} FCFA` },
                  ],
                  table: {
                    head: ['Année', 'Capital', 'Intérêts cumulés'],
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
