'use client';

import { useState, useMemo } from 'react';
import { Wallet } from 'lucide-react';

import { AutoAnalysis } from './AutoAnalysis';
import { EmptyState } from './EmptyState';
import { PdfDownloadButton } from '@/components/PdfDownloadButton';
import { ChampMolette } from './molette/ChampMolette';
import { MONTANT_MENSUEL, PERSONNES } from './molette/echelles';
import { BlocResultat, MiseEnPageSimulateur, Montant } from './MiseEnPageSimulateur';
import { ESPACE_FINE, pourcentFr } from './format';
import { guillemets, ponctuationFr } from '@/lib/typographie-fr';
import { lettreBudget } from '@/components/pdf/lettre';

function fmt(n: number): string {
  return Math.round(n).toLocaleString('fr-FR');
}

/**
 * Benchmarks indicatifs pour un foyer nigérien moyen, calibrés sur les
 * études de l'INS Niger, de la BCEAO et d'observations terrain. Ces
 * fourchettes servent de repère pour les recommandations : elles ne
 * constituent pas une norme rigide.
 */
const BENCHMARKS = {
  alimentation: { min: 35, max: 50, label: 'Alimentation' },
  logement: { min: 15, max: 25, label: 'Logement' },
  transport: { min: 8, max: 15, label: 'Transport' },
  scolarite: { min: 5, max: 15, label: 'Scolarité' },
  sante: { min: 5, max: 10, label: 'Santé' },
  autres: { min: 5, max: 12, label: 'Autres' },
  epargne: { min: 10, max: Infinity, label: 'Épargne' },
} as const;

type Category = keyof typeof BENCHMARKS;

const EXPENSE_CATEGORIES: { key: Exclude<Category, 'epargne'>; label: string; placeholder: string; hint: string }[] = [
  { key: 'alimentation', label: 'Alimentation', placeholder: 'Ex: 80 000', hint: 'Marché, boutique, restauration' },
  { key: 'logement', label: 'Logement', placeholder: 'Ex: 50 000', hint: 'Loyer, eau, électricité' },
  { key: 'transport', label: 'Transport', placeholder: 'Ex: 25 000', hint: 'Carburant, taxi, moto, bus' },
  { key: 'scolarite', label: 'Scolarité', placeholder: 'Ex: 30 000', hint: 'Frais de scolarité, fournitures, uniformes' },
  { key: 'sante', label: 'Santé', placeholder: 'Ex: 15 000', hint: 'Consultations, médicaments, mutuelle' },
  { key: 'autres', label: 'Autres dépenses', placeholder: 'Ex: 20 000', hint: 'Habillement, loisirs, imprévus' },
];

