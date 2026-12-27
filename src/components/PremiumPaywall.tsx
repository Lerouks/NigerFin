'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { dejaVise, lireDepart } from '@/lib/apercu';
import { useAuth } from '@/lib/auth-context';
import { souder } from '@/lib/soudure-lignes';
import { typographieFr } from '@/lib/typographie-fr';
import { CarteMembre } from '@/components/nfi-plus/CarteMembre';
import { Coche, DeuxTons, Phrases } from '@/components/nfi-plus/elements';
import { EcranDuSite, Iphone } from '@/components/nfi-plus/Iphone';
import { OUVRE, PRIX_UN_MOIS, prixFr } from '@/components/nfi-plus/offre';
import { PhotoDuFleuve } from '@/components/nfi-plus/PhotoDuFleuve';
import { useReglages } from '@/components/nfi-plus/reglages';
import styles from './PremiumPaywall.module.css';

type Contenu = 'article' | 'lecon' | 'simulateur';

// La phrase de chaque mur se règle dans l'administration (« Fenêtres et murs »).
// « est réservé » ne se coupe pas : sur deux lignes, le verbe ne reste jamais
// seul en bout de la première (« Ce simulateur est / réservé… », Android 360).
// Phrases (souder) fait de la fin un seul morceau insécable, « est réservée aux
// membres NFI+. » : jamais « membres NFI+. » seul en dernière ligne. Dans une
// leçon, lecon.module.css le laisse insécable (corrigé le 23/12/2026).
const PHRASE = { article: 'murArticle', lecon: 'murLecon', simulateur: 'murSimulateur' } as const satisfies Record<Contenu, string>;
const phraseDuMur = (texte: string) => texte.replace(/est (?=réserv)/g, 'est\u00a0');

/**
 * Ce que montre le téléphone du mur d'un simulateur : l'outil que la personne
 * veut ouvrir, avec son résultat. Captures du site à la largeur d'un iPhone, à
 * refaire quand un simulateur change d'allure.
 */
const ECRANS: Record<string, { src: string; alt: string }> = {
  salaire: { src: '/premium/simulateur-salaire.webp', alt: 'Le simulateur de salaire ouvert sur un téléphone, avec le salaire net' },
  'interets-composes': { src: '/premium/simulateur-interets-composes.webp', alt: 'Le calculateur d’intérêts composés ouvert sur un téléphone, avec le capital final' },
  'budget-familial': { src: '/premium/simulateur-budget-familial.webp', alt: 'Le simulateur de budget familial ouvert sur un téléphone, avec le bilan du mois' },
};

/** La signature, le message du lieu, le bouton, le prix et la connexion : les mêmes mots sur les trois murs. */
function Mots({ contenu, suite, sombre = false }: { contenu: Contenu; suite?: string; sombre?: boolean }) {
  const { isSignedIn } = useAuth();
  const reglages = useReglages();
  const page = usePathname();
  const retour = encodeURIComponent(suite ?? page ?? '/');
  const discret = sombre ? 'text-[#b3b6bd]' : 'text-gray-500';
  // Le lien se touche sur 44 px de haut, sans écarter les lignes.
  const lien = `-my-3 inline-block py-3 font-semibold underline underline-offset-4 ${sombre ? 'text-white' : 'text-[#111]'}`;

  return (
    <div className="@container w-full text-center">
      <p className={`text-[length:min(1.625rem,calc(100cqi/10.4))] font-bold leading-[1.12] tracking-[-0.02em] sm:text-[length:min(2.25rem,calc(100cqi/10.4))] ${sombre ? 'text-white' : 'text-[#111]'}`}>
        <DeuxTons haut="La connaissance," bas="votre meilleur capital." />
      </p>
      <p className={`mx-auto mt-4 max-w-md text-[16px] leading-[1.65] sm:text-[17px] ${sombre ? 'text-[#b3b6bd]' : 'text-gray-600'}`}>
        <Phrases texte={phraseDuMur(reglages[PHRASE[contenu]])} />
      </p>
      <Link
        href="/plus/tarifs"
        className={`mx-auto mt-7 flex h-14 w-full max-w-sm items-center justify-center rounded-full text-[16px] font-semibold transition-colors ${
          sombre ? 'bg-white text-[#111] hover:bg-white/90' : 'bg-[#111] text-white hover:bg-black'
        }`}
      >
        Rejoindre NFI+
      </Link>
      <p className={`mt-3 text-[14px] ${discret}`}>{souder(`Dès ${prixFr(PRIX_UN_MOIS)} pour un mois`)}</p>
      <p className={`mt-2 text-[14px] ${discret}`}>
        {isSignedIn ? (
          <Link href="/compte" className={lien}>
            Mon compte
          </Link>
        ) : (
          <>
            {typographieFr('Déjà membre ?')}{' '}
            <Link href={`/connexion?next=${retour}`} className={lien}>
              Se connecter
            </Link>
          </>
        )}
      </p>
    </div>
  );
}

