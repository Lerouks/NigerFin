import Link from 'next/link';
import Image from 'next/image';
import { Mail, Phone, MapPin } from 'lucide-react';
import { Facebook, Twitter, Linkedin, Instagram, Youtube } from '@/components/icons/social';
import { defaultSocialLinks, defaultContactEmail } from '@/lib/site-data';
import { FOOTER_ENTRIES } from '@/lib/navigation';
import { BoutonChoixCookies } from '@/components/BoutonChoixCookies';

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 00-.79-.05A6.34 6.34 0 003.15 15.2a6.34 6.34 0 0010.86 4.46V13.2a8.16 8.16 0 005.58 2.18v-3.44a4.85 4.85 0 01-1-.1 4.83 4.83 0 01-3.58-2.72V2.44h3.45a4.83 4.83 0 003.77 4.25v3.44a8.16 8.16 0 01-2.64-.44z" />
    </svg>
  );
}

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
            Rubriques et Société côte à côte (choix de Raouf du 03/12/2026). Dès
            1024 px (ordinateur, iPad en largeur) : quatre colonnes alignées à
            gauche. En dessous, elles étaient trop serrées : présentation sur six
            lignes, adresse mail au ras du bord à 768 px. */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4 lg:gap-10 mb-10">
          <div className="col-span-2 lg:col-span-1">
            <div className="flex items-center justify-center gap-2.5 mb-1 lg:justify-start">
              {/* Copie de 72 × 52 px (trois fois la taille affichée) : l'original de 597 × 428 px pesait 18 Ko pour 24 px de large. */}
              <Image
                src="/logo-pied.png"
                alt="NFI Report"
                width={24}
                height={17}
                className="shrink-0"
                unoptimized
              />
              <h3 className="font-[family-name:var(--font-playfair)] text-[20px] font-bold tracking-[0.01em]">NFI&nbsp;REPORT</h3>
            </div>
            {/* Lignes équilibrées : jamais « de l’Ouest. » seul en dernière ligne. */}
            <p className="text-white/55 text-[13px] leading-relaxed text-balance">
              Votre source d’informations économiques et financières pour le Niger et
              l’Afrique&nbsp;de&nbsp;l’Ouest.
            </p>
          </div>

          <div>
            <h4 className="text-[13px] font-semibold text-white/60 mb-5">
              Rubriques
            </h4>
            {/*
              Rubriques DERIVEES de la source unique navigation.ts. Les six liens
              etaient ecrits a la main ici, et divergeaient deja du Header (les
              simulateurs manquaient). La page Marchés, qui n'était plus que dans
              le pied de page, est supprimée le 02/12/2026 (renvoi vers Finance).
            */}
            <ul className="space-y-2.5 text-[13px]">
              {FOOTER_ENTRIES.map((entry) => (
                <li key={entry.path}>
                  <Link
                    href={entry.path}
                    className="text-white/60 hover:text-white transition-colors"
                  >
                    {entry.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-[13px] font-semibold text-white/60 mb-5">
              Société
            </h4>
            <ul className="space-y-2.5 text-[13px]">
              <li>
                <Link href="/about" className="text-white/60 hover:text-white transition-colors">
                  Qui sommes-nous
                </Link>
              </li>
              <li>
                <Link href="/contact" className="text-white/60 hover:text-white transition-colors">
                  Contact
                </Link>
              </li>
              <li>
                <Link href="/publicite" className="text-white/60 hover:text-white transition-colors">
                  Publicité
                </Link>
              </li>
              <li>
                <Link href="/mentions-legales" className="text-white/60 hover:text-white transition-colors">
                  Mentions légales
                </Link>
              </li>
            </ul>
          </div>

          <div className="col-span-2 lg:col-span-1">
            <h4 className="text-[13px] font-semibold text-white/60 mb-5">
              Suivez-nous
            </h4>
            <div className="flex justify-center gap-3 mb-5 lg:justify-start">
              {socialItems.length > 0 ? (
                socialItems.map(({ icon: Icon, label, url }) => (
                  <a
                    key={label}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-9 h-9 bg-white/6 rounded-full flex items-center justify-center hover:bg-gold/20 hover:text-gold transition-all duration-200 hover:scale-110"
                    aria-label={label}
                  >
                    <Icon className="w-4 h-4" />
                  </a>
                ))
              ) : null}
            </div>
            <div className="space-y-2.5">
              <a
                href={`mailto:${contactEmail}`}
                className="text-white/55 hover:text-white/85 transition-colors text-[13px] flex items-center justify-center gap-2 lg:justify-start"
              >
                <Mail className="w-4 h-4 shrink-0" />
                {contactEmail}
              </a>
              <a
                href="tel:+22791707194"
                className="text-white/55 hover:text-white/85 transition-colors text-[13px] flex items-center justify-center gap-2 lg:justify-start"
              >
                <Phone className="w-4 h-4 shrink-0" />
                +227&nbsp;91&nbsp;70&nbsp;71&nbsp;94
              </a>
              <p className="text-white/55 text-[13px] flex items-start justify-center gap-2 lg:justify-start">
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
          <div className="flex flex-col items-center gap-4 text-[12px] text-white/55 lg:flex-row lg:items-center lg:justify-between">
            <p>&copy; {new Date().getFullYear()} NFI&nbsp;REPORT. Tous droits réservés.</p>
            {/* Pleine largeur sur téléphone : sans cela, Safari calcule la largeur de
                la rangée sans ses espacements et renvoie « Plan du site » à la ligne. */}
            <div className="flex w-full flex-wrap justify-center gap-x-6 gap-y-2 lg:w-auto lg:justify-start">
              {/* Deux groupes : sur un écran de 320 px, les liens passent par trois
                  puis par deux, au lieu de laisser « Plan du site » seul sur sa ligne.
                  « Choix des cookies » rouvre le bandeau pour changer d'avis. */}
              <span className="flex gap-x-6">
                <Link href="/confidentialite" className="hover:text-white/85 transition-colors">
                  Confidentialité
                </Link>
                <Link href="/cookies" className="hover:text-white/85 transition-colors">
                  Cookies
                </Link>
                <BoutonChoixCookies className="cursor-pointer whitespace-nowrap hover:text-white/85 transition-colors" />
              </span>
              <span className="flex gap-x-6">
                <Link href="/cgu" className="hover:text-white/85 transition-colors">
                  CGU
                </Link>
                <Link href="/plan-du-site" className="hover:text-white/85 transition-colors">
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
