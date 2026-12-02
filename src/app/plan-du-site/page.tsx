import type { Metadata } from 'next';
import Link from 'next/link';
import { BlocTexte, type Bloc } from '@/components/page/BlocTexte';
import { EnTetePage } from '@/components/page/EnTetePage';
import { SITEMAP_ENTRIES } from '@/lib/navigation';
import { typographieFr } from '@/lib/typographie-fr';

export const revalidate = 86400;

export const metadata: Metadata = {
  title: 'Plan du site : toutes les rubriques',
  description: 'Retrouvez l\'ensemble des pages et rubriques de NFI Report : économie, finance, simulateurs, éducation et plus.',
  alternates: { canonical: '/plan-du-site' },
};

const sections = [
  {
    title: 'Rubriques',
    // Rubriques DERIVEES de la source unique navigation.ts. « Accueil » est
    // conserve a la main : c'est une page, pas une rubrique.
    links: [
      { label: 'Accueil', href: '/' },
      ...SITEMAP_ENTRIES.map((entry) => ({ label: entry.label, href: entry.path })),
    ],
  },
  {
    title: 'Simulateurs',
    links: [
      { label: 'Tous les simulateurs', href: '/simulateurs' },
      { label: 'Simulateur d\'emprunt', href: '/simulateurs/emprunt' },
      { label: 'Intérêt simple', href: '/simulateurs/interets-simples' },
      { label: 'Intérêt composé', href: '/simulateurs/interets-composes' },
      { label: 'Simulateur de salaire', href: '/simulateurs/salaire' },
      { label: 'Indices économiques', href: '/simulateurs/indices-economiques' },
      { label: 'Budget familial', href: '/simulateurs/budget-familial' },
    ],
  },
  {
    title: 'Compte',
    links: [
      { label: 'Connexion', href: '/connexion' },
      { label: 'Inscription', href: '/inscription' },
      { label: 'Mon compte', href: '/compte' },
      { label: 'Abonnement Premium', href: '/pricing' },
    ],
  },
  {
    title: 'Société',
    links: [
      { label: 'Qui sommes-nous', href: '/about' },
      { label: 'Contact', href: '/contact' },
      { label: 'Publicité', href: '/publicite' },
    ],
  },
  {
    title: 'Informations légales',
    links: [
      { label: 'Mentions légales', href: '/mentions-legales' },
      { label: 'Politique de confidentialité', href: '/confidentialite' },
      { label: 'Conditions générales d\'utilisation', href: '/cgu' },
      { label: 'Politique de cookies', href: '/cookies' },
    ],
  },
];

const TEXTE_PLAN: readonly Bloc[] = [
  { titre: 'À propos de ce plan du site' },
  { paragraphe: 'Ce plan du site recense l’ensemble des pages publiques de NFI Report, organisées par thématique pour faciliter votre navigation. Il couvre nos trois rubriques éditoriales principales (Économie, Finance et Niger), notre section dédiée à l’éducation financière, nos simulateurs (emprunt, intérêts simples et composés, salaire, budget familial, indices économiques), ainsi que toutes les pages transactionnelles et institutionnelles du site.' },
  { paragraphe: 'Pour les moteurs de recherche, nous publions également un sitemap XML complet à l’adresse <a href="/sitemap.xml" class="text-[#111] underline underline-offset-2">/sitemap.xml</a> qui contient l’ensemble des articles, pages et ressources accessibles. Le sitemap est mis à jour automatiquement à chaque publication d’un nouvel article ou d’une nouvelle catégorie. Vous pouvez aussi consulter notre fichier <a href="/robots.txt" class="text-[#111] underline underline-offset-2">/robots.txt</a> pour les directives destinées aux robots d’indexation.' },
  { titre: 'Comment naviguer efficacement' },
  { paragraphe: 'Si vous découvrez NFI Report, nous vous recommandons de commencer par la page d’accueil pour découvrir nos derniers articles, puis d’explorer la rubrique qui correspond le plus à vos centres d’intérêt. Pour aller plus loin, les cours de la rubrique Apprendre reprennent les bases de l’argent et des marchés, leçon par leçon.' },
  { paragraphe: 'Si vous cherchez une information précise (un indicateur économique, un cours de marché, une analyse spécifique), utilisez la barre de recherche en haut du site ou consultez directement le sitemap XML qui liste l’ensemble des articles indexés.' },
];

export default function PlanDuSitePage() {
  return (
    <div className="min-h-screen bg-background">
      <EnTetePage titre="Plan du site" phrase="Retrouvez l’ensemble des pages de NFI Report." />

      {/* Maquette A choisie par Raouf le 02/12/2026 : listes à filets, sans carte ni petites capitales. */}
      <div className="border-t border-black/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-12">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-[20px] lg:text-[22px] font-bold leading-[1.15] tracking-[-0.02em] text-[#111]">{section.title}</h2>
              <ul className="mt-3 border-t border-black/10">
                {section.links.map((link) => (
                  <li key={link.href} className="border-b border-black/10">
                    <Link href={link.href} className="group flex min-h-[48px] items-center justify-between gap-4 py-2.5 text-[16px] text-[#111] hover:text-[#111]/70 transition-colors">
                      <span>{typographieFr(link.label)}</span>
                      <span aria-hidden="true" className="text-gray-400 group-hover:text-[#111] transition-colors">→</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>

      <BlocTexte blocs={TEXTE_PLAN} />
    </div>
  );
}
