import type { Metadata } from 'next';
import Link from 'next/link';
import { BlocTexte, type Bloc } from '@/components/page/BlocTexte';
import { EnTetePage } from '@/components/page/EnTetePage';
import { getCours } from '@/lib/apprendre/donnees';
import { metadonneesDePage } from '@/lib/metadonnees';
import { SIMULATEURS_MENU, SITEMAP_ENTRIES } from '@/lib/navigation';
import { getStrategicEnterprises } from '@/lib/strategic-enterprises';
import { typographieFr } from '@/lib/typographie-fr';

// Une heure, comme le sitemap XML : un nouveau cours ou une nouvelle fiche
// d'entreprise y paraît dans l'heure.
export const revalidate = 3600;

export const metadata: Metadata = metadonneesDePage({
  titre: 'Plan du site : toutes les rubriques',
  description: 'Toutes les pages de NFI REPORT : rubriques, cours, simulateurs, entreprises, compte et informations légales.',
  chemin: '/plan-du-site',
});

interface Lien {
  label: string;
  href: string;
}

interface Section {
  title: string;
  links: Lien[];
}

/**
 * Les sections du plan. Les rubriques, les simulateurs, les cours et les
 * fiches d'entreprise sont lus à leur source (menu, base) : le plan liste ce
 * qu'il annonce, sans doublon (23/12/2026). Les simulateurs portent les noms
 * du menu.
 */
function sectionsDuPlan(cours: { titre: string; href: string }[], entreprises: { slug: string | null; name: string | null }[]): Section[] {
  const sections: Section[] = [
    {
      title: 'Rubriques',
      // « Accueil » et « Tous les articles » sont des pages, pas des rubriques :
      // ajoutées à la main devant les rubriques du menu.
      links: [
        { label: 'Accueil', href: '/' },
        { label: 'Tous les articles', href: '/articles' },
        ...SITEMAP_ENTRIES.map((entry) => ({ label: entry.label, href: entry.path })),
      ],
    },
    {
      title: 'Apprendre',
      links: cours.map((c) => ({ label: c.titre, href: c.href })),
    },
    {
      title: 'Simulateurs',
      links: SIMULATEURS_MENU.map((s) => ({ label: s.label, href: s.href })),
    },
    {
      title: 'Entreprises du Niger',
      links: entreprises.flatMap((e) => (e.slug && e.name ? [{ label: e.name, href: `/entreprises/${e.slug}` }] : [])),
    },
    {
      title: 'Compte',
      links: [
        { label: 'Connexion', href: '/connexion' },
        { label: 'Inscription', href: '/inscription' },
        { label: 'Mon compte', href: '/compte' },
        { label: 'NFI+', href: '/plus' },
        { label: 'Tarifs NFI+', href: '/plus/tarifs' },
        { label: 'Le Relevé NFI, la newsletter', href: '/newsletter' },
      ],
    },
    {
      title: 'Société',
      links: [
        // Le nom de la page, celui de son titre (23/12/2026).
        { label: 'À propos', href: '/about' },
        { label: 'Contact', href: '/contact' },
        { label: 'Publicité', href: '/publicite' },
      ],
    },
    {
      title: 'Informations légales',
      links: [
        { label: 'Mentions légales', href: '/mentions-legales' },
        { label: 'Politique de confidentialité', href: '/confidentialite' },
        { label: 'Conditions générales d’utilisation', href: '/cgu' },
        { label: 'Conditions générales de vente', href: '/cgv' },
        { label: 'Politique de cookies', href: '/cookies' },
      ],
    },
  ];
  // Une section vide (base sans cours ni fiche, build sans clé) n'est pas montrée.
  return sections.filter((s) => s.links.length > 0);
}

// Un texte pour les lecteurs : plus de paragraphe sur le sitemap XML ni sur
// robots.txt, adressés aux robots, et la recherche telle qu'elle existe, une
// loupe sur ordinateur, « Rechercher » dans le menu sur téléphone (23/12/2026).
const TEXTE_PLAN: readonly Bloc[] = [
  { titre: 'À propos de ce plan du site' },
  { paragraphe: 'Ce plan du site rassemble les pages de NFI REPORT, rangées par thème : rubriques, cours, simulateurs, entreprises, compte et informations légales.' },
  { titre: 'Comment naviguer efficacement' },
  { paragraphe: 'Si vous découvrez NFI REPORT, commencez par la page d’accueil et ses derniers articles, puis explorez la rubrique qui vous intéresse le plus. Pour aller plus loin, les cours de la rubrique Apprendre reprennent les bases de l’argent et des marchés, leçon par leçon.' },
  { paragraphe: 'Pour une information précise, comme un indicateur, un cours de marché ou une analyse, utilisez la recherche : la loupe en haut du site, ou « Rechercher » dans le menu sur téléphone.' },
];

export default async function PlanDuSitePage() {
  const [cours, entreprises] = await Promise.all([getCours(), getStrategicEnterprises()]);
  const sections = sectionsDuPlan(cours, entreprises);
  return (
    <div className="min-h-screen bg-background">
      <EnTetePage centre titre="Plan du site" phrase="Retrouvez l’ensemble des pages de NFI REPORT." />

      {/* Listes à filets, sans carte ni petites capitales (02/12/2026), tout au centre (03/12/2026).
          Des colonnes de largeur fixe qui passent à la ligne, centrées : la dernière
          rangée, incomplète, se centre elle aussi, au lieu de rester calée à gauche
          avec une case vide à droite sur tablette et sur ordinateur (23/12/2026). */}
      <div className="border-t border-black/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 flex flex-wrap justify-center gap-x-10 gap-y-12">
          {sections.map((section) => (
            <section
              key={section.title}
              className="w-full text-center md:w-[calc((100%_-_2.5rem)/2_-_0.5px)] lg:w-[calc((100%_-_5rem)/3_-_0.5px)]"
            >
              <h2 className="text-[20px] lg:text-[22px] font-bold leading-[1.15] tracking-[-0.02em] text-[#111]">{section.title}</h2>
              <ul className="mt-3 border-t border-black/10">
                {section.links.map((link) => (
                  <li key={link.href} className="border-b border-black/10">
                    <Link href={link.href} className="group flex min-h-[48px] items-center justify-center gap-2 py-2.5 text-[16px] text-[#111] hover:text-[#111]/70 transition-colors">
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

      <BlocTexte blocs={TEXTE_PLAN} centre />
    </div>
  );
}
