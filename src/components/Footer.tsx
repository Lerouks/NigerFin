import type { ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Mail, Phone, MapPin } from 'lucide-react';
import { Facebook, Twitter, Linkedin, Instagram, Youtube } from '@/components/icons/social';
import { defaultSocialLinks, defaultContactEmail } from '@/lib/site-data';
import { FOOTER_ENTRIES } from '@/lib/navigation';
import { BoutonChoixCookies } from '@/components/BoutonChoixCookies';

const TRACE_TIKTOK =
  'M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 00-.79-.05A6.34 6.34 0 003.15 15.2a6.34 6.34 0 0010.86 4.46V13.2a8.16 8.16 0 005.58 2.18v-3.44a4.85 4.85 0 01-1-.1 4.83 4.83 0 01-3.58-2.72V2.44h3.45a4.83 4.83 0 003.77 4.25v3.44a8.16 8.16 0 01-2.64-.44z';

/** TikTok en vraies couleurs : le tracé blanc, doublé de son bleu et de son rose décalés. */
function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d={TRACE_TIKTOK} fill="#25F4EE" transform="translate(-0.9 -0.9)" />
      <path d={TRACE_TIKTOK} fill="#FE2C55" transform="translate(0.9 0.9)" />
      <path d={TRACE_TIKTOK} fill="#FFFFFF" />
    </svg>
  );
}

/**
 * Les logos des réseaux gardent leurs vraies couleurs : ce sont des logos de
 * tiers, hors de la palette noir et gris de NFI. Le propriétaire, 05/12/2026 : « arrete
 * ce n'est pas une regle permanente de mettre tout tout tout en noir et
 * blanc ». Le blanc du « f » de Facebook, du triangle de YouTube et des
 * lettres de LinkedIn vient d'une forme blanche glissée sous le logo, comme
 * sur l'ancienne page d'attente ; Instagram prend son dégradé officiel.
 */
const COULEURS_RESEAUX: Record<string, { classe: string; fond?: ReactNode; degrade?: boolean }> = {
  Facebook: { classe: 'text-[#1877F2]', fond: <circle cx="12" cy="12" r="9.6" /> },
  Twitter: { classe: 'text-white' },
  LinkedIn: { classe: 'text-[#0A66C2]', fond: <rect x="3" y="3" width="18" height="18" /> },
  Instagram: { classe: '', degrade: true },
  YouTube: { classe: 'text-[#FF0000]', fond: <rect x="9.1" y="8" width="7.4" height="8" /> },
  TikTok: { classe: '' },
};

