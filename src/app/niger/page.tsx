import type { Metadata } from 'next';
import Link from 'next/link';
import { Info } from 'lucide-react';
import { getStrategicEnterprises } from '@/lib/strategic-enterprises';
import { getArticlesByCategory } from '@/lib/articles';
import { ArticleCard } from '@/components/ArticleCard';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { regle } from '@/components/page/texte-regle';
import { paragrapheFr } from '@/lib/typographie-fr';
import { CarteNigerEntreprises, type EntrepriseSurCarte } from '@/components/niger/CarteNigerEntreprises';
import { MurEntreprises, type EntrepriseDuMur } from '@/components/niger/MurEntreprises';
import { LIGNE_ENTREPRISE, logoEntreprise, secteurCourt } from '@/data/entreprises-niger';
import { getCours, lienDeLecon, type Cours } from '@/lib/apprendre/donnees';
import {
  CHIFFRES_CLES,
  DETTE_PUBLIQUE,
  SECTEURS_PIB,
  chiffresNigerAJour,
  pourcentFr,
  secteurFr,
  villeDuSiege,
} from '@/data/niger-chiffres';
import { metadonneesDePage } from '@/lib/metadonnees';

/**
 * Page Niger, « Chiffres et entreprises » (maquette A validée par le propriétaire le
 * 24/11/2026) : la carte en points de la page d'attente, les chiffres clés de
 * l'INS avec leur source, les grands équilibres, puis les entreprises
 * stratégiques lues en base. Les chiffres vivent dans src/data/niger-chiffres.ts.
 * Depuis le 23/12/2026, ni date de mise à jour ni chiffre de 2024 (règle du
 * propriétaire du 26/11/2026) : le bloc « En un an, de 2024 à 2025 » est retiré, et
 * ses « i » vers les leçons d'Apprendre passent sur les chiffres clés.
 * Depuis le 26/12/2026, chiffres clés et grands équilibres disparaissent seuls
 * après leur date de validité (NIGER_CHIFFRES_VALABLES_JUSQU_AU) : la page
 * est refaite au plus tard une heure après, grâce à revalidate.
 */

export const revalidate = 3600;

export const metadata: Metadata = metadonneesDePage({
  titre: 'Niger : chiffres clés et entreprises',
  description:
    'Les chiffres officiels de l’économie du Niger, chacun avec sa source et sa date, puis les entreprises qui pèsent dans le pays.',
  chemin: '/niger',
  descriptionPartage: 'Les chiffres officiels de l’économie du Niger et ses entreprises stratégiques.',
  // L'image de partage est celle de opengraph-image.tsx, à côté.
  image: false,
});

const NB = '\u00a0';
const GRIS = ['#33363b', '#6b7280', '#a3a8b0'];

/** Paragraphe ou titre affiché : typographie française et fin soudée. */
const soigne = (texte: string) => paragrapheFr(texte);

/** Les entreprises visibles (cache d'une heure, vidé quand l'admin les modifie). */
async function getEntreprises(): Promise<(EntrepriseSurCarte & EntrepriseDuMur & { secteurMur: string })[]> {
  const toutes = await getStrategicEnterprises();
  return toutes
    .filter((e) => e.slug && e.name)
    .map((e) => ({
      nom: e.name,
      slug: e.slug!,
      // La carte garde le secteur complet ; le mur, un mot.
      secteur: secteurFr(e.sector ?? ''),
      secteurMur: secteurCourt(e.sector),
      ville: villeDuSiege(e.headquarters),
      annee: e.founded_year ?? null,
      ligne: LIGNE_ENTREPRISE[e.slug!] ?? null,
      logo: logoEntreprise(e.slug!, e.logo_url),
    }));
}