export function BudgetFamilial() {
  // Valeurs d'exemple au départ, le résultat s'affiche tout de suite (choix du
  // propriétaire du 05/12/2026 : « Rempli d'un exemple »). Ce sont les exemples d'avant.
  const [revenus, setRevenus] = useState<string>('250000');
  const [foyerSize, setFoyerSize] = useState<string>('5');
  const [expenses, setExpenses] = useState<Record<Exclude<Category, 'epargne'>, string>>({
    alimentation: '80000',
    logement: '50000',
    transport: '25000',
    scolarite: '30000',
    sante: '15000',
    autres: '20000',
  });

  const numRevenus = Number(revenus) || 0;
  const numFoyer = Number(foyerSize) || 0;
  const numExpenses = useMemo(() => ({
    alimentation: Number(expenses.alimentation) || 0,
    logement: Number(expenses.logement) || 0,
    transport: Number(expenses.transport) || 0,
    scolarite: Number(expenses.scolarite) || 0,
    sante: Number(expenses.sante) || 0,
    autres: Number(expenses.autres) || 0,
  }), [expenses]);

  const hasInput = numRevenus > 0 && Object.values(numExpenses).some((v) => v > 0);

  const calc = useMemo(() => {
    if (!hasInput) return null;

    const totalDepenses = Object.values(numExpenses).reduce((sum, v) => sum + v, 0);
    const reste = numRevenus - totalDepenses;
    const tauxEpargne = numRevenus > 0 ? (reste / numRevenus) * 100 : 0;

    // Compute share of each category as % of income
    const shares: Record<Exclude<Category, 'epargne'>, number> = {
      alimentation: (numExpenses.alimentation / numRevenus) * 100,
      logement: (numExpenses.logement / numRevenus) * 100,
      transport: (numExpenses.transport / numRevenus) * 100,
      scolarite: (numExpenses.scolarite / numRevenus) * 100,
      sante: (numExpenses.sante / numRevenus) * 100,
      autres: (numExpenses.autres / numRevenus) * 100,
    };

    const perPersonDaily = numFoyer > 0 ? totalDepenses / numFoyer / 30 : null;

    return { totalDepenses, reste, tauxEpargne, shares, perPersonDaily };
  }, [hasInput, numRevenus, numFoyer, numExpenses]);

  const recommendations = useMemo(() => {
    if (!calc) return [];
    const recs: string[] = [];
    const { shares, reste, tauxEpargne } = calc;

    // ─── Balance générale ───
    if (reste < 0) {
      recs.push(
        `Votre budget est en déficit de ${fmt(Math.abs(reste))} FCFA par mois. C’est le signal le plus important : vos dépenses dépassent vos revenus. Identifiez dès ce mois-ci 2 postes à réduire rapidement (souvent alimentation et transport) avant de creuser un endettement.`,
      );
    } else if (tauxEpargne < BENCHMARKS.epargne.min) {
      recs.push(
        `Vous épargnez seulement ${pourcentFr(tauxEpargne, 1)} de vos revenus (${fmt(reste)} FCFA). L’objectif raisonnable au Niger est de 10${ESPACE_FINE}% minimum. Mettez en place un virement automatique de ce montant en début de mois vers un compte d’épargne séparé. On n’épargne pas ce qui reste, on dépense ce qui reste après avoir épargné.`,
      );
    } else {
      recs.push(
        `Votre taux d’épargne de ${pourcentFr(tauxEpargne, 1)} est sain et supérieur à la moyenne nationale. Maintenez cette discipline et envisagez de diversifier cette épargne : compte épargne bancaire, livret BCEAO, placement SGBS/BRVM pour le long terme.`,
      );
    }

    // ─── Alimentation ───
    if (shares.alimentation > BENCHMARKS.alimentation.max) {
      recs.push(
        `Le poste alimentation représente ${pourcentFr(shares.alimentation, 0)} de vos revenus, c’est nettement au-dessus de la fourchette saine (${BENCHMARKS.alimentation.min}-${BENCHMARKS.alimentation.max}${ESPACE_FINE}%). Pour réduire : privilégier les marchés de gros (Katako, Grand Marché) en début de mois pour les denrées non périssables (riz, mil, huile), cuisiner en grandes quantités, limiter la restauration à l’extérieur, acheter les produits de saison plutôt que les importations.`,
      );
    } else if (shares.alimentation < BENCHMARKS.alimentation.min && shares.alimentation > 0) {
      recs.push(
        `Votre budget alimentation (${pourcentFr(shares.alimentation, 0)}) semble modéré. Vérifiez que cela ne se fait pas au détriment de la qualité nutritionnelle du foyer, particulièrement en protéines et en légumes frais.`,
      );
    }

    // ─── Logement ───
    if (shares.logement > BENCHMARKS.logement.max) {
      recs.push(
        `Votre logement absorbe ${pourcentFr(shares.logement, 0)} de vos revenus, au-dessus des ${BENCHMARKS.logement.max}${ESPACE_FINE}% recommandés. Options à envisager : négocier le loyer à l’échéance du bail, colocation si célibataire ou jeune foyer, déménagement dans un quartier équivalent mais moins demandé. Pensez aussi aux économies sur l’eau et l’électricité (ampoules LED, gestion de la climatisation).`,
      );
    }

    // ─── Transport ───
    if (shares.transport > BENCHMARKS.transport.max) {
      recs.push(
        `Les dépenses de transport atteignent ${pourcentFr(shares.transport, 0)} de vos revenus. Pistes concrètes : privilégier la moto-taxi (kabou-kabou) pour les courts trajets, regrouper les déplacements, envisager le covoiturage avec des collègues, ou investir dans un deux-roues personnel si les trajets quotidiens le justifient (rentabilité en 8-18 mois typiquement).`,
      );
    }

    // ─── Scolarité ───
    if (shares.scolarite > BENCHMARKS.scolarite.max) {
      recs.push(
        `Les frais de scolarité représentent ${pourcentFr(shares.scolarite, 0)} de votre budget. Si vous avez plusieurs enfants, étudiez les bourses offertes par les établissements et les aides du Ministère de l’Éducation. Les écoles publiques performantes restent une alternative crédible. Anticipez aussi l’achat des fournitures en juillet-août (prix plus bas qu’à la rentrée).`,
      );
    }

    // ─── Santé ───
    if (shares.sante > BENCHMARKS.sante.max) {
      recs.push(
        `Votre budget santé (${pourcentFr(shares.sante, 0)}) est élevé. Envisagez sérieusement une mutuelle santé (AMAMI, SONAR-Vie) qui transforme des dépenses imprévisibles en une cotisation fixe. Pour les soins courants, les Centres de Santé Intégrés (CSI) publics restent la première ligne à privilégier avant les cliniques privées. Constituez aussi un fonds d’urgence santé de 3 mois de dépenses moyennes.`,
      );
    } else if (shares.sante === 0) {
      recs.push(
        `Vous n’avez déclaré aucune dépense de santé. Attention à bien provisionner un budget santé même si vous êtes en bonne santé : les imprévus médicaux sont la première cause de fragilisation budgétaire au Niger. Une enveloppe mensuelle de 5 à 8${ESPACE_FINE}% du revenu est prudente.`,
      );
    }

    // ─── Autres ───
    if (shares.autres > BENCHMARKS.autres.max) {
      recs.push(
        `Le poste ${guillemets('autres dépenses')} (${pourcentFr(shares.autres, 0)}) est significatif et mal identifié. Pendant un mois, notez chaque dépense de cette catégorie dans un carnet ou une appli : vous découvrirez souvent 2-3 postes cachés (abonnements, achats impulsifs, contributions familiales) qu’on peut optimiser sans sacrifice ressenti.`,
      );
    }

    // ─── Conseils universels ───
    recs.push(
      `Principe du ${guillemets('6 enveloppes')} adapté au contexte nigérien : divisez vos revenus en 6 enveloppes dès le jour de paiement. Nécessités (55${ESPACE_FINE}%), épargne long terme (10${ESPACE_FINE}%), éducation/santé (10${ESPACE_FINE}%), loisirs/famille (10${ESPACE_FINE}%), imprévus (10${ESPACE_FINE}%), dons/tontines (5${ESPACE_FINE}%). Cette discipline simple évite 80${ESPACE_FINE}% des dépassements.`,
    );

    if (numFoyer >= 5) {
      recs.push(
        `Avec un foyer de ${numFoyer} personnes, les achats groupés deviennent très rentables : riz, mil, huile, savon. Un achat trimestriel en gros (Katako, Aouta) peut réduire votre budget alimentation de 15 à 25${ESPACE_FINE}% par rapport aux achats quotidiens au détail.`,
      );
    }

    return recs;
  }, [calc, numFoyer]);

  const analysis = useMemo(() => {
    if (!calc) return [];
    const lines: string[] = [];

    lines.push(
      `Sur un revenu mensuel de ${fmt(numRevenus)} FCFA, vos dépenses totales s’élèvent à ${fmt(calc.totalDepenses)} FCFA, soit ${pourcentFr((calc.totalDepenses / numRevenus) * 100, 1)} de vos revenus.`,
    );

    if (calc.reste >= 0) {
      lines.push(
        `Il vous reste ${fmt(calc.reste)} FCFA par mois, soit un taux d’épargne potentielle de ${pourcentFr(calc.tauxEpargne, 1)}.`,
      );
    } else {
      lines.push(
        `Votre budget est en déficit de ${fmt(Math.abs(calc.reste))} FCFA. Une action corrective immédiate est recommandée.`,
      );
    }

    if (calc.perPersonDaily !== null) {
      lines.push(
        `Budget quotidien par personne dans le foyer : environ ${fmt(calc.perPersonDaily)} FCFA/jour.`,
      );
    }

    return lines;
  }, [calc, numRevenus]);


  return (
    <MiseEnPageSimulateur
      long
      formulaire={
        <>
          {/* Deux molettes par rangée quand la carte est large (iPad en hauteur), une sinon. */}
          <div className="@container bg-white border border-black/6 rounded-xl p-5 sm:p-6">
            <h2 className="text-[15px] font-semibold text-[#111] mb-5">
              Revenus du foyer
            </h2>
            <div className="grid grid-cols-1 gap-7 @[38rem]:grid-cols-2 @[38rem]:gap-x-6">
              <ChampMolette id="bf-revenus" libelle="Revenu mensuel net" aide="Cumulé si plusieurs revenus dans le foyer." echelle={MONTANT_MENSUEL} valeur={revenus} surChange={setRevenus} placeholder="250 000" />
              <ChampMolette id="bf-foyer" libelle="Taille du foyer" aide="Adultes et enfants à charge." echelle={PERSONNES} valeur={foyerSize} surChange={setFoyerSize} placeholder="5" />
            </div>
          </div>

          <div className="@container bg-white border border-black/6 rounded-xl p-5 sm:p-6">
            <h3 className="text-[15px] font-semibold text-[#111] mb-5">
              Dépenses mensuelles par poste
            </h3>
            <div className="grid grid-cols-1 gap-7 @[38rem]:grid-cols-2 @[38rem]:gap-x-6">
              {EXPENSE_CATEGORIES.map((cat) => (
                <ChampMolette
                  key={cat.key}
                  id={`bf-${cat.key}`}
                  libelle={cat.label}
                  aide={cat.hint}
                  echelle={MONTANT_MENSUEL}
                  valeur={expenses[cat.key]}
                  surChange={(brute) => setExpenses((prev) => ({ ...prev, [cat.key]: brute }))}
                  placeholder={cat.placeholder.replace(/^Ex\s*:\s*/, '')}
                />
              ))}
            </div>
          </div>
        </>
      }
      barre={calc ? { libelle: 'Total dépenses', valeur: <Montant valeur={fmt(calc.totalDepenses)} /> } : null}
      vide={
        <EmptyState
          icon={Wallet}
          message="Renseignez vos revenus et au moins une dépense pour obtenir une analyse et des recommandations personnalisées."
        />
      }
      resultat={
        calc ? (
          <BlocResultat
            rappel={<>Revenu mensuel&nbsp;: {fmt(numRevenus)}&nbsp;FCFA{numFoyer > 0 ? <>, foyer de {numFoyer}&nbsp;personne{numFoyer > 1 ? 's' : ''}</> : null}</>}
            libelle="Total dépenses"
            valeur={<Montant valeur={fmt(calc.totalDepenses)} />}
            secondaires={[
              {
                libelle: calc.reste >= 0 ? 'Reste à épargner' : 'Déficit',
                valeur: <Montant valeur={`${calc.reste >= 0 ? '+' : ''}${fmt(calc.reste)}`} />,
              },
              { libelle: 'Taux d’épargne', valeur: pourcentFr(calc.tauxEpargne, 1) },
            ]}
            parts={[
              { libelle: 'Dépenses', valeur: calc.totalDepenses },
              { libelle: 'Reste à épargner', valeur: Math.max(calc.reste, 0) },
            ]}
          />
        ) : null
      }
      suite={
        calc ? (
          <>
            <div className="grid gap-6 lg:grid-cols-2 items-start">
              <div className="bg-white border border-black/6 rounded-xl p-6">
                <h3 className="text-[15px] font-semibold text-[#111] mb-4">
                  Répartition par poste (% des revenus)
                </h3>
                <div className="space-y-3">
                  {EXPENSE_CATEGORIES.map((cat) => {
                    const share = calc.shares[cat.key];
                    const benchmark = BENCHMARKS[cat.key];
                    const isHigh = share > benchmark.max;
                    // Charte NFI : noir, gris, argent, sans vert ni rouge. La zone
                    // grise du rail marque le repère : on voit si la barre s'arrête
                    // avant, dedans ou au-delà ; au-delà, la barre passe au noir.
                    const finRepere = benchmark.max === Infinity ? 100 : Math.min(benchmark.max, 100);
                    return (
                      <div key={cat.key}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[13px] text-gray-700">{cat.label}</span>
                          <span className="text-[13px] font-semibold text-[#111] tabular-nums">
                            {pourcentFr(share, 1)}
                          </span>
                        </div>
                        <div className="relative h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className="absolute inset-y-0 bg-gray-300"
                            style={{ left: `${benchmark.min}%`, width: `${Math.max(finRepere - benchmark.min, 0)}%` }}
                            aria-hidden="true"
                          />
                          <div
                            className={`relative h-full rounded-full ${isHigh ? 'bg-[#111]' : 'bg-[#8a8e95]'}`}
                            style={{ width: `${Math.min(share, 100)}%` }}
                          />
                        </div>
                        <p className="text-[12px] text-gray-600 mt-1">
                          Repère : {benchmark.min}-{benchmark.max === Infinity ? '∞' : benchmark.max}{ESPACE_FINE}%
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
              <AutoAnalysis paragraphs={analysis} />
            </div>

          <div className="bg-background border border-black/6 rounded-xl p-6">
            <h3 className="text-[15px] font-semibold text-[#111] mb-4">
              Recommandations personnalisées ({recommendations.length})
            </h3>
            <ul className="space-y-3">
              {recommendations.map((rec, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="shrink-0 w-5 h-5 rounded-full bg-[#111] text-white text-[12px] font-bold flex items-center justify-center mt-0.5">
                    {i + 1}
                  </span>
                  <p className="text-[13px] text-gray-700 leading-relaxed">{ponctuationFr(rec)}</p>
                </li>
              ))}
            </ul>
          </div>

          <PdfDownloadButton
            hasResults={!!calc}
            options={() => ({
              title: 'Simulation de Budget Familial',
              lettre: lettreBudget({ revenus: numRevenus, depenses: calc.totalDepenses, parts: calc.shares, reperes: BENCHMARKS, parPersonneParJour: calc.perPersonDaily }),
              params: [
                { label: 'Revenu mensuel net', value: `${fmt(numRevenus)} FCFA` },
                { label: 'Taille du foyer', value: numFoyer > 0 ? `${numFoyer} personnes` : 'Non renseigné' },
                { label: 'Alimentation', value: `${fmt(numExpenses.alimentation)} FCFA` },
                { label: 'Logement', value: `${fmt(numExpenses.logement)} FCFA` },
                { label: 'Transport', value: `${fmt(numExpenses.transport)} FCFA` },
                { label: 'Scolarité', value: `${fmt(numExpenses.scolarite)} FCFA` },
                { label: 'Santé', value: `${fmt(numExpenses.sante)} FCFA` },
                { label: 'Autres dépenses', value: `${fmt(numExpenses.autres)} FCFA` },
              ],
              results: [
                { label: 'Total des dépenses', value: `${fmt(calc.totalDepenses)} FCFA` },
                {
                  label: calc.reste >= 0 ? 'Reste à épargner' : 'Déficit mensuel',
                  value: `${fmt(Math.abs(calc.reste))} FCFA`,
                },
                { label: 'Taux d’épargne', value: pourcentFr(calc.tauxEpargne, 1) },
                ...(calc.perPersonDaily !== null
                  ? [{ label: 'Dépense par personne et par jour', value: `${fmt(calc.perPersonDaily)} FCFA` }]
                  : []),
              ],
              table: {
                head: ['Poste', 'Montant', 'Part du revenu', 'Fourchette de repère'],
                body: EXPENSE_CATEGORIES.map((cat) => {
                  const benchmark = BENCHMARKS[cat.key];
                  return [
                    cat.label,
                    `${fmt(numExpenses[cat.key])} FCFA`,
                    pourcentFr(calc.shares[cat.key], 0),
                    `${benchmark.min}-${benchmark.max === Infinity ? '∞' : benchmark.max}${ESPACE_FINE}%`,
                  ];
                }),
              },
              recommendations,
            })}
          />
          </>
        ) : null
      }
    />
  );
}