export function Footer() {
  const socialLinks = defaultSocialLinks;
  const contactEmail = defaultContactEmail;

  const socialItems = [
    { icon: Facebook, label: 'Facebook', url: socialLinks.facebook },
    { icon: Twitter, label: 'Twitter', url: socialLinks.twitter },
    { icon: Linkedin, label: 'LinkedIn', url: socialLinks.linkedin },
    { icon: Instagram, label: 'Instagram', url: socialLinks.instagram },
    { icon: Youtube, label: 'YouTube', url: socialLinks.youtube },
    { icon: TikTokIcon, label: 'TikTok', url: socialLinks.tiktok },
  ].filter((item) => item.url);

  return (
    <footer className="bg-[#111] text-white text-center lg:text-left">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        {/* Sous 1024 px (téléphone et iPad tenu en hauteur) : tout centré,
            Rubriques et Société côte à côte (choix du propriétaire du 03/12/2026). Dès
            1024 px (ordinateur, iPad en largeur) : quatre colonnes alignées à
            gauche. En dessous, elles étaient trop serrées : présentation sur six
            lignes, adresse mail au ras du bord à 768 px. */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4 lg:gap-10 mb-10">
          <div className="col-span-2 lg:col-span-1">
            <div className="flex items-center justify-center gap-3 mb-1 lg:justify-start">
              {/* 44 px de large (14/12/2026) : à 24 px, les traits fins du logo se fondaient en gris
                  (le propriétaire : « le logo n'est pas clair »). Copie de 132 × 100 px, trois fois la taille
                  affichée, tirée du logo maître détouré, nette sur iPhone comme sur Mac. Texte de
                  remplacement vide : le nom écrit juste à côté le dit déjà, un lecteur d'écran ne
                  l'entend qu'une fois. */}
              <Image
                src="/logo-pied.png"
                alt=""
                width={44}
                height={33}
                className="shrink-0"
                unoptimized
              />
              {/* Un paragraphe, pas un titre : le pied de page n'ajoute aucun titre au plan de la page (23/12/2026). */}
              <p className="font-[family-name:var(--font-playfair)] text-[20px] font-bold tracking-[0.01em]">NFI&nbsp;REPORT</p>
            </div>
            {/* Trois groupes de sens qui ne se coupent jamais (07/12/2026) : « économiques et
                financières », « pour le Niger » et « et l’Afrique de l’Ouest ». Aucune ligne ne
                finit sur « et » ou « pour » (« économiques et / financières » sur iPhone,
                « financières pour / le Niger » sur ordinateur), et le téléphone comme l’ordinateur
                coupent entre ces groupes, mesuré de 320 à 1440 px dans Chromium et WebKit. */}
            <p className="text-white/55 text-[13px] leading-relaxed text-balance">
              Votre source d’informations économiques&nbsp;et&nbsp;financières
              pour&nbsp;le&nbsp;Niger et&nbsp;l’Afrique&nbsp;de&nbsp;l’Ouest.
            </p>
          </div>

          <nav aria-labelledby="pied-rubriques">
            <p id="pied-rubriques" className="text-[13px] font-semibold text-white/60 mb-5">
              Rubriques
            </p>
            {/*
              Rubriques DERIVEES de la source unique navigation.ts. Les six liens
              etaient ecrits a la main ici, et divergeaient deja du Header (les
              simulateurs manquaient). La page Marchés, qui n'était plus que dans
              le pied de page, est supprimée le 02/12/2026 (renvoi vers Finance).
            */}
            <ul className="space-y-0.5 text-[13px]">
              {FOOTER_ENTRIES.map((entry) => (
                <li key={entry.path}>
                  <Link
                    prefetch={false}
                    href={entry.path}
                    className="inline-block py-1 text-white/60 hover:text-white transition-colors"
                  >
                    {entry.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-labelledby="pied-societe">
            <p id="pied-societe" className="text-[13px] font-semibold text-white/60 mb-5">
              Société
            </p>
            <ul className="space-y-0.5 text-[13px]">
              <li>
                {/* Le nom de la page, celui de son titre (23/12/2026). */}
                <Link prefetch={false} href="/about" className="inline-block py-1 text-white/60 hover:text-white transition-colors">
                  À propos
                </Link>
              </li>
              <li>
                {/* La newsletter par son nom (décision du propriétaire du 28/12/2026),
                    sur une seule ligne dans la colonne étroite du téléphone. */}
                <Link prefetch={false} href="/newsletter" className="inline-block py-1 text-white/60 hover:text-white transition-colors">
                  Le&nbsp;Relevé&nbsp;NFI
                </Link>
              </li>
              <li>
                <Link prefetch={false} href="/contact" className="inline-block py-1 text-white/60 hover:text-white transition-colors">
                  Contact
                </Link>
              </li>
              <li>
                <Link prefetch={false} href="/publicite" className="inline-block py-1 text-white/60 hover:text-white transition-colors">
                  Publicité
                </Link>
              </li>
              <li>
                <Link prefetch={false} href="/mentions-legales" className="inline-block py-1 text-white/60 hover:text-white transition-colors">
                  Mentions légales
                </Link>
              </li>
            </ul>
          </nav>

          <div className="col-span-2 lg:col-span-1">
            <p className="text-[13px] font-semibold text-white/60 mb-5">
              Suivez-nous
            </p>
            <div className="flex justify-center gap-3 mb-4 lg:justify-start">
              {/* Dégradé officiel d'Instagram, pour son logo ci-dessous. */}
              <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
                <defs>
                  <radialGradient id="nfi-pied-degrade-instagram" cx="0.3" cy="1.07" r="1.5">
                    <stop offset="0" stopColor="#fdf497" />
                    <stop offset="0.05" stopColor="#fdf497" />
                    <stop offset="0.45" stopColor="#fd5949" />
                    <stop offset="0.6" stopColor="#d6249f" />
                    <stop offset="0.9" stopColor="#285aeb" />
                  </radialGradient>
                </defs>
              </svg>
              {socialItems.length > 0 ? (
                socialItems.map(({ icon: Icon, label, url }) => {
                  const { classe, fond, degrade } = COULEURS_RESEAUX[label] ?? { classe: 'text-white' };
                  return (
                    <a
                      key={label}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="relative w-9 h-9 bg-white/6 rounded-full flex items-center justify-center after:absolute after:-inset-1 after:rounded-full hover:bg-white/12 transition-all duration-200 hover:scale-110"
                      aria-label={label}
                    >
                      {fond ? (
                        <svg viewBox="0 0 24 24" fill="#FFFFFF" className="absolute h-[18px] w-[18px]" aria-hidden="true">
                          {fond}
                        </svg>
                      ) : null}
                      <Icon
                        className={`relative h-[18px] w-[18px] ${classe}`}
                        {...(degrade ? { fill: 'url(#nfi-pied-degrade-instagram)' } : {})}
                      />
                    </a>
                  );
                })
              ) : null}
            </div>
            <div className="space-y-0.5">
              <a
                href={`mailto:${contactEmail}`}
                className="text-white/55 hover:text-white/85 transition-colors text-[13px] flex items-center justify-center gap-2 py-1 lg:justify-start"
              >
                <Mail className="w-4 h-4 shrink-0" />
                {contactEmail}
              </a>
              <a
                href="tel:+22791707194"
                className="text-white/55 hover:text-white/85 transition-colors text-[13px] flex items-center justify-center gap-2 py-1 lg:justify-start"
              >
                <Phone className="w-4 h-4 shrink-0" />
                +227&nbsp;91&nbsp;70&nbsp;71&nbsp;94
              </a>
              <p className="text-white/55 text-[13px] flex items-start justify-center gap-2 py-1 lg:justify-start">
                <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                {/* Deux lignes en bloc, jamais un <br> dans un élément flexible : Safari
                    réduisait alors le bloc à sa largeur minimale et coupait l'adresse sur
                    quatre lignes. Sous 1024 px : le bloc garde la largeur de sa plus longue
                    ligne (flex-none), centré avec l'icône. Au-delà : toute la largeur. */}
                <span className="min-w-0 flex-none text-left lg:flex-1">
                  <span className="block">Quartier Plateau</span>
                  <span className="block">8001&nbsp;Niamey, Niger</span>
                </span>
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-white/6 pt-8">
          <div className="flex flex-col items-center gap-3 text-[12px] text-white/55 lg:flex-row lg:items-center lg:justify-between">
            {/* L'année est calculée sur le serveur, puis de nouveau dans le navigateur :
                autour du 1er janvier, une page gardée en cache garde l'année d'avant.
                React garde alors le texte du serveur sans signaler d'écart, et
                l'année se met à jour au prochain calcul de la page (23/12/2026). */}
            <p suppressHydrationWarning>&copy; {new Date().getFullYear()} NFI&nbsp;REPORT. Tous droits réservés.</p>
            {/* Pleine largeur sur téléphone : sans cela, Safari calcule la largeur de
                la rangée sans ses espacements et renvoie « Plan du site » à la ligne. */}
            <div className="flex w-full flex-wrap justify-center gap-x-6 lg:w-auto lg:justify-start">
              {/* Deux groupes : sur un écran de 320 px, les liens passent par trois
                  puis par deux, au lieu de laisser « Plan du site » seul sur sa ligne.
                  « Choix des cookies » rouvre le bandeau pour changer d'avis. */}
              <span className="flex flex-wrap justify-center gap-x-6">
                <Link prefetch={false} href="/confidentialite" className="inline-block py-1 hover:text-white/85 transition-colors">
                  Confidentialité
                </Link>
                <Link prefetch={false} href="/cookies" className="inline-block py-1 hover:text-white/85 transition-colors">
                  Cookies
                </Link>
                <BoutonChoixCookies className="cursor-pointer whitespace-nowrap py-1 hover:text-white/85 transition-colors" />
              </span>
              <span className="flex flex-wrap justify-center gap-x-6">
                <Link prefetch={false} href="/cgu" className="inline-block py-1 hover:text-white/85 transition-colors">
                  CGU
                </Link>
                <Link prefetch={false} href="/cgv" className="inline-block py-1 hover:text-white/85 transition-colors">
                  CGV
                </Link>
                <Link prefetch={false} href="/plan-du-site" className="inline-block py-1 hover:text-white/85 transition-colors">
                  Plan du site
                </Link>
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
