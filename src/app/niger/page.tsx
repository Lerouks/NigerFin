import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { SITE_URL } from '@/lib/config';
import { getStrategicEnterprises } from '@/lib/strategic-enterprises';
import { getArticlesByCategory } from '@/lib/articles';
import { ArticleCard } from '@/components/ArticleCard';
import { nombreFr, paragrapheFr } from '@/lib/typographie-fr';
import { souder } from '@/lib/soudure-lignes';
import { Bloc, GRIS, Gras, Grille, Reperes, fr, type Repere, type Segment } from '@/components/niger/CentFrancs';
import { LIGNE_ENTREPRISE, logoEntreprise } from '@/data/entreprises-niger';
import { getCours, lienDeLecon, type Cours } from '@/lib/apprendre/donnees';
import {
  ANNEES,
  DETTE_PUBLIQUE,
  PETROLE_EXPORTATIONS,
  PIB_MILLIARDS,
  SECTEURS_PIB,
  SOURCES_CHIFFRES,
  evolution,
  villeDuSiege,
  type CleEvolution,
} from '@/data/niger-chiffres';

/**
 * Page Niger, « Cent francs » (choisie par Raouf le 05/12/2026 parmi trois
 * idées) : toute l'économie du pays ramenée à 100 francs. Une grille de 100
 * carrés par chiffre, un carré vaut un franc ; puis les entreprises qui
 * comptent et les articles. Les chiffres vivent dans src/data/niger-chiffres.ts,
 * les pièces dans src/components/niger/CentFrancs.tsx.
 */

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Niger : chiffres clés et entreprises',
  description:
    'Les chiffres officiels de l’économie du Niger, chacun avec sa source et sa date, et les entreprises qui pèsent dans le pays.',
  alternates: { canonical: `${SITE_URL}/niger` },
  openGraph: {
    title: 'Niger : chiffres clés et entreprises',
    description: 'Les chiffres officiels de l’économie du Niger et ses entreprises stratégiques.',
    url: `${SITE_URL}/niger`,
    type: 'website',
  },
};

const NB = ' ';
const MOINS = '−';

/** Les entreprises visibles (cache d'une heure, vidé quand l'admin les modifie). */
async function getEntreprises() {
  const toutes = await getStrategicEnterprises();
  return toutes
    .filter((e) => e.slug && e.name)
    .map((e) => ({
      nom: e.name,
      slug: e.slug!,
      ville: villeDuSiege(e.headquarters),
      annee: e.founded_year ?? null,
      ligne: LIGNE_ENTREPRISE[e.slug!] ?? null,
      logo: logoEntreprise(e.slug!, e.logo_url),
    }));
}

/**
 * Ce que deviennent 100 francs : la part en plus ouvre un onzième rang, la part
 * perdue reste en pointillé. Sert à la croissance et aux prix, dans les deux sens.
 */
function centDevenus(
  variation: number,
  couleurs: { base: string; enPlus: string },
  libelles: { avant: string; apres: string; plus: string; moins: string },
) {
  const total = 100 + variation;
  if (variation >= 0) {
    const segments: Segment[] = [
      { de: 0, a: 100, couleur: couleurs.base },
      { de: 100, a: total, couleur: couleurs.enPlus },
    ];
    const reperes: Repere[] = [
      { forme: 'case', couleur: couleurs.base, texte: `${libelles.avant}${NB}: 100` },
      { forme: 'case', couleur: couleurs.enPlus, texte: `${libelles.plus}${NB}: ${fr(variation)}` },
    ];
    return { segments, reperes, retireDe: undefined };
  }
  const segments: Segment[] = [{ de: 0, a: total, couleur: couleurs.base }];
  const reperes: Repere[] = [
    { forme: 'case', couleur: couleurs.base, texte: `${libelles.apres}${NB}: ${fr(total)}` },
    { forme: 'pointille', texte: `${libelles.moins}${NB}: ${fr(-variation)}` },
  ];
  return { segments, reperes, retireDe: total };
}