/** Ce qu'ouvre NFI+ : les coches alignées entre elles, dans un bloc centré (elles se décalaient avant le 27/12/2026). */
function Coches({ sombre = false, className }: { sombre?: boolean; className: string }) {
  return (
    <div className={`@container w-full ${className}`}>
      <ul className="mx-auto grid w-fit gap-x-10 gap-y-5 text-left @min-[27rem]:grid-cols-[auto_auto] @min-[27rem]:gap-y-3.5">
        {OUVRE.map((o) => (
          <li key={o.titre} className={`flex items-center gap-2.5 text-[16px] font-semibold ${sombre ? 'text-white' : 'text-[#111]'}`}>
            <Coche />
            {o.titre}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Dans un article : tout en noir, sous la carte de membre, au nom du lecteur s'il a un compte. */
function MurArticle({ suite }: { suite?: string }) {
  const { isSignedIn, profile } = useAuth();
  const nom = isSignedIn ? profile?.full_name?.trim() : '';
  return (
    <div className={`${styles.panneau} mt-7 pb-7 pt-11 text-white sm:mt-9 sm:pb-4 sm:pt-15`}>
      <CarteMembre
        surNoir
        libelle={nom ? 'Au nom de' : 'Membre'}
        valeur={nom || 'Votre nom'}
        className="mx-auto mb-9 max-w-[17.5rem] sm:mb-10 sm:max-w-[22.5rem]"
      />
      <Mots contenu="article" suite={suite} sombre />
      <Coches sombre className="mt-10 sm:mt-9" />
    </div>
  );
}

/** Dans une leçon : la photo du fleuve, puis les mots ; côte à côte dès que la colonne le permet. */
function MurLecon({ suite }: { suite?: string }) {
  const { photo } = useReglages();
  return (
    <div className="@container mt-6">
      <div className="@min-[40rem]:grid @min-[40rem]:grid-cols-2 @min-[40rem]:overflow-hidden @min-[40rem]:rounded-lg @min-[40rem]:border @min-[40rem]:border-gray-200 @min-[40rem]:bg-white">
        <PhotoDuFleuve
          photo={photo}
          taillesLarge="100vw"
          taillesHaut="480px"
          className="h-[13.25rem] w-full rounded-lg @min-[40rem]:h-full @min-[40rem]:min-h-[33rem] @min-[40rem]:rounded-none"
        />
        <div className="flex flex-col justify-center pt-8 @min-[40rem]:px-8 @min-[40rem]:py-12">
          <Mots contenu="lecon" suite={suite} />
          <Coches className="mt-10 @min-[40rem]:mt-8" />
        </div>
      </div>
    </div>
  );
}

/** Devant un simulateur : les mots, puis l'outil ouvert dans un téléphone (à gauche sur ordinateur). */
function MurSimulateur({ slug, suite }: { slug: string; suite?: string }) {
  const ecran = ECRANS[slug] ?? ECRANS.salaire!;
  return (
    <div className="flex flex-col items-center pb-6 lg:mx-auto lg:grid lg:max-w-5xl lg:grid-cols-[26rem_minmax(0,1fr)] lg:grid-rows-[1fr_auto] lg:gap-x-10 lg:pb-0">
      <div className="w-full lg:col-start-2 lg:self-end">
        <Mots contenu="simulateur" suite={suite} />
      </div>
      {/* Le mur ouvre la page : cette image est la plus grande de l'écran et se charge en priorité. */}
      <Iphone className="mt-11 w-[13.5rem] [--ombre-iphone:0_20px_44px_-14px_rgb(0_0_0/0.4)] lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:w-[16.5rem] lg:justify-self-center">
        <EcranDuSite src={ecran.src} alt={ecran.alt} sizes="(min-width: 1024px) 264px, 216px" priority />
      </Iphone>
      <Coches className="mt-10 lg:col-start-2 lg:mb-[4.5rem] lg:mt-8" />
    </div>
  );
}

/**
 * Le mur des contenus réservés. Les mêmes mots partout, une image par lieu
 * (choix du propriétaire, 27/12/2026) : la carte de membre dans un article, le fleuve
 * dans une leçon, le téléphone devant un simulateur. Avant, un même téléphone
 * montrait un article, même devant un simulateur.
 *
 * Depuis le 01/12/2026 (décision du propriétaire), un compte gratuit n'ouvre plus de
 * contenu réservé : le mur propose NFI+, et la connexion à qui est déjà membre.
 * Après la connexion, il revient sur la page qu'il lisait.
 */
export function PremiumPaywall({
  contenu = 'article',
  simulateur = '',
  suite,
}: {
  contenu?: Contenu;
  /** Le simulateur demandé (« salaire »), pour le montrer dans le téléphone. */
  simulateur?: string;
  /** Où revenir après la connexion ; la page lue par défaut. */
  suite?: string;
  /** Sans effet depuis le 27/12/2026 : le mur n'a plus de fondu. */
  fondu?: boolean;
}) {
  const { apercu } = useAuth();
  const mur = useRef<HTMLDivElement>(null);
  // Ouvert depuis l'écran « Fenêtres et murs » : la page va droit au mur.
  useEffect(() => {
    if (!apercu || lireDepart().viser !== 'mur') return;
    mur.current?.scrollIntoView({ block: 'start' });
    dejaVise();
  }, [apercu]);

  return (
    <div ref={mur} data-mur className="scroll-mt-36 lg:scroll-mt-48">
      {contenu === 'lecon' ? (
        <MurLecon suite={suite} />
      ) : contenu === 'simulateur' ? (
        <MurSimulateur slug={simulateur} suite={suite} />
      ) : (
        <MurArticle suite={suite} />
      )}
    </div>
  );
}
