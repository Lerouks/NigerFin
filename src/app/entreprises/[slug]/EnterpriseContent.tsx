import { Fragment, type CSSProperties } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { ArticleCard } from '@/components/ArticleCard';
import { CarteSiege, villeSurLaCarte } from '@/components/niger/CarteSiege';
import { AutresEntreprises, type AutreEntreprise } from '@/components/niger/AutresEntreprises';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { regleJustifie } from '@/components/page/texte-regle';
import { formatDePhoto, souderPresentation } from '@/data/entreprises-niger';
import { enPhrases, paragrapheFr, typographieFr } from '@/lib/typographie-fr';
import type { Article } from '@/types';

/**
 * Fiche d'une entreprise, direction « Dans la famille Niger » choisie par
 * le propriétaire le 25/11/2026 : le haut reprend la grammaire de la page Niger
 * (bandeau noir, carte en points avec le siège allumé, année, ville et
 * secteur en grand), le logo posé sur le noir sans carré blanc ; dessous, la
 * présentation, les points clés en cartes, la photo à son format d'origine,
 * les articles qui citent l'entreprise et les autres entreprises.
 */

export interface PhotoDeLaFiche {
  src: string;
  /** Inconnues pour une photo envoyée depuis l'admin : elle garde alors son format au chargement. */
  largeur: number | null;
  hauteur: number | null;
  /** Ce que montre la photo. Jamais de source ni de crédit dessous (choix du 25/11/2026). */
  legende?: string;
}

export interface FicheEntreprise {
  nom: string;
  nomComplet: string | null;
  ligne: string | null;
  logo: string | null;
  ville: string;
  annee: number | null;
  secteur: string;
  site: { url: string; libelle: string } | null;
  presentation: string;
  points: { label: string; value: string }[];
  photo: PhotoDeLaFiche | null;
}

/**
 * Présentation, points clés et photo, rangés par zones (23/12/2026) :
 * - téléphone : les trois l'un sous l'autre ;
 * - tablette et petit ordinateur (768 à 1 279 px) : la présentation et la
 *   photo côte à côte, les points clés dessous sur toute la largeur. Dans la
 *   colonne de gauche, ils s'empilaient et laissaient la droite vide sur
 *   320 px sous une petite photo (iPad) ;
 * - ordinateur (1 280 px et plus) : la présentation puis les points clés à
 *   gauche, la photo à droite, qui finit à peu près avec eux.
 * La colonne de la photo suit son format : jamais plus de 40 % de la largeur
 * (38 % sur ordinateur, pour que trois points clés tiennent sur une rangée à
 * côté), ni plus haute que 300, 260 ou 360 px. Une photo en hauteur (SOMAÏR)
 * ou carrée (SONIBANK) y est donc moins large : en pleine colonne, elle
 * descendait 240 à 300 px sous le texte. Elle reste entière, à son format.
 */
const GRILLE_AVEC_PHOTO = [
  "grid items-start gap-10 [grid-template-areas:'texte''points''photo']",
  "md:grid-cols-[minmax(0,1fr)_min(40%,calc(300px*var(--format-photo)))] md:gap-x-10 md:[grid-template-areas:'texte_photo''points_points']",
  'lg:grid-cols-[minmax(0,1fr)_min(40%,calc(260px*var(--format-photo)))] lg:gap-x-16',
  "xl:grid-cols-[minmax(0,1fr)_min(38%,calc(360px*var(--format-photo)))] xl:grid-rows-[auto_1fr] xl:[grid-template-areas:'texte_photo''points_photo']",
].join(' ');

function PhotoFiche({ photo, nom }: { photo: PhotoDeLaFiche; nom: string }) {
  return (
    <figure className="min-w-0 [grid-area:photo]">
      {/* Chargée sans attendre le défilement : sur ordinateur, c'est la plus grande
          image du premier écran, à côté de la présentation (23/12/2026). */}
      <Image
        src={photo.src}
        alt={photo.legende ?? `Photo publiée par ${nom}`}
        width={photo.largeur ?? 1600}
        height={photo.hauteur ?? 1067}
        loading="eager"
        sizes="(min-width: 1280px) 500px, (min-width: 768px) 40vw, 100vw"
        className="h-auto w-full rounded-[10px] bg-black/[0.04]"
      />
      {photo.legende ? (
        <figcaption className="mt-2.5 text-[13px] leading-snug">
          <span className="block text-gray-600">{typographieFr(photo.legende)}</span>
        </figcaption>
      ) : null}
    </figure>
  );
}

