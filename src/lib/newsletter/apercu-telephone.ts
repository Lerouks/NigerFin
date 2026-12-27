import type { Article } from '@/types';
import { resumeDeCarte } from '@/components/article/resume-de-carte';
import { fallbackImageUrl } from '@/data/mock-data';
import { rubriqueDuMenu } from '@/lib/navigation';
import { SECTION_META } from '@/lib/sections';
import { souder } from '@/lib/soudure-lignes';
import { typographieFr } from '@/lib/typographie-fr';
import { formatDate } from '@/lib/utils';

/**
 * Ce que l'écran du téléphone de la fenêtre newsletter montre d'un article :
 * les mêmes éléments que « Dernières actualités » sur l'accueil (07/12/2026).
 */
export interface ApercuArticle {
  titre: string;
  /** La rubrique et la date, comme sur l'accueil : « Économie · 17 avril 2026 ». */
  meta: string;
  /** La première phrase du résumé, entière, comme sur l'accueil. */
  extrait: string | null;
  image: string;
}

/** Combien d'articles l'écran montre : le plus récent en grand, puis le suivant. */
export const ARTICLES_DU_TELEPHONE = 2;

export function apercuDeLArticle(a: Article): ApercuArticle {
  const cle = rubriqueDuMenu(a.sections?.[0] ?? a.category);
  const meta = [SECTION_META[cle]?.label ?? 'Actualité', a.publishedAt ? formatDate(a.publishedAt) : null]
    .filter(Boolean)
    .join(' · ');
  return {
    titre: typographieFr(a.title),
    meta: typographieFr(meta),
    extrait: souder(resumeDeCarte(a.excerpt), 24) || null,
    image: a.mainImage?.url || fallbackImageUrl,
  };
}
