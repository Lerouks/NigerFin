'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { PREMIUM_MONTHLY_PRICE, CURRENCY } from '@/config/pricing';

interface PremiumPaywallProps {
  articleTitle?: string;
}

/**
 * Inline paywall block for premium articles.
 * Replaces the old PremiumOverlay popup with a clean, Bloomberg-inspired
 * in-article wall: gradient fade on text → slogan → mockup → CTA.
 *
 * Mounted inside ArticleContent when access is denied.
 *
 * Depuis le 01/12/2026 (décision de Raouf), un compte gratuit n'ouvre plus
 * d'article Premium : le mur propose l'abonnement, et la connexion à qui est
 * déjà abonné. Après la connexion, il revient sur cet article.
 */
export function PremiumPaywall({ articleTitle }: PremiumPaywallProps) {
  const { isSignedIn } = useAuth();
  const retour = encodeURIComponent(usePathname() ?? '/');

  return (
    <div className="relative">
      {/* Gradient fade over truncated text */}
      <div className="absolute -top-32 inset-x-0 h-32 bg-linear-to-t from-white to-transparent pointer-events-none" />

      {/* Paywall content */}
      <div className="flex flex-col items-center text-center pt-8 pb-12 px-4">
        {/* Slogan */}
        <p className="text-[11px] sm:text-[13px] font-bold tracking-[0.25em] uppercase text-[#111] mb-8">
          La connaissance, votre meilleur capital
        </p>

        {/* Mockup phone */}
        <div className="relative w-48 sm:w-56 md:w-64 mb-8">
          <Image
            src="/images/mockup-phone.png"
            alt="NFI Report sur mobile"
            width={800}
            height={1000}
            className="w-full h-auto"
            priority={false}
          />
        </div>

        {/* Article title preview */}
        {articleTitle && (
          <p className="text-[14px] text-gray-500 mb-2 max-w-sm line-clamp-2">
            &laquo; {articleTitle} &raquo;
          </p>
        )}

        {/* Message */}
        <p className="text-[15px] sm:text-[17px] text-gray-600 mb-6 max-w-md leading-relaxed text-balance">
          Passez en Premium pour accéder à l’intégralité de nos analyses et contenus exclusifs.
        </p>

        {/* Primary CTA */}
        <Link
          href="/pricing"
          className="inline-flex w-full max-w-sm items-center justify-center gap-2 bg-[#111] text-white px-5 py-3.5 rounded-lg text-[15px] leading-snug text-center font-semibold hover:bg-black active:scale-[0.98] transition-all"
        >
          <span>
            S’abonner{'\u00a0'}: à partir de{' '}
            <span className="whitespace-nowrap">{`${PREMIUM_MONTHLY_PRICE.toLocaleString('fr-FR')}\u00a0${CURRENCY}/mois`}</span>
          </span>
        </Link>

        {/* Secondary links */}
        <div className="flex items-center gap-4 mt-4 text-[13px]">
          {!isSignedIn && (
            <>
              <Link
                href={`/connexion?next=${retour}`}
                className="text-gray-500 hover:text-[#111] font-medium transition-colors"
              >
                {'Déjà un compte\u00a0? Se connecter'}
              </Link>
            </>
          )}
          {isSignedIn && (
            <Link
              href="/compte"
              className="text-gray-500 hover:text-[#111] font-medium transition-colors"
            >
              Gérer mon abonnement
            </Link>
          )}
        </div>

        {/* Ce que donne l'abonnement : une ligne par avantage sur téléphone, une seule
            ligne avec des points de séparation dès qu'il y a la place (jamais un point
            resté seul en bout de ligne). */}
        <ul className="mt-8 flex flex-col items-center gap-1 sm:flex-row sm:justify-center sm:gap-0 text-[12px] text-gray-500">
          {['Analyses complètes', 'Simulateurs Premium', 'Newsletters exclusives'].map((avantage, i) => (
            <li key={avantage} className="flex items-center">
              {i > 0 && (
                <span className="hidden sm:inline px-3" aria-hidden="true">
                  ·
                </span>
              )}
              {avantage}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
