import { headers } from 'next/headers';
import { Facebook, Instagram, Youtube } from '@/components/icons/social';
import { defaultSocialLinks } from '@/lib/site-data';
import { WaitlistForm } from './WaitlistForm';
import { ReglageAffiche } from './ReglageAffiche';
import { ID_BAS_ATTENTE, ID_PAGE_ATTENTE, SCRIPT_PREMIER_AFFICHAGE } from './reserve-affiche';
import styles from './attente.module.css';

/** Icône TikTok (identique à celle du Footer, non fournie par le pack lucide). */
function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 00-.79-.05A6.34 6.34 0 003.15 15.2a6.34 6.34 0 0010.86 4.46V13.2a8.16 8.16 0 005.58 2.18v-3.44a4.85 4.85 0 01-1-.1 4.83 4.83 0 01-3.58-2.72V2.44h3.45a4.83 4.83 0 003.77 4.25v3.44a8.16 8.16 0 01-2.64-.44z" />
    </svg>
  );
}

/** Les quatre réseaux, en gris clair comme le reste de la page (choix du 05/12/2026). */
const RESEAUX = [
  { nom: 'Facebook', Icone: Facebook, url: defaultSocialLinks.facebook },
  { nom: 'Instagram', Icone: Instagram, url: defaultSocialLinks.instagram },
  { nom: 'YouTube', Icone: Youtube, url: defaultSocialLinks.youtube },
  { nom: 'TikTok', Icone: TikTokIcon, url: defaultSocialLinks.tiktok },
].filter((r) => Boolean(r.url));

/**
 * Page d'attente du pré-lancement, version « le fleuve » (maquette A, choisie
 * par Raouf le 05/12/2026, à la place de « l'atlas » du 26/11).
 *
 * - Une affiche : la photo du fleuve Niger à Niamey, entière, NFI REPORT dans
 *   le ciel et la phrase sur l'eau, puis l'inscription dessous.
 * - Une seule page : tout tient dans l'écran, sans défiler, de l'iPhone SE à
 *   l'écran 2560. La photo prend la place que laisse l'inscription
 *   (ReglageAffiche) et n'est jamais recadrée.
 * - Pas de crédit sous la photo : il est dans la politique de confidentialité,
 *   où mène le lien de la page (choix de Raouf).
 */
export async function ComingSoon() {
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <main id={ID_PAGE_ATTENTE} className={styles.page}>
      <section className={styles.scene}>
        <figure className={styles.affiche}>
          {/* eslint-disable-next-line @next/next/no-img-element -- trois tailles déjà prêtes dans public/attente : rien à optimiser à la volée. */}
          <img
            className={styles.photo}
            src="/attente/fleuve-1400.webp"
            srcSet="/attente/fleuve-800.webp 800w, /attente/fleuve-1400.webp 1400w, /attente/fleuve-2400.webp 2400w"
            sizes="(min-width: 768px) 70vw, 100vw"
            width={2400}
            height={1800}
            alt="Le fleuve Niger à Niamey au coucher du soleil, en noir et blanc"
            fetchPriority="high"
          />
          <h1 className={styles.marque}>NFI&nbsp;REPORT</h1>
          <p className={styles.lede}>
            On vous explique l’économie <span className={styles.nw}>et la finance du Niger.</span>
          </p>
        </figure>
      </section>

      <section id={ID_BAS_ATTENTE} className={styles.bas}>
        <p className={styles.annonce}>Le site ouvre bientôt.</p>
        <WaitlistForm />
        {/* La page recueille une adresse : qui la donne doit pouvoir lire qui la
            recueille. Ces pages restent ouvertes en pré-lancement. */}
        <p className={styles.mention}>
          <span className={styles.nw}>Votre adresse ne sert</span>{' '}
          <span className={styles.nw}>qu’à vous prévenir de l’ouverture.</span>
        </p>
        <a href="/confidentialite" className={styles.confid}>
          Politique de confidentialité
        </a>
        <nav className={styles.reseaux} aria-label="NFI REPORT sur les réseaux sociaux">
          {RESEAUX.map(({ nom, Icone, url }) => (
            <a key={nom} href={url} target="_blank" rel="noopener noreferrer" aria-label={`NFI REPORT sur ${nom}`}>
              <Icone />
            </a>
          ))}
        </nav>
      </section>

      {/* Avant le premier affichage : la photo prend tout de suite sa taille. */}
      <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCRIPT_PREMIER_AFFICHAGE }} />
      <ReglageAffiche />
    </main>
  );
}
