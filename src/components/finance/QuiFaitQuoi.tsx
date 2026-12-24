'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { AjusteurLignes } from '@/components/apprendre/AjusteurLignes';
import { entreeMarquee, marquerEntree, siteHydrate } from '@/lib/historique';

/** Marque de l'entrée d'historique : fiche déjà amenée à l'écran (voir src/lib/historique.ts). */
const MARQUE_FICHE = 'nfiFiche';

export interface ChiffreAffiche {
  libelle: string;
  valeur: string;
  detail?: string;
}

/** Une institution prête à l'affichage : textes déjà passés par la typographie française. */
export interface InstitutionAffichee {
  id: string;
  sigle: string;
  nomComplet: string;
  role: string;
  logo: { largeur: number; hauteur: number };
  presentation: string[];
  pourVous: string[];
  chiffres: ChiffreAffiche[];
  /**
   * Le titre au-dessus des chiffres, propre à chaque fiche : « Ses chiffres du
   * jour » ne vaut que pour des chiffres relevés chaque jour (taux de la BCEAO,
   * séance de la BRVM), pas pour des estimations annuelles (23/12/2026).
   */
  titreChiffres: string;
  /** Une phrase par élément. */
  sources: string[];
  site?: { libelle: string; url: string };
  lienInterne?: { libelle: string; href: string };
  /** « partenaires » : rangé sous son propre titre, après les institutions de l'Union. */
  groupe?: 'partenaires';
}

/**
 * Taille optique d'un logo : chaque logo couvre à peu près la même surface,
 * qu'il soit en longueur (CIMA) ou en hauteur (BOAD), sans dépasser ni la
 * hauteur ni la largeur permises.
 */
function largeurOptique(logo: { largeur: number; hauteur: number }, surface: number, hauteurMax: number, largeurMax: number) {
  const ratio = logo.largeur / logo.hauteur;
  let hauteur = Math.min(Math.sqrt(surface / ratio), hauteurMax);
  let largeur = hauteur * ratio;
  if (largeur > largeurMax) {
    largeur = largeurMax;
    hauteur = largeur / ratio;
  }
  return Math.round(largeur);
}

/**
 * Logo d'une institution, en couleurs d'origine. Il passe de sa taille de
 * téléphone à sa taille d'ordinateur selon la largeur de l'écran dans la fiche,
 * selon celle de la carte dans la grille (`grille`).
 */
function Logo({ institution, telephone, ordi, grille = false }: { institution: InstitutionAffichee; telephone: number; ordi: number; grille?: boolean }) {
  const { id, logo } = institution;
  return (
    <span
      data-logo
      className={`relative block w-[var(--l-tel)] max-w-full ${grille ? '@min-[400px]:w-[var(--l-ordi)]' : 'lg:w-[var(--l-ordi)]'}`}
      style={{ '--l-tel': `${telephone}px`, '--l-ordi': `${ordi}px`, aspectRatio: `${logo.largeur} / ${logo.hauteur}` } as CSSProperties}
    >
      <Image
        src={`/logos/institutions/${id}.png`}
        alt=""
        fill
        sizes={`(max-width: ${grille ? 465 : 1023}px) ${telephone}px, ${ordi}px`}
        className="object-contain"
      />
    </span>
  );
}

