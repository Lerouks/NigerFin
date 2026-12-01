'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Check, Mail, FileText, Wrench, GraduationCap, Bell, Download,
  ArrowRight, Sparkles,
} from 'lucide-react';
import { BILLING_OPTIONS, formatPrice, PREMIUM_MONTHLY_PRICE } from '@/config/pricing';
import { paragrapheFr, typographieFr } from '@/lib/typographie-fr';

const SCREENSHOTS = [
  {
    src: '/premium/marches.webp',
    alt: 'Page Marchés - cours BRVM, devises, matières premières',
    label: 'Cours marchés',
    desc: 'Cours BRVM, devises FCFA / EUR / USD et matières premières (or, pétrole, uranium) mis à jour plusieurs fois par jour. Les chiffres qui pèsent sur votre pouvoir d’achat et vos placements.',
  },
  {
    src: '/premium/article-premium.webp',
    alt: 'Article Premium - Banques nigériennes sous pression',
    label: 'Article Premium',
    desc: 'Analyses inédites : banques nigériennes, matières premières stratégiques, stratégies d’investissement en Afrique de l’Ouest. Écrites pour être lues en 5 minutes, pas pour remplir un site.',
  },
  {
    src: '/premium/outil-budget.webp',
    alt: 'Simulateur Budget familial : taux d’épargne, répartition des dépenses',
    label: 'Budget familial',
    desc: 'Entrez vos revenus et dépenses. Obtenez votre taux d’épargne, votre répartition par poste et des recommandations concrètes pour passer à 15‑20 % d’épargne. Export PDF inclus.',
  },
];

const BENEFITS = [
  {
    icon: Mail,
    title: 'La newsletter en entier',
    desc: 'Vous la recevez en intégralité, quand l’abonné gratuit n’en\u00a0lit\u00a0que\u00a0le\u00a0début.',
  },
  {
    icon: FileText,
    title: 'Articles et analyses illimités',
    desc: 'Toute la rubrique Premium débloquée : banques, économie régionale et marchés africains.',
  },
  {
    icon: Wrench,
    title: 'Simulateurs Premium avancés',
    desc: 'Salaire net, budget familial et\u00a0intérêts composés, avec\u00a0une analyse détaillée\u00a0de\u00a0vos\u00a0chiffres.',
  },
  {
    icon: Download,
    title: 'Téléchargement PDF des analyses',
    desc: 'Emportez vos analyses budget, salaire et investissement en PDF, prêtes à imprimer ou partager.',
  },
  {
    icon: GraduationCap,
    title: 'Cours d’éducation financière',
    desc: 'Modules complets : épargne, investissement, BRVM, crypto, devises. Apprenez à votre rythme.',
  },
  {
    icon: Bell,
    title: 'Alertes temps réel',
    desc: 'Notifications sur les actus économiques majeures qui impactent votre portefeuille.',
  },
];

const FAQ = [
  {
    q: 'Comment je paie ?',
    a: 'Mobile Money (Airtel, Moov) ou carte Visa, Mastercard, American Express.',
  },
  {
    q: 'Y a-t-il un engagement ?',
    a: 'Aucun. Vous payez une seule fois pour la durée choisie : pas d’abonnement à résilier. L’accès prend fin à l’échéance, sauf si vous le renouvelez vous-même.',
  },
  {
    q: 'Y a-t-il un essai gratuit ?',
    a: 'Pas pour le moment.',
  },
  {
    q: 'Que recouvre exactement Premium ?',
    a: 'Tout : articles et analyses illimités, simulateurs Premium avec PDF, cours d’éducation financière, alertes, et la\u00a0newsletter\u00a0en\u00a0intégralité.',
  },
];

// Bloc de page : il s'affichait en fondu, il apparaît d'un coup depuis le 01/12/2026.

function FadeUp({
  children,
  className = '',
}: {
  children: React.ReactNode;
  /** Ancien délai d'apparition, sans effet depuis le 01/12/2026. */
  delay?: number;
  className?: string;
}) {
  return (
    // Plus d'apparition en fondu (01/12/2026) : elle se rejouait à chaque visite
    // et à chaque retour arrière. Le bloc s'affiche d'un coup.
    <div className={className || undefined}>
      {children}
    </div>
  );
}

// iPhone mockup component
// Next.js Image optim active (WebP/AVIF auto-served selon le navigateur).
// Avant : 4.7 MB de PNG sur /premium. Apres : ~1 MB d'AVIF/WebP servis par le CDN.

