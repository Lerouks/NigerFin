import { NOM_DU_SITE, SITE_URL } from '@/lib/config';
import type { Cours } from '@/lib/apprendre/donnees';
import { texteMeta } from '@/lib/metadonnees';

/** Une durée au format ISO 8601 (« PT9M »), ou rien quand elle est inconnue. */
function duree(minutes: number): string | undefined {
  return Number.isFinite(minutes) && minutes > 0 ? `PT${Math.round(minutes)}M` : undefined;
}

/**
 * Les données structurées d'un cours (schema.org Course). La propriété
 * « numberOfLessons » n'existe pas dans schema.org : les leçons passent en
 * syllabusSections, avec leur durée, et le cours reçoit hasCourseInstance et
 * offers, que Google demande pour l'affichage enrichi des cours (23/12/2026).
 * Un cours est « Free » quand toutes ses leçons sont libres, « Partially
 * Free » quand certaines sont réservées aux membres NFI+.
 */
export function coursJsonLd(cours: Pick<Cours, 'titre' | 'description' | 'href' | 'minutes' | 'lecons'>) {
  return {
    '@type': 'Course',
    name: texteMeta(cours.titre),
    description: texteMeta(cours.description) || undefined,
    url: `${SITE_URL}${cours.href}`,
    inLanguage: 'fr',
    provider: { '@type': 'Organization', name: NOM_DU_SITE, url: SITE_URL },
    syllabusSections: cours.lecons.map((l) => ({
      '@type': 'Syllabus',
      name: texteMeta(l.titre),
      timeRequired: duree(l.minutes),
    })),
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'Online',
      courseWorkload: duree(cours.minutes),
    },
    offers: {
      '@type': 'Offer',
      category: cours.lecons.some((l) => l.premium) ? 'Partially Free' : 'Free',
    },
  };
}