function Fiche({
  institution,
  ouverte,
  encoche,
  onFermer,
  mention,
}: {
  institution: InstitutionAffichee;
  ouverte: boolean;
  encoche: number | null;
  onFermer: () => void;
  mention: string[];
}) {
  const avecChiffres = institution.chiffres.length > 0;
  const liens =
    institution.site || institution.lienInterne ? (
      <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
        {institution.site ? (
          <a
            href={institution.site.url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#111] underline underline-offset-4 hover:no-underline"
          >
            {institution.site.libelle}
          </a>
        ) : null}
        {institution.lienInterne ? (
          <Link href={institution.lienInterne.href} className="font-semibold text-[#111] underline underline-offset-4 hover:no-underline">
            {institution.lienInterne.libelle}
          </Link>
        ) : null}
      </p>
    ) : null;

  return (
    <section
      id={`fiche-${institution.id}`}
      aria-labelledby={`${institution.id}-titre`}
      hidden={!ouverte}
      style={{ '--vt': 'fiche-institution' } as CSSProperties}
      className="relative mt-3 scroll-mt-24 rounded-xl border border-black/10 bg-white px-4 pt-5 pb-6 lg:scroll-mt-36 text-[#1a1a1a] [view-transition-name:var(--vt)] min-[400px]:px-5 sm:px-6 md:px-[34px] md:pt-[30px] md:pb-8"
    >
      {/* La pointe relie la fiche au logo choisi, juste au-dessus. */}
      {encoche !== null ? (
        <span
          aria-hidden="true"
          className="absolute -top-[7px] h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-t border-l border-black/10 bg-white"
          style={{ left: `${encoche}px` }}
        />
      ) : null}
      {/* Remonté à chaque ouverture : les fins de ligne se règlent sur la fiche visible. */}
      <AjusteurLignes key={ouverte ? 'ouverte' : 'fermee'}>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-[22px] md:pr-28">
          <span className="flex h-[50px] w-[86px] shrink-0 items-center md:h-[70px] md:w-[136px]">
            <Logo
              institution={institution}
              telephone={largeurOptique(institution.logo, 2500, 50, 86)}
              ordi={largeurOptique(institution.logo, 5400, 70, 136)}
            />
          </span>
          <div className="min-w-0">
            <h3 id={`${institution.id}-titre`} className="text-[23px] font-bold leading-tight tracking-[-0.02em] text-[#111] md:text-[30px]">
              {institution.sigle}
            </h3>
            <p className="mt-1 text-[14px] text-gray-500 md:text-[15px]">{institution.nomComplet}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onFermer}
          className="absolute top-3 right-3 inline-flex min-h-[44px] items-center gap-1.5 px-2.5 text-[14px] text-gray-600 hover:text-[#111] md:top-6 md:right-6"
        >
          Fermer
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>

        <p className="mt-4 border-t border-black/[0.08] pt-4 text-[18px] font-semibold leading-snug tracking-[-0.01em] text-[#111] md:mt-[22px] md:pt-5 md:text-[21px]">
          {institution.role}.
        </p>

        {/* Sans chiffres, le texte prend toute la largeur de la fiche : limité à 780 px, la
            phrase de la BAD se coupait en deux sur ordinateur avec toute la place à droite
            (« pq tu mets pas tt sur la meme ligne », le propriétaire, 05/12/2026). */}
        <div className={avecChiffres ? 'mt-3.5 grid gap-0 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-14' : 'mt-3.5'}>
          <div>
            {institution.presentation.map((phrase, index) => (
              <p key={phrase} className={`${index === 0 ? '' : 'mt-2'} text-[16px] leading-relaxed text-gray-800`}>
                {phrase}
              </p>
            ))}
            {institution.pourVous.length > 0 ? (
              <>
                <h4 className="mt-6 text-[16px] font-bold text-[#111]">Ce que cela change pour vous</h4>
                {/* Puces natives : une puce dessinée en bloc dans le li empêchait le réglage des fins de ligne. */}
                <ul className="mt-2.5 list-disc space-y-2 pl-5 marker:text-[#111]">
                  {institution.pourVous.map((texte) => (
                    <li key={texte} className="pl-0.5 text-[16px] leading-relaxed text-gray-800">
                      {texte}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            {avecChiffres ? null : liens}
          </div>
          {avecChiffres ? (
            <div className="mt-6 border-t border-black/[0.08] pt-5 md:mt-0 md:self-start md:border-t-0 md:border-l md:pt-0 md:pl-9">
              <h4 className="text-[16px] font-bold text-[#111]">{institution.titreChiffres}</h4>
              <dl className="mt-3 grid gap-y-4 md:gap-y-[18px]">
                {institution.chiffres.map((c) => (
                  <div key={c.libelle}>
                    <dt className="text-[13px] text-gray-500">{c.libelle}</dt>
                    <dd className="mt-1 text-[25px] font-bold leading-tight tracking-[-0.02em] tabular-nums text-[#111] md:text-[30px]">{c.valeur}</dd>
                    {c.detail ? <dd className="mt-0.5 text-[13px] text-gray-500">{c.detail}</dd> : null}
                  </div>
                ))}
              </dl>
              {liens}
            </div>
          ) : null}
        </div>
        {/* Les sources et la mention sous toute la fiche, une ligne chacune autant que possible. */}
        <div className="mt-6 border-t border-black/[0.08] pt-3">
          {[...institution.sources, ...mention].map((s) => (
            <p key={s} className="text-[12.5px] leading-normal text-[#8b9098]">
              {s}
            </p>
          ))}
        </div>
      </AjusteurLignes>
    </section>
  );
}

type DocumentAvecTransitions = Document & { startViewTransition?: (rappel: () => void) => { finished: Promise<void> } };

/**
 * « Le système financier de l'UEMOA », dans la page Apprendre sous les cours
 * depuis le 03/12/2026 (choix du propriétaire : « Apprendre seulement ») ; avant, dans
 * la page Finance sous les cours du jour (26/11/2026 : « je voulais que ça
 * fasse partie de la page finance » ; l'ancien titre « Qui fait quoi dans la
 * finance » jugé « amateur »).
 *
 * Depuis le 02/12/2026, une carte blanche comme celles du dessus, et non plus
 * la carte noire du 26/11 (le propriétaire : « pq le fond est noir c moche », « pas tt
 * sur la meme ligne bref propre » ; maquette choisie : « B · Logos avec
 * rôle »). Chaque logo est suivi de son sigle et de son rôle, le rôle toujours
 * sur une seule ligne : une liste sur téléphone, deux colonnes sur tablette,
 * trois sur ordinateur. Les colonnes suivent la largeur de la carte, pas celle
 * de l'écran (requêtes de conteneur) : le rôle le plus long, « La banque
 * centrale des huit pays », mesure 212 px, et chaque seuil lui laisse sa
 * place. Sous 288 px de carte (téléphones de 320 px), le rôle passe sous le
 * logo et le sigle plutôt que de finir sur deux ou trois mots.
 *
 * Depuis le 03/12/2026, les partenaires internationaux (FMI, Banque mondiale,
 * BAD) suivent les neuf institutions de l'Union, sous leur propre titre, dans
 * une grille identique (choix du propriétaire : « Oui, groupe à part »).
 *
 * La fiche claire de l'institution choisie s'ouvre juste dessous, une pointe
 * vers son logo. Toutes les fiches sont dans la page dès le serveur (lisibles
 * par les moteurs de recherche), une seule est montrée, et l'adresse suit la
 * fiche ouverte (#bceao).
 */
export function QuiFaitQuoi({
  institutions,
  titre,
  intro,
  aide,
  mention,
  partenaires,
}: {
  institutions: InstitutionAffichee[];
  titre: string;
  intro: string;
  aide: string;
  mention: string[];
  /** Titre du groupe des partenaires internationaux. */
  partenaires?: string;
}) {
  // Rendue dans le navigateur seulement (retour arrière, clic) : la fiche de
  // l'adresse est ouverte dès le premier rendu, la page a déjà sa hauteur quand
  // le navigateur rend la position du lecteur. À l'hydratation, on part de l'état
  // du serveur, et l'effet ci-dessous ouvre la fiche.
  const [ouverte, setOuverte] = useState<string | null>(() => {
    if (!siteHydrate()) return null;
    const id = window.location.hash.slice(1);
    return id !== 'institutions' && institutions.some((i) => i.id === id) ? id : null;
  });
  const [encoche, setEncoche] = useState<number | null>(null);
  const section = useRef<HTMLElement>(null);
  const partenairesInternationaux = institutions.filter((i) => i.groupe === 'partenaires');

  const placerEncoche = useCallback(() => {
    const racine = section.current;
    const bouton = ouverte ? document.getElementById(`logo-${ouverte}`) : null;
    if (!racine || !bouton) return setEncoche(null);
    // La pointe vise le logo lui-même, pas le milieu de sa case.
    const r = (bouton.querySelector('[data-logo]') ?? bouton).getBoundingClientRect();
    setEncoche(Math.round(r.left + r.width / 2 - racine.getBoundingClientRect().left));
  }, [ouverte]);

  useLayoutEffect(() => {
    placerEncoche();
    const racine = section.current;
    if (!racine) return;
    const observateur = new ResizeObserver(placerEncoche);
    observateur.observe(racine);
    return () => observateur.disconnect();
  }, [placerEncoche]);

  // Arrivée par un lien (/apprendre#brvm) : la fiche s'ouvre et vient en haut de
  // l'écran, une fois. L'entrée d'historique est alors marquée : au retour
  // arrière (depuis un article, par exemple), la fiche se rouvre sans déplacer
  // la page et le lecteur retrouve l'endroit où il l'avait laissée (01/12/2026).
  // Ouverte avant l'affichage (useLayoutEffect) pour que la page ait déjà sa
  // hauteur quand le navigateur rend la position.
  useLayoutEffect(() => {
    const ouvrirDepuisAdresse = (evenement?: Event) => {
      const id = window.location.hash.slice(1);
      if (id === 'institutions') return;
      if (!institutions.some((i) => i.id === id)) return;
      setOuverte(id);
      if (!evenement && entreeMarquee(MARQUE_FICHE, id)) return;
      // On arrive sur la fiche demandée, la rangée de logos juste au-dessus.
      window.requestAnimationFrame(() => document.getElementById(`fiche-${id}`)?.scrollIntoView({ block: 'start' }));
      marquerEntree(MARQUE_FICHE, id);
    };
    ouvrirDepuisAdresse();
    window.addEventListener('hashchange', ouvrirDepuisAdresse);
    return () => window.removeEventListener('hashchange', ouvrirDepuisAdresse);
  }, [institutions]);

  const changer = (id: string | null) => {
    const precedente = ouverte;
    const appliquer = () => flushSync(() => setOuverte(id));
    const doc = document as DocumentAvecTransitions;
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const transition = !reduit && doc.startViewTransition ? doc.startViewTransition(appliquer) : null;
    if (!transition) appliquer();
    // La fiche choisie à la main est marquée : au retour, elle se rouvre sans déplacer la page.
    window.history.replaceState({ ...(window.history.state ?? {}), [MARQUE_FICHE]: id }, '', id ? `#${id}` : window.location.pathname + window.location.search);

    const suite = () => {
      if (id) {
        // La fiche s'ouvre sous la carte : si elle tombe trop bas, on la remonte doucement.
        const fiche = document.getElementById(`fiche-${id}`);
        const haut = fiche?.getBoundingClientRect().top ?? 0;
        if (haut > window.innerHeight * 0.75) window.scrollBy({ top: haut - window.innerHeight * 0.35, behavior: 'smooth' });
      } else if (precedente) {
        document.getElementById(`logo-${precedente}`)?.focus({ preventScroll: true });
      }
    };
    if (transition) void transition.finished.then(suite, suite);
    else suite();
  };

  const tuile = (institution: InstitutionAffichee) => {
    const choisie = ouverte === institution.id;
    return (
      <button
        key={institution.id}
        type="button"
        id={`logo-${institution.id}`}
        aria-expanded={choisie}
        aria-controls={`fiche-${institution.id}`}
        onClick={() => changer(choisie ? null : institution.id)}
        className={`grid min-w-0 grid-cols-[64px_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1.5 border-t border-black/[0.08] px-1 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#111] @min-[288px]:gap-y-0 @min-[400px]:grid-cols-[80px_minmax(0,1fr)] @min-[400px]:gap-x-3 @min-[400px]:px-2 @min-[664px]:px-2.5 @min-[664px]:py-3.5 @min-[664px]:@max-[1068px]:even:border-l @min-[1068px]:grid-cols-[96px_minmax(0,1fr)] @min-[1068px]:gap-x-3.5 @min-[1068px]:px-3.5 @min-[1068px]:py-4 @min-[1068px]:[&:not(:nth-child(3n+1))]:border-l ${
          choisie ? 'bg-black/[0.035]' : 'hover:bg-black/[0.02]'
        }`}
      >
        <span className="row-start-1 flex h-9 items-center justify-center @min-[288px]:row-span-2 @min-[400px]:h-11">
          <Logo
            institution={institution}
            grille
            telephone={largeurOptique(institution.logo, 1150, 34, 64)}
            ordi={largeurOptique(institution.logo, 2200, 42, 96)}
          />
        </span>
        <span className="relative col-start-2 row-start-1 justify-self-start pb-0.5 text-[15px] font-semibold leading-tight text-[#111] @min-[288px]:self-end">
          {institution.sigle}
          <span
            aria-hidden="true"
            className={`absolute inset-x-0 bottom-0 h-[2px] origin-left bg-[#111] transition-transform duration-200 ${choisie ? 'scale-x-100' : 'scale-x-0'}`}
          />
        </span>
        {/* Jamais sur deux lignes : chaque seuil de la grille garde 212 px au rôle le plus long. */}
        <span className="col-span-2 row-start-2 whitespace-nowrap text-[13px] leading-snug text-gray-500 @min-[288px]:col-span-1 @min-[288px]:col-start-2 @min-[288px]:self-start @min-[400px]:text-[13.5px]">
          {institution.role}
        </span>
      </button>
    );
  };

  return (
    <section ref={section} id="institutions" aria-labelledby="institutions-titre" className="relative scroll-mt-20 lg:scroll-mt-32">
      {/* Même carte que « Les cours du jour » : la largeur de son contenu décide des colonnes. */}
      <div className="@container rounded-xl border border-black/10 bg-white px-4 py-5 sm:px-6 sm:py-6">
        <AjusteurLignes>
          {/* En 18 px, le titre mesure 278 px : sur les téléphones de 320 px, sa taille suit la
              largeur de la carte pour tenir sur une ligne (sinon « de l'UEMOA » finissait seul). */}
          <h2 id="institutions-titre" className="text-[length:clamp(16px,6.3cqw,18px)] sm:text-[19px] font-bold tracking-tight text-[#111]">
            {titre}
          </h2>
          <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-gray-600">{intro}</p>
        </AjusteurLignes>
        <p className="mt-1 text-[13px] text-gray-500 [text-wrap:balance]">{aide}</p>

        {/* Un filet au-dessus de chaque case : le premier rang souligne l'introduction,
            et une case seule en bas de deux colonnes ne laisse aucun trait dans le vide. */}
        <div className={`mt-4 ${GRILLE}`} role="group" aria-label="Les institutions">
          {institutions.filter((i) => i.groupe !== 'partenaires').map(tuile)}
        </div>
        {partenairesInternationaux.length > 0 && partenaires ? (
          <>
            <h3 className="mt-6 text-[15px] font-semibold text-[#111]">{partenaires}</h3>
            <div className={`mt-2 ${GRILLE}`} role="group" aria-label={partenaires}>
              {partenairesInternationaux.map(tuile)}
            </div>
          </>
        ) : null}
      </div>

      {institutions.map((institution) => (
        <Fiche
          key={institution.id}
          institution={institution}
          ouverte={ouverte === institution.id}
          encoche={ouverte === institution.id ? encoche : null}
          onFermer={() => changer(null)}
          mention={mention}
        />
      ))}
    </section>
  );
}

/** Une liste sur téléphone, deux colonnes sur tablette, trois sur ordinateur, selon la largeur de la carte. */
const GRILLE = 'grid grid-cols-1 @min-[664px]:grid-cols-2 @min-[1068px]:grid-cols-3';