export default async function NigerPage() {
  const [entreprises, { articles }, coursOuverts] = await Promise.all([
    getEntreprises(),
    // Tous les articles Niger, ceux sur les entreprises compris (rangés dans
    // Niger le 01/12/2026, choix de Raouf).
    getArticlesByCategory('niger', 1, 24),
    // Les leçons publiées d'Apprendre : le « i » d'un chiffre n'y mène que si
    // sa leçon est en ligne. Sans réponse de la base, la page s'affiche sans.
    getCours().catch((): Cours[] => []),
  ]);
  const lecon = (cle: CleEvolution) => {
    const ev = evolution(cle);
    return { lien: lienDeLecon(coursOuverts, ev.lecon.cours, ev.lecon.lecon), sujet: ev.lecon.sujet };
  };

  const { avant, apres } = ANNEES;
  const croissance = evolution('croissance');
  const inflation = evolution('inflation');
  const couverture = evolution('couverture');
  const deficit = evolution('deficit');
  const [agri, services, mines] = SECTEURS_PIB;
  const bornes = [0, agri!.part, agri!.part + services!.part, 100];
  const teintes = [GRIS.fonce, GRIS.moyen, GRIS.clair];
  const grilleCroissance = centDevenus(
    croissance.valeur,
    { base: GRIS.clair, enPlus: GRIS.fonce },
    { avant: String(avant), apres: String(apres), plus: `En plus en ${apres}`, moins: 'En moins' },
  );
  const grillePrix = centDevenus(
    inflation.valeur,
    { base: GRIS.fonce, enPlus: GRIS.moyen },
    { avant: `Prix en ${avant}`, apres: `Prix en ${apres}`, plus: 'Hausse', moins: 'Baisse' },
  );
  const signe = (v: number) => (v < 0 ? MOINS : '');

  return (
    <div className="bg-background">
      {/* Ouverture : le pays, sa richesse, et l'unité de toute la page. */}
      <section className="mx-auto max-w-3xl px-5 pb-6 pt-12 text-center sm:pt-16">
        <h1 className="text-[34px] font-extrabold leading-none tracking-[-0.03em] text-[#111] sm:text-[42px]">Niger</h1>
        <p className="mt-10 text-[14px] text-gray-500 sm:mt-12">Richesse produite en{NB}{apres}</p>
        <p className="mt-3 text-[64px] font-black leading-[0.9] tracking-[-0.05em] text-[#111] sm:text-[96px] lg:text-[112px]">
          {nombreFr(PIB_MILLIARDS)}
        </p>
        <p className="mt-3 text-[17px] text-gray-700 sm:text-[19px]">milliards de francs CFA</p>
        <p className="mx-auto mt-10 max-w-[26ch] text-[21px] leading-[1.45] text-[#2b2e33] sm:text-[24px]">
          Ramenons-la à{NB}100{NB}francs. Chaque{NB}
          <span
            className="inline-block h-[0.78em] w-[0.78em] translate-y-[0.06em] rounded-[3px]"
            style={{ background: GRIS.fonce }}
            aria-hidden="true"
          />
          <span className="sr-only">carré</span>
          {NB}vaut{NB}un{NB}franc.
        </p>
      </section>

      {/* Le grand bloc : ce que produit le pays. */}
      <section className="mx-auto max-w-3xl px-5 pb-16 pt-10 text-center sm:pb-20">
        <p className="text-[14px] text-gray-600">Ce que produit le pays</p>
        <p className="mx-auto mt-4 max-w-[27ch] text-balance text-[21px] leading-[1.45] text-[#2b2e33] sm:text-[24px]">
          <Gras texte={`Sur **100 francs** de richesse, **${fr(agri!.part)}** viennent de l’agriculture et de l’élevage réunis.`} />
        </p>
        <div className="mt-8">
          <Grille
            grande
            description={SECTEURS_PIB.map((s) => `${s.libelle} ${fr(s.part)} francs sur 100`).join(', ')}
            segments={SECTEURS_PIB.map((_, i) => ({ de: bornes[i]!, a: bornes[i + 1]!, couleur: teintes[i]! }))}
          />
        </div>
        <Reperes
          items={SECTEURS_PIB.map((s, i) => ({ forme: 'case' as const, couleur: teintes[i]!, texte: `${s.libelle}${NB}: ${fr(s.part)}` }))}
        />
        <p className="sr-only">{`${services!.libelle} ${fr(services!.part)}, ${mines!.libelle} ${fr(mines!.part)}`}</p>
      </section>

      {/* Les six autres chiffres, deux par deux : l'activité, le commerce, l'État. */}
      <section className="border-y border-black/[0.07] bg-white">
        <div className="mx-auto grid max-w-5xl gap-x-16 gap-y-20 px-5 py-16 sm:py-20 md:grid-cols-2">
          <Bloc
            libelle={`Croissance ${apres}`}
            valeur={`${signe(croissance.valeur)}${fr(Math.abs(croissance.valeur))}${NB}%`}
            lecon={lecon('croissance')}
            phrase={`Pour **100 francs** produits en ${avant}, le pays a produit **${fr(100 + croissance.valeur)} francs** en ${apres}.`}
            apres={`En ${avant}, la croissance était de ${signe(croissance.valeurAvant)}${fr(Math.abs(croissance.valeurAvant))} %.`}
          >
            <Grille
              description={`100 francs en ${avant}, ${fr(100 + croissance.valeur)} en ${apres}`}
              segments={grilleCroissance.segments}
              retireDe={grilleCroissance.retireDe}
            />
            <Reperes items={grilleCroissance.reperes} />
          </Bloc>

          <Bloc
            libelle={`Inflation ${apres}`}
            valeur={`${signe(inflation.valeur)}${fr(Math.abs(inflation.valeur))}${NB}%`}
            lecon={lecon('inflation')}
            phrase={`En moyenne, ce qui coûtait **100 francs** en ${avant} en coûtait **${fr(100 + inflation.valeur)}** en ${apres}.`}
            apres={`En ${avant}, les prix avaient ${inflation.valeurAvant < 0 ? 'baissé' : 'monté'} de ${fr(Math.abs(inflation.valeurAvant))} %.`}
          >
            <Grille
              description={`Ce qui coûtait 100 francs en ${avant} en coûtait ${fr(100 + inflation.valeur)} en ${apres}`}
              segments={grillePrix.segments}
              retireDe={grillePrix.retireDe}
            />
            <Reperes items={grillePrix.reperes} />
          </Bloc>

          <Bloc
            libelle="Pétrole brut"
            valeur={`${PETROLE_EXPORTATIONS}${NB}% des exportations`}
            phrase={`Sur **100 francs** vendus à l’étranger, **${PETROLE_EXPORTATIONS}** viennent du pétrole.`}
            apres={`Chiffre de fin ${apres}.`}
          >
            <Grille
              description={`${PETROLE_EXPORTATIONS} francs sur 100 de ventes à l’étranger viennent du pétrole brut`}
              segments={[{ de: 0, a: PETROLE_EXPORTATIONS, couleur: GRIS.fonce }]}
            />
            <Reperes
              items={[
                { forme: 'case', couleur: GRIS.fonce, texte: `Pétrole brut${NB}: ${PETROLE_EXPORTATIONS}` },
                { forme: 'case', couleur: GRIS.piste, texte: `Le reste${NB}: ${100 - PETROLE_EXPORTATIONS}` },
              ]}
            />
          </Bloc>

          <Bloc
            libelle="Taux de couverture"
            valeur={`${fr(couverture.valeur)}${NB}%`}
            lecon={lecon('couverture')}
            phrase={`Pour **100 francs** achetés à l’étranger, le pays en vend **${fr(couverture.valeur)}**.`}
            apres={`En ${avant}, il en vendait ${fr(couverture.valeurAvant)}.`}
          >
            <Grille
              description={`${fr(couverture.valeur)} francs de ventes pour 100 francs d’achats`}
              segments={[{ de: 0, a: couverture.valeur, couleur: GRIS.fonce }]}
            />
            <Reperes
              items={[
                { forme: 'case', couleur: GRIS.fonce, texte: `Ventes${NB}: ${fr(couverture.valeur)}` },
                ...(couverture.valeur < 100
                  ? [{ forme: 'case' as const, couleur: GRIS.piste, texte: `Achats non couverts${NB}: ${fr(100 - couverture.valeur)}` }]
                  : []),
              ]}
            />
          </Bloc>

          <Bloc
            libelle="Déficit de l’État"
            valeur={`${fr(deficit.valeur)}${NB}% du PIB`}
            lecon={lecon('deficit')}
            phrase={`Pour **100 francs** produits, l’État dépense **${fr(deficit.valeur)} francs** de plus qu’il ne reçoit, dons compris.`}
            apres={`En ${avant}, c’était ${fr(deficit.valeurAvant)} francs.`}
          >
            <Grille
              description={`Un déficit de ${fr(deficit.valeur)} francs pour 100 francs produits`}
              segments={[{ de: 0, a: deficit.valeur, couleur: GRIS.fonce }]}
            />
            <Reperes items={[{ forme: 'case', couleur: GRIS.fonce, texte: `Dépensé en trop${NB}: ${fr(deficit.valeur)}` }]} />
          </Bloc>

          <Bloc
            libelle="Dette publique"
            valeur={`${fr(DETTE_PUBLIQUE.totale)}${NB}% du PIB`}
            phrase={`Pour **100 francs** produits en un an, l’État doit **${fr(DETTE_PUBLIQUE.totale)} francs**, sous la limite de **${DETTE_PUBLIQUE.plafondUemoa}** fixée par l’UEMOA.`}
          >
            <Grille
              description={`Dette de ${fr(DETTE_PUBLIQUE.totale)} francs pour 100 francs produits, limite de ${DETTE_PUBLIQUE.plafondUemoa}`}
              segments={[
                { de: 0, a: DETTE_PUBLIQUE.exterieure, couleur: GRIS.fonce },
                { de: DETTE_PUBLIQUE.exterieure, a: DETTE_PUBLIQUE.totale, couleur: GRIS.moyen },
              ]}
              limite={DETTE_PUBLIQUE.plafondUemoa}
            />
            <Reperes
              items={[
                { forme: 'case', couleur: GRIS.fonce, texte: `Extérieure${NB}: ${fr(DETTE_PUBLIQUE.exterieure)}` },
                { forme: 'case', couleur: GRIS.moyen, texte: `Intérieure${NB}: ${fr(DETTE_PUBLIQUE.interieure)}` },
                { forme: 'trait', texte: `Limite UEMOA${NB}: ${DETTE_PUBLIQUE.plafondUemoa}` },
              ]}
            />
          </Bloc>
        </div>
        <p className="mx-auto max-w-[62ch] px-5 pb-14 text-center text-[13px] leading-relaxed text-gray-500">
          {paragrapheFr(SOURCES_CHIFFRES)}
        </p>
      </section>

      {/* Les entreprises : deux par ligne sur téléphone, toutes côte à côte sur ordinateur. */}
      {entreprises.length > 0 && (
        <section className="py-16 sm:py-20">
          <h2 className="px-5 text-center text-[26px] font-extrabold tracking-[-0.025em] text-[#111] sm:text-[30px]">
            Les entreprises qui comptent
          </h2>
          <ul className="mx-auto mt-10 flex max-w-6xl flex-wrap justify-center gap-x-4 gap-y-10 px-5 lg:grid lg:grid-cols-7 lg:gap-6">
            {entreprises.map((e) => (
              <li key={e.slug} className="w-[calc(50%-8px)] sm:w-[170px] lg:w-auto">
                <Link href={`/entreprises/${e.slug}`} className="group flex flex-col items-center text-center">
                  <span className="relative block h-14 w-full">
                    {e.logo ? <Image src={e.logo} alt="" fill sizes="150px" className="object-contain" /> : null}
                  </span>
                  <span className="mt-4 text-[15.5px] font-bold leading-snug text-[#111] decoration-1 underline-offset-[3px] group-hover:underline">
                    {e.nom}
                  </span>
                  {e.ligne ? <span className="mt-1 text-balance text-[13.5px] leading-snug text-gray-600">{souder(e.ligne)}</span> : null}
                  <span className="mt-1.5 text-[12.5px] text-gray-500">
                    {[e.ville, e.annee ? `depuis${NB}${e.annee}` : null].filter(Boolean).join(', ')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {articles.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="border-t border-black/10 pb-14 pt-12">
            <h2 className="mb-8 text-center text-[24px] font-extrabold tracking-[-0.02em] sm:text-[26px]">À lire</h2>
            {/* Trois par ligne au plus, et une ligne incomplète reste centrée
                (deux articles ne se calent pas à gauche d'une grille de trois). */}
            <div className="flex flex-wrap justify-center gap-8">
              {articles.map((article) => (
                <div key={article._id} className="w-full md:w-[calc((100%-2rem)/2)] lg:w-[calc((100%-4rem)/3)]">
                  <ArticleCard article={article} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