export default async function NigerPage() {
  const [entreprises, { articles }, coursOuverts] = await Promise.all([
    getEntreprises(),
    // Tous les articles Niger, ceux sur les entreprises compris (rangés dans
    // Niger le 01/12/2026, choix du propriétaire).
    getArticlesByCategory('niger', 1, 24),
    // Les leçons publiées d'Apprendre : le « i » d'un chiffre n'y mène que si
    // sa leçon est en ligne. Sans réponse de la base, la page s'affiche sans.
    getCours().catch((): Cours[] => []),
  ]);
  const detteAffichee = pourcentFr(DETTE_PUBLIQUE.totale);
  const chiffresAJour = chiffresNigerAJour();

  return (
    <div className="min-h-screen bg-background">
      {/* Le pays d'un coup d'œil : titre, carte, chiffres clés. */}
      <section className="bg-[#0b0b0c] text-white">
        <div
          className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-10 md:pt-14 md:pb-16 grid gap-6 lg:gap-x-12 lg:grid-cols-[5fr_6fr] ${
            chiffresAJour
              ? "[grid-template-areas:'titre''carte''cles'] lg:[grid-template-areas:'titre_carte''cles_carte']"
              : "[grid-template-areas:'titre''carte'] lg:[grid-template-areas:'titre_carte']"
          }`}
        >
          <div className={`[grid-area:titre] ${chiffresAJour ? 'lg:self-end' : 'lg:self-center'}`}>
            <h1 className="text-[44px] sm:text-[56px] lg:text-[64px] font-bold tracking-[-0.03em] leading-none">Niger</h1>
            <p className="mt-3 text-[18px] sm:text-[21px] text-[#8a8e95]">Chiffres et entreprises</p>
          </div>

          <div className="[grid-area:carte] lg:self-center">
            <CarteNigerEntreprises entreprises={entreprises} />
          </div>

          {chiffresAJour && (
          <div className="[grid-area:cles] lg:self-start">
            <dl className="grid grid-cols-2 gap-x-5 gap-y-6 sm:gap-x-8 lg:mt-4">
              {CHIFFRES_CLES.map((c) => {
                const lien = c.lecon ? lienDeLecon(coursOuverts, c.lecon.cours, c.lecon.lecon) : null;
                return (
                  <div key={c.libelle}>
                    <dt className="text-[14px] text-[#8a8e95]">
                      {lien && c.lecon ? (
                        // Le « i » mène à la leçon d'Apprendre qui explique ce chiffre
                        // (demande du propriétaire du 04/12/2026). Sa zone à toucher de 44 px
                        // est posée par-dessus, sans élargir la ligne : « Croissance
                        // 2025 » et son « i » tiennent dans une colonne de 134 px,
                        // celle d'un écran de 320 px.
                        <span className="relative inline-block whitespace-nowrap pr-[19px]">
                          {c.libelle}
                          <Link
                            href={lien}
                            title={`Comprendre ${c.lecon.sujet}`}
                            aria-label={`Comprendre ${c.lecon.sujet}, dans Apprendre`}
                            className="absolute -right-[15px] top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[#8a8e95] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-[-6px] focus-visible:outline-white"
                          >
                            <Info className="h-[14px] w-[14px]" aria-hidden="true" />
                          </Link>
                        </span>
                      ) : (
                        c.libelle
                      )}
                    </dt>
                    <dd className="mt-2">
                      <span className="block text-[30px] sm:text-[40px] font-bold tracking-[-0.02em] leading-none">
                        {c.valeur}
                      </span>
                      <span className="mt-1.5 block text-[14.5px] text-gray-300">{c.complement}</span>
                      <span className="mt-1 block text-[12px] text-[#8b9098]">{c.source}</span>
                    </dd>
                  </div>
                );
              })}
            </dl>
            {/* « Institut national » ne se coupe pas : « l’Institut / national » laissait
                une première ligne à moitié vide sur iPhone (23/12/2026). */}
            <p className="mt-7 border-t border-white/12 pt-3.5 text-[12.5px] text-[#8b9098]">
              {soigne(`Chiffres officiels de l\u2019Institut${NB}national de la statistique (INS).`)}
            </p>
          </div>
          )}
        </div>
      </section>

      {/* Les grands équilibres : ce que produit le pays, ce qu'il doit. */}
      {chiffresAJour && (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        <h2 className="text-[24px] font-bold tracking-[-0.01em]">Les grands équilibres</h2>
        <p className="mt-1.5 text-[15px] text-gray-500 text-pretty">
          {soigne('Ce que produit le pays et ce qu\u2019il doit.')}
        </p>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <figure className="rounded-[10px] border border-black/8 bg-white p-5 sm:p-6">
            <figcaption>
              <h3 className="text-[17px] font-bold">Ce que produit le pays</h3>
              <p className="mt-0.5 text-[13px] text-gray-500">{soigne('Part de chaque secteur dans le PIB 2025')}</p>
            </figcaption>
            <div className="mt-5 flex h-[18px] gap-[2px]" aria-hidden="true">
              {SECTEURS_PIB.map((s, i) => (
                <div
                  key={s.libelle}
                  className="h-full first:rounded-l last:rounded-r"
                  style={{ width: `${s.part}%`, background: GRIS[i] }}
                />
              ))}
            </div>
            <ul className="mt-4 space-y-2.5">
              {SECTEURS_PIB.map((s, i) => (
                <li key={s.libelle} className="grid grid-cols-[12px_1fr_auto] items-center gap-2.5 text-[14px]">
                  <span className="h-3 w-3 rounded-[3px]" style={{ background: GRIS[i] }} aria-hidden="true" />
                  {/* Sur deux lignes à 320 px, la fin reste groupée : « élevage, forêt et pêche ». */}
                  <span>{soigne(s.libelle)}</span>
                  <span className="font-bold">{pourcentFr(s.part)}</span>
                </li>
              ))}
            </ul>
          </figure>

          <figure className="rounded-[10px] border border-black/8 bg-white p-5 sm:p-6">
            <figcaption>
              <h3 className="text-[17px] font-bold">La dette publique{NB}: {detteAffichee} du{NB}PIB</h3>
              <p className="mt-0.5 text-[13px] text-gray-500">
                {soigne(`Sous le plafond de ${DETTE_PUBLIQUE.plafondUemoa} % de l\u2019UEMOA`)}
              </p>
            </figcaption>
            <div className="relative mt-5 flex h-[18px] gap-[2px] rounded bg-[#eceef1]" aria-hidden="true">
              <div className="h-full rounded-l" style={{ width: `${DETTE_PUBLIQUE.exterieure}%`, background: GRIS[0] }} />
              <div className="h-full rounded-r" style={{ width: `${DETTE_PUBLIQUE.interieure}%`, background: GRIS[1] }} />
              <div className="absolute -top-2 -bottom-2 w-[2px] bg-[#111]" style={{ left: `${DETTE_PUBLIQUE.plafondUemoa}%` }}>
                <span className="absolute top-[30px] right-0 whitespace-nowrap text-[12px] font-semibold">
                  {DETTE_PUBLIQUE.plafondUemoa}{NB}%, plafond UEMOA
                </span>
              </div>
            </div>
            <ul className="mt-11 space-y-2.5">
              <li className="grid grid-cols-[12px_1fr_auto] items-center gap-2.5 text-[14px]">
                <span className="h-3 w-3 rounded-[3px]" style={{ background: GRIS[0] }} aria-hidden="true" />
                <span>Dette extérieure</span>
                <span className="font-bold">{pourcentFr(DETTE_PUBLIQUE.exterieure)}</span>
              </li>
              <li className="grid grid-cols-[12px_1fr_auto] items-center gap-2.5 text-[14px]">
                <span className="h-3 w-3 rounded-[3px]" style={{ background: GRIS[1] }} aria-hidden="true" />
                <span>Dette intérieure</span>
                <span className="font-bold">{pourcentFr(DETTE_PUBLIQUE.interieure)}</span>
              </li>
            </ul>
          </figure>
        </div>
      </section>
      )}

      {/* Les entreprises stratégiques, lues en base (visibles dans l'admin). Sans les
          grands équilibres, elles suivent le bandeau noir : leur propre marge du haut. */}
      {entreprises.length > 0 && (
        <section
          id="entreprises"
          className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${chiffresAJour ? '' : 'pt-12 md:pt-16 '}pb-12 md:pb-16 scroll-mt-24 lg:scroll-mt-36`}
        >
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
            <div>
              <h2 className="text-[24px] font-bold tracking-[-0.01em]">Les entreprises</h2>
              <p className="mt-1.5 text-[15px] text-gray-500">{soigne('Les sociétés qui comptent dans l\u2019économie du pays.')}</p>
            </div>
            <p className="text-[13px] text-gray-500">{entreprises.length}{'\u00a0'}entreprises</p>
          </div>
          <MurEntreprises entreprises={entreprises.map((e) => ({ ...e, secteur: e.secteurMur }))} />
        </section>
      )}

      {/* Les articles Niger, entreprises comprises : seulement s'il y en a. */}
      {articles.length > 0 && (
        <section id="a-lire" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 md:pb-16 scroll-mt-24 lg:scroll-mt-36">
          <h2 className="mb-6 text-[24px] font-bold tracking-[-0.01em]">À lire</h2>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {articles.map((article) => (
              <ArticleCard key={article._id} article={article} />
            ))}
          </div>
        </section>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        {/* Le sigle reste avec « Niger », le mois avec son année et le trimestre avec
            la sienne (« du 4e trimestre / 2025 » sur téléphone, « avril / 2026 » sur
            iPad, 23/12/2026), comme « rapides 2025 » et « note de conjoncture », les
            noms des deux publications. « 4ᵉ » avec son e en exposant, que la police
            Inter a.
            Les fins de ligne sont choisies par le régleur des articles, comme le bas
            des pages : le navigateur laissait « et note de conjoncture » seul sur une
            ligne à moitié vide au milieu. Texte écrit ici, échappé par regle(). */}
        <ReglageLignes className="border-t border-black/8 pt-4">
          <p
            className="text-[13px] leading-relaxed text-gray-500 text-pretty"
            dangerouslySetInnerHTML={regle(
              `Sources : Institut national de la statistique du Niger${NB}(INS), comptes économiques rapides${NB}2025 publiés en avril${NB}2026, et note${NB}de${NB}conjoncture du 4\u1d49${NB}trimestre${NB}2025 publiée en mars${NB}2026.`,
            )}
          />
          <p
            className="mt-1 text-[13px] leading-relaxed text-gray-500 text-pretty"
            dangerouslySetInnerHTML={regle('Le plafond de dette de 70 % est un critère de convergence de l\u2019UEMOA.')}
          />
        </ReglageLignes>
      </div>
    </div>
  );
}