export function EnterpriseContent({
  fiche,
  autres,
  articles,
}: {
  fiche: FicheEntreprise;
  autres: AutreEntreprise[];
  articles: Article[];
}) {
  const avecCarte = Boolean(villeSurLaCarte(fiche.ville));
  const cles = [
    fiche.annee ? { label: 'Création', valeur: String(fiche.annee) } : null,
    fiche.ville ? { label: 'Siège', valeur: fiche.ville } : null,
    fiche.secteur ? { label: 'Secteur', valeur: fiche.secteur } : null,
  ].filter((c): c is { label: string; valeur: string } => c !== null);

  return (
    <div className="min-h-screen bg-background">
      {/* L'entreprise d'un coup d'œil, comme le haut de la page Niger. */}
      <section className="bg-[#0b0b0c] text-white">
        <div
          className={`mx-auto grid max-w-7xl gap-7 px-4 pb-10 pt-2 sm:px-6 md:pb-14 lg:gap-x-14 lg:gap-y-9 lg:px-8 lg:pb-16 lg:pt-8 ${
            avecCarte
              ? "[grid-template-areas:'titre''carte''cles'] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:[grid-template-areas:'titre_carte''cles_carte']"
              : "[grid-template-areas:'titre''cles']"
          }`}
        >
          <div className="[grid-area:titre] lg:self-end">
            <Link
              href="/niger#entreprises"
              className="-ml-1 inline-flex min-h-[44px] items-center gap-2 px-1 text-[14px] text-white/60 transition-colors hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Toutes les entreprises
            </Link>
            {fiche.logo ? (
              <div className="relative mt-5 h-16 w-[220px] sm:h-[76px] sm:w-[260px]">
                <Image
                  src={fiche.logo}
                  alt={`Logo ${fiche.nom}`}
                  fill
                  priority
                  sizes="260px"
                  className="object-contain object-left"
                />
              </div>
            ) : null}
            {/* Nom tenu sur une ligne à toutes les largeurs, « Niger Telecoms » compris. */}
            <h1 className="mt-6 text-[34px] font-bold leading-none tracking-[-0.03em] min-[360px]:text-[40px] sm:text-[56px] lg:text-[52px] xl:text-[64px]">
              {fiche.nom}
            </h1>
            {fiche.nomComplet ? (
              // Fin soudée sur 24 signes au plus, lignes équilibrées : sur iPhone SE,
              // « Société » restait seul au-dessus de « Nigérienne des Produits
              // Pétroliers », soudé en un bloc de 34 signes (23/12/2026).
              <p className="mt-3 text-[16px] text-[#8a8e95] [text-wrap:balance] sm:text-[18px]">
                {paragrapheFr(fiche.nomComplet, 24)}
              </p>
            ) : null}
            {fiche.ligne ? (
              <p className="mt-1.5 text-[19px] text-gray-200 sm:text-[21px]">{typographieFr(fiche.ligne)}</p>
            ) : null}
          </div>

          {avecCarte ? (
            <div className="[grid-area:carte] md:max-w-[600px] lg:max-w-none lg:self-center">
              <CarteSiege ville={fiche.ville} entreprise={fiche.nom} />
            </div>
          ) : null}

          <dl className="[grid-area:cles] border-t border-white/14 md:grid md:grid-cols-3 md:gap-x-7 md:border-t-0 lg:self-start">
            {cles.map((c) => (
              <div
                key={c.label}
                className="flex items-baseline justify-between gap-4 border-b border-white/10 py-3 md:block md:border-b-0 md:border-t md:border-white/14 md:pb-0 md:pt-3"
              >
                <dt className="text-[14px] text-[#8a8e95]">{c.label}</dt>
                <dd className="text-right text-[20px] font-bold tracking-[-0.01em] md:mt-1.5 md:text-left md:text-[28px]">
                  {c.valeur}
                </dd>
              </div>
            ))}
            {fiche.site ? (
              <div className="flex items-baseline justify-between gap-4 py-3 md:col-span-3 md:mt-4 md:block md:pb-0 md:pt-0">
                <dt className="text-[14px] text-[#8a8e95]">Site officiel</dt>
                <dd className="md:mt-1.5">
                  <a
                    href={fiche.site.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-[17px] font-semibold md:min-h-0"
                  >
                    <span className="border-b border-white/50 leading-tight">{fiche.site.libelle}</span>
                    <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="sr-only">(nouvel onglet)</span>
                  </a>
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pb-14 pt-11 sm:px-6 md:pb-20 md:pt-16 lg:px-8">
        <div
          className={fiche.photo ? GRILLE_AVEC_PHOTO : "grid gap-10 [grid-template-areas:'texte''points']"}
          style={fiche.photo ? ({ '--format-photo': formatDePhoto(fiche.photo).toFixed(4) } as CSSProperties) : undefined}
        >
          <section aria-labelledby="presentation" className="min-w-0 [grid-area:texte]">
            <h2 id="presentation" className="text-[24px] font-bold tracking-[-0.01em] text-[#111]">
              Présentation
            </h2>
            {/* Un paragraphe justifié, comme le texte des articles (27/12/2026) : ses fins
                de ligne sont choisies d'un coup sur le rendu réel, jamais un début de
                phrase de un à quatre mots en bout de ligne ni une dernière ligne de un
                à trois mots ; quelques mots coupés sur téléphone. Avant, une phrase par
                bloc, alignée à gauche (23/12/2026). */}
            <ReglageLignes justifie>
              <p className="mt-2.5 max-w-[40em] text-[16px] leading-[1.7] text-[#2a2c30] sm:text-[17px] lg:text-[18px]">
                {enPhrases(fiche.presentation).map((phrase, i) => (
                  <Fragment key={i}>
                    {i > 0 ? ' ' : null}
                    {/* regleJustifie() échappe &, < et > : le texte de l'admin ne peut pas glisser de balise. */}
                    <span className="phrase" dangerouslySetInnerHTML={regleJustifie(souderPresentation(phrase))} />
                  </Fragment>
                ))}
              </p>
            </ReglageLignes>
          </section>

          {fiche.points.length > 0 ? (
            <section aria-labelledby="points-cles" className="@container min-w-0 [grid-area:points]">
              <h2 id="points-cles" className="text-[24px] font-bold tracking-[-0.01em] text-[#111]">
                Points clés
              </h2>
              {/* Une valeur tient toujours sur une ligne (23/12/2026) : en trois colonnes
                  fixes, « Actionnaire / de l’État » ou « Entreprise / publique » se
                  coupaient sur ordinateur. Dès 576 px de large, chaque carte est au
                  moins aussi large que sa valeur sur une ligne ; les cartes se partagent
                  la rangée à parts égales et passent dessous quand elles n'y tiennent
                  plus. Deux cartes prennent toute la rangée, sans case vide. Sur
                  téléphone, une carte par ligne ; une valeur trop longue pour l'écran
                  y passe sur deux lignes équilibrées au lieu de déborder. */}
              <ul className="mt-3.5 grid gap-2.5 @xl:flex @xl:flex-wrap @xl:gap-3">
                {fiche.points.map((p) => (
                  <li
                    key={p.label}
                    className="rounded-[10px] border border-black/8 bg-white px-[18px] pb-[17px] pt-[15px] @xl:min-w-max @xl:flex-1"
                  >
                    <p className="text-[14px] text-gray-600">{typographieFr(p.label)}</p>
                    <p className="mt-1.5 text-[22px] font-bold leading-tight tracking-[-0.015em] text-[#111] [overflow-wrap:anywhere] [text-wrap:balance] @xl:text-[18px] @3xl:text-[20px]">
                      {typographieFr(p.value)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {fiche.photo ? <PhotoFiche photo={fiche.photo} nom={fiche.nom} /> : null}
        </div>

        {articles.length > 0 ? (
          <section aria-labelledby="a-lire" className="mt-14 md:mt-16">
            <h2 id="a-lire" className="text-[24px] font-bold tracking-[-0.01em] text-[#111]">
              À lire
            </h2>
            <div className="mt-5 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
              {articles.map((article) => (
                <ArticleCard key={article._id} article={article} />
              ))}
            </div>
          </section>
        ) : null}

        {autres.length > 0 ? (
          <section aria-labelledby="autres-entreprises" className="mt-14 md:mt-16">
            <h2 id="autres-entreprises" className="text-[24px] font-bold tracking-[-0.01em] text-[#111]">
              Les autres entreprises
            </h2>
            <AutresEntreprises entreprises={autres} />
          </section>
        ) : null}
      </div>
    </div>
  );
}