function IPhoneMockup({
  src,
  alt,
  className = '',
  priority = false,
}: {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <div
      className={`relative h-[600px] w-[280px] shrink-0 sm:h-[680px] sm:w-[320px] ${className}`}
    >
      {/* Outer titanium frame (iPhone 16 Pro style) */}
      <div
        className="relative h-full w-full rounded-[3rem] p-[3px] shadow-[0_45px_90px_-25px_rgba(0,0,0,0.55),0_15px_35px_-10px_rgba(0,0,0,0.25)]"
        style={{
          background:
            'linear-gradient(135deg, #4a4a4a 0%, #1a1a1a 40%, #2a2a2a 100%)',
        }}
      >
        {/* Inner bezel */}
        <div className="relative h-full w-full overflow-hidden rounded-[2.85rem] bg-black p-[6px]">
          {/* Screen */}
          <div className="relative h-full w-full overflow-hidden rounded-[2.4rem] bg-white">
            {/* Dynamic Island */}
            <div className="absolute left-1/2 top-2 z-20 flex h-[26px] w-[100px] -translate-x-1/2 items-center justify-end rounded-full bg-black pr-2.5">
              <div className="h-2 w-2 rounded-full bg-foreground ring-[1px] ring-[#3a3a3a]/60" />
            </div>
            {/* Screenshot */}
            <Image
              src={src}
              alt={alt}
              width={900}
              height={1955}
              sizes="(max-width: 640px) 280px, 320px"
              quality={85}
              className="absolute inset-0 w-full h-full object-cover object-top"
              priority={priority}
              loading={priority ? undefined : 'lazy'}
            />
            {/* Subtle screen reflection */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 z-10 rounded-[2.4rem]"
              style={{
                background:
                  'linear-gradient(135deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0) 35%, rgba(255,255,255,0) 65%, rgba(255,255,255,0.04) 100%)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Power button (right) */}
      <div
        className="absolute right-[-3px] top-[140px] h-[60px] w-[3px] rounded-r-sm"
        style={{ background: 'linear-gradient(to right, #1a1a1a, #2c2c2c)' }}
      />
      {/* Action button (left) */}
      <div
        className="absolute left-[-3px] top-[90px] h-[24px] w-[3px] rounded-l-sm"
        style={{ background: 'linear-gradient(to left, #1a1a1a, #2c2c2c)' }}
      />
      {/* Volume up (left) */}
      <div
        className="absolute left-[-3px] top-[130px] h-[44px] w-[3px] rounded-l-sm"
        style={{ background: 'linear-gradient(to left, #1a1a1a, #2c2c2c)' }}
      />
      {/* Volume down (left) */}
      <div
        className="absolute left-[-3px] top-[185px] h-[44px] w-[3px] rounded-l-sm"
        style={{ background: 'linear-gradient(to left, #1a1a1a, #2c2c2c)' }}
      />
    </div>
  );
}

// ─── Hero ─────────────────────────────────────────────────────────────────────
// Note : parallax scroll-driven (rotate/scale/y) retire en meme temps que la
// suppression de framer-motion (perf C-7). Le phone reste statique, propre et
// pixel-sharp sur toutes les resolutions.

function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-background pb-20 pt-10 sm:pt-16 lg:pt-20">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:px-8">
        {/* Text column */}
        <div className="lg:col-span-7 lg:pr-8">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-gold/10 px-3 py-1.5 text-[12px] font-medium text-gold ring-1 ring-gold/20">
            <Sparkles className="h-3.5 w-3.5" />
            Membres Premium NFI Report
          </div>

          <h1 className="text-[1.875rem] min-[360px]:text-[2.5rem] font-bold leading-[1.05] tracking-tight text-foreground sm:text-[3.5rem] lg:text-[4.5rem]">
            La{'\u00a0'}connaissance,
            <br />
            <span className="text-gold">votre meilleur capital.</span>
          </h1>

          <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-gray-600 sm:text-[19px]">
            {/* Deux blocs : la seconde phrase commence toujours en début de ligne
                (mesuré de 320 à 1 440 px, elle tombait en fin de ligne). */}
            <span className="block">{paragrapheFr('Pour les jeunes qui veulent savoir, agir et investir en Afrique de l\u2019Ouest.')}</span>
            <span className="block">{paragrapheFr('Newsletters, analyses, simulateurs et téléchargements PDF. Tout est dans Premium.')}</span>
          </p>

          <div className="mt-10 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <Link
              href="/pricing"
              className="group inline-flex items-center gap-2 rounded-full bg-foreground px-7 py-4 text-[15px] font-semibold text-white shadow-lg transition hover:bg-black hover:shadow-xl"
            >
              Devenir Premium
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </Link>
            <div className="text-[13px] text-gray-500">
              À partir de <span className="font-semibold text-gray-700">{formatPrice(PREMIUM_MONTHLY_PRICE)}/mois</span>
            </div>
          </div>

          <p className="mt-4 text-[13px] text-gray-500">
            Déjà abonné ?{' '}
            <Link
              href="/connexion"
              className="font-medium text-gray-700 underline underline-offset-2 transition-colors hover:text-gold"
            >
              Se connecter
            </Link>
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-gray-500">
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-gold" />
              Mobile Money, Visa &amp; Mastercard
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-gold" />
              Sans engagement
            </span>
          </div>
        </div>

        {/* iPhone column */}
        <div className="flex justify-center lg:col-span-5 lg:justify-end">
          <div className="relative">
            {/* Soft golden glow behind */}
            <div className="absolute inset-0 -z-10 rounded-full bg-gold/20 blur-3xl" />
            <div
              style={{
                transform: 'translateZ(0)',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                WebkitFontSmoothing: 'antialiased',
              }}
            >
              <IPhoneMockup src={SCREENSHOTS[0]!.src} alt={SCREENSHOTS[0]!.alt} priority />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Benefits section ─────────────────────────────────────────────────────────

function BenefitsSection() {
  return (
    <section className="bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <FadeUp className="mx-auto max-w-2xl text-center">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-gold">
            Ce que vous débloquez
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {typographieFr('Tout pour comprendre, décider et agir.')}
          </h2>
        </FadeUp>

        <div className="mt-16 grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map((b, i) => {
            const Icon = b.icon;
            return (
              <FadeUp key={b.title} delay={i * 0.08} className="group">
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gold/10 text-gold transition group-hover:bg-gold group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-[17px] font-semibold text-foreground">{b.title}</h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-gray-600">{paragrapheFr(b.desc)}</p>
              </FadeUp>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ─── Manifesto banner ─────────────────────────────────────────────────────────

function ManifestoBanner() {
  return (
    <section className="bg-secondary py-20 sm:py-28">
      <FadeUp className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <p className="text-[12px] font-semibold uppercase tracking-wider text-gold">
          Notre raison d&rsquo;être
        </p>
        <h2 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl md:text-5xl">
          {typographieFr('Pour les jeunes :')}
          <br className="hidden sm:block" />
          <span className="text-gold"> {typographieFr('savoir, agir et investir.')}</span>
        </h2>
      </FadeUp>
    </section>
  );
}

// ─── Preview section: cycling iPhone ──────────────────────────────────────────

function PreviewSection() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % SCREENSHOTS.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  const current = SCREENSHOTS[index]!;

  return (
    <section className="bg-white py-20 sm:py-28">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-16 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
        <FadeUp className="lg:col-span-6">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-gold">
            Aperçu en direct
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {paragrapheFr('Ce que vous recevez, dès votre abonnement.', 16)}
          </h2>
          <p className="mt-5 text-[16px] leading-relaxed text-gray-600">
            {paragrapheFr('Voici ce que les membres Premium consultent en ce moment.')}
          </p>

          <div className="mt-8 space-y-3">
            {SCREENSHOTS.map((item, i) => {
              const active = i === index;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setIndex(i)}
                  className={`flex w-full items-start gap-3 rounded-xl border px-5 py-4 text-left transition ${
                    active
                      ? 'border-gold bg-gold/5 shadow-xs'
                      : 'border-black/8 bg-white hover:border-black/20'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold transition ${
                      active ? 'bg-[#111] text-white' : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span
                      className={`block text-[15px] transition ${
                        active ? 'font-semibold text-foreground' : 'text-gray-700'
                      }`}
                    >
                      {item.label}
                    </span>
                    <div
                      className={`grid overflow-hidden transition-all duration-300 ease-out ${
                        active
                          ? 'mt-2 grid-rows-[1fr] opacity-100'
                          : 'mt-0 grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <p className="min-h-0 overflow-hidden text-[13.5px] leading-relaxed text-gray-600">
                        {paragrapheFr(item.desc)}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </FadeUp>

        <div className="flex justify-center lg:col-span-6 lg:justify-end">
          {/* key force le remount => l'animation CSS scale-in rejoue a chaque changement de screenshot */}
          <div key={current.src} className="animate-scale-in relative">
            <div className="absolute inset-0 -z-10 rounded-full bg-gold/15 blur-3xl" />
            <IPhoneMockup src={current.src} alt={current.alt} />
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Pricing teaser ───────────────────────────────────────────────────────────

function PricingTeaser() {
  // Prix dynamiques (override admin) pour rester cohérent avec /pricing, /paiement
  // et le montant réellement débité. Retombe sur le prix config si pas d'override.
  const [dynamicPrices, setDynamicPrices] = useState<Record<string, number>>({});
  useEffect(() => {
    fetch('/api/prices')
      .then((r) => r.json())
      .then((data) => setDynamicPrices(data))
      .catch(() => {});
  }, []);
  const priceOf = (cycle: string, fallback: number) => dynamicPrices[`premium_${cycle}`] ?? fallback;

  return (
    <section className="bg-secondary py-20 sm:py-28">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <FadeUp className="text-center">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-gold">
            Tarifs
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Choisissez le{'\u00a0'}rythme qui{'\u00a0'}vous convient.
          </h2>
        </FadeUp>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {BILLING_OPTIONS.map((opt, i) => {
            const isYearly = opt.cycle === 'yearly';
            const price = priceOf(opt.cycle, opt.price);
            return (
              <FadeUp
                key={opt.cycle}
                delay={i * 0.1}
                className={`relative rounded-2xl border bg-white p-7 shadow-xs transition hover:shadow-md ${
                  isYearly ? 'border-gold ring-2 ring-gold/20' : 'border-black/8'
                }`}
              >
                {isYearly && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#111] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white">
                    Meilleur deal
                  </div>
                )}
                <p className="text-[13px] font-medium uppercase tracking-wider text-gray-500">
                  {opt.durationLabel}
                </p>
                <p className="mt-3 text-3xl font-bold text-foreground">
                  {formatPrice(price)}
                </p>
                {opt.savings && (
                  <p className="mt-1 text-[13px] text-gold">{opt.savings}</p>
                )}
                <p className="mt-4 text-[13px] text-gray-500">
                  Soit {formatPrice(Math.round(price / opt.durationMonths))} / mois
                </p>
              </FadeUp>
            );
          })}
        </div>

        <FadeUp className="mt-10 flex flex-col items-center gap-4">
          <Link
            href="/pricing"
            className="group inline-flex items-center gap-2 rounded-full bg-foreground px-7 py-4 text-[15px] font-semibold text-white shadow-lg transition hover:bg-black hover:shadow-xl"
          >
            Voir tous les détails et s&rsquo;abonner
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </Link>
          <p className="text-[12.5px] text-gray-500">
            {paragrapheFr('Paiement par Mobile Money (Airtel, Moov) ou carte Visa, Mastercard, American Express')}
          </p>
        </FadeUp>
      </div>
    </section>
  );
}

// ─── FAQ ──────────────────────────────────────────────────────────────────────

function FaqSection() {
  return (
    <section className="bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <FadeUp className="text-center">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-gold">
            Questions fréquentes
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            On a la réponse.
          </h2>
        </FadeUp>

        <FadeUp className="mt-12 divide-y divide-black/8" delay={0.15}>
          {FAQ.map((item) => (
            <details key={item.q} className="group py-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-semibold text-foreground">
                {item.q}
                <span className="text-gold transition group-open:rotate-45">
                  <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M10 4a1 1 0 011 1v4h4a1 1 0 110 2h-4v4a1 1 0 11-2 0v-4H5a1 1 0 110-2h4V5a1 1 0 011-1z" />
                  </svg>
                </span>
              </summary>
              <p className="mt-3 text-[15px] leading-relaxed text-gray-600">{paragrapheFr(item.a, 36)}</p>
            </details>
          ))}
        </FadeUp>
      </div>
    </section>
  );
}

// ─── Final CTA ────────────────────────────────────────────────────────────────

function FinalCta() {
  return (
    <section className="bg-foreground py-24 sm:py-32">
      <FadeUp className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
        {/* 26 px sous 360 px : « votre connaissance. » tient sur une ligne. */}
        <h2 className="text-balance text-[1.625rem] min-[360px]:text-3xl font-bold leading-[1.15] tracking-tight text-white sm:text-5xl">
          Personne ne{'\u00a0'}peut{'\u00a0'}vous prendre
          <br />
          <span className="text-gold">votre{'\u00a0'}connaissance.</span>
        </h2>
        <p className="mx-auto mt-6 max-w-xl text-[16px] leading-relaxed text-gray-300">
          {paragrapheFr('Rejoignez les membres Premium de NFI\u00a0REPORT et lisez la newsletter en intégralité.')}
        </p>
        <div className="mt-10 flex flex-col items-center gap-4">
          <Link
            href="/pricing"
            className="group inline-flex items-center gap-2 rounded-full bg-white px-8 py-4 text-[16px] font-semibold text-[#111] shadow-2xl transition hover:bg-white/90"
          >
            Devenir Premium maintenant
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </Link>
          <p className="text-[12.5px] text-gray-500">
            5 000 FCFA/mois · Sans engagement
          </p>
        </div>
      </FadeUp>
    </section>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function PremiumContent() {
  return (
    <main className="bg-background">
      <HeroSection />
      <BenefitsSection />
      <ManifestoBanner />
      <PreviewSection />
      <PricingTeaser />
      <FaqSection />
      <FinalCta />
    </main>
  );
}
