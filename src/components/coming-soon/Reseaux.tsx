import type { ReactNode } from 'react';
import { Facebook, Instagram } from '@/components/icons/social';
import { defaultSocialLinks } from '@/lib/site-data';
import styles from './attente.module.css';

/** Dégradé d'Instagram, pour le logo à ses couleurs. */
const ID_DEGRADE_INSTAGRAM = 'nfi-attente-instagram';

/** Note de TikTok (celle du Footer). */
const NOTE_TIKTOK =
  'M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 00-.79-.05A6.34 6.34 0 003.15 15.2a6.34 6.34 0 0010.86 4.46V13.2a8.16 8.16 0 005.58 2.18v-3.44a4.85 4.85 0 01-1-.1 4.83 4.83 0 01-3.58-2.72V2.44h3.45a4.83 4.83 0 003.77 4.25v3.44a8.16 8.16 0 01-2.64-.44z';

/** Cadre de YouTube, le triangle découpé, puis le triangle seul. */
const CADRE_YOUTUBE =
  'M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z';
const TRIANGLE_YOUTUBE = 'M9.545 15.568V8.432L15.818 12l-6.273 3.568z';

function Logo({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

const RESEAUX: { nom: string; url: string | undefined; gris: ReactNode; couleur: ReactNode }[] = [
  {
    nom: 'Facebook',
    url: defaultSocialLinks.facebook,
    gris: <Facebook className={styles.gris} />,
    // Rond bleu de Facebook, « f » blanc.
    couleur: (
      <Logo className={styles.couleur}>
        <circle cx="12" cy="12" r="9.7" fill="#ffffff" />
        <path
          fill="#0866ff"
          d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z"
        />
      </Logo>
    ),
  },
  {
    nom: 'Instagram',
    url: defaultSocialLinks.instagram,
    gris: <Instagram className={styles.gris} />,
    couleur: <Instagram className={styles.couleur} fill={`url(#${ID_DEGRADE_INSTAGRAM})`} />,
  },
  {
    nom: 'YouTube',
    url: defaultSocialLinks.youtube,
    gris: (
      <Logo className={styles.gris}>
        <path fill="currentColor" d={CADRE_YOUTUBE} />
      </Logo>
    ),
    // Cadre rouge, triangle blanc.
    couleur: (
      <Logo className={styles.couleur}>
        <path fill="#ff0000" d={CADRE_YOUTUBE} />
        <path fill="#ffffff" d={TRIANGLE_YOUTUBE} />
      </Logo>
    ),
  },
  {
    nom: 'TikTok',
    url: defaultSocialLinks.tiktok,
    gris: (
      <Logo className={styles.gris}>
        <path fill="currentColor" d={NOTE_TIKTOK} />
      </Logo>
    ),
    // Note blanche, doublée de bleu et de rose comme le logo de TikTok.
    couleur: (
      <Logo className={styles.couleur}>
        <path fill="#25f4ee" d={NOTE_TIKTOK} transform="translate(-0.9 -0.9)" />
        <path fill="#fe2c55" d={NOTE_TIKTOK} transform="translate(0.9 0.9)" />
        <path fill="#ffffff" d={NOTE_TIKTOK} />
      </Logo>
    ),
  },
];

/**
 * Les quatre réseaux de la page d'attente : gris au repos, à leurs couleurs
 * au survol de la souris, au toucher et au clavier (demande du propriétaire du
 * 05/12/2026). Les logos de tiers gardent leurs couleurs d'origine.
 */
export function Reseaux() {
  return (
    <nav className={styles.reseaux} aria-label="NFI REPORT sur les réseaux sociaux">
      <svg className={styles.definitions} aria-hidden="true" focusable="false">
        <defs>
          <radialGradient id={ID_DEGRADE_INSTAGRAM} cx="0.3" cy="1.07" r="1.5">
            <stop offset="0" stopColor="#fdf497" />
            <stop offset="0.05" stopColor="#fdf497" />
            <stop offset="0.45" stopColor="#fd5949" />
            <stop offset="0.6" stopColor="#d6249f" />
            <stop offset="0.9" stopColor="#285aeb" />
          </radialGradient>
        </defs>
      </svg>
      {RESEAUX.filter((r) => Boolean(r.url)).map(({ nom, url, gris, couleur }) => (
        <a key={nom} className={styles.reseau} href={url} target="_blank" rel="noopener noreferrer" aria-label={`NFI REPORT sur ${nom}`}>
          {gris}
          {couleur}
        </a>
      ))}
    </nav>
  );
}
