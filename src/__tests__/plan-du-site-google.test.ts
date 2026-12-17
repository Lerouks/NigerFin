import { describe, it, expect, vi } from 'vitest';

/**
 * PLAN DU SITE POUR GOOGLE (sitemap.xml), relevé du 17/12/2026 avant l'ouverture.
 *
 * 1. Chaque leçon y figurait avec l'adresse de son cours suivie de « #leçon » :
 *    Google ignore ce qui suit #, chaque leçon doublait donc l'adresse du cours.
 * 2. Les pages fixes et les simulateurs portaient la date « maintenant » à chaque
 *    lecture : Google apprend alors à ignorer toutes les dates du plan, y compris
 *    les vraies dates de mise à jour des articles.
 */

vi.mock('@/lib/supabase', () => {
  const lignes: Record<string, unknown[]> = {
    articles: [{ slug: 'budget-2027', published_at: '2026-12-01T08:00:00Z', updated_at: '2026-12-03T10:00:00Z' }],
    strategic_enterprises: [
      { slug: 'sonibank', updated_at: '2026-11-20T09:00:00Z' },
      { slug: 'somair', updated_at: null },
    ],
  };
  return {
    createServiceClient: () => ({
      from: (table: string) => {
        const requete = {
          select: () => requete,
          eq: () => requete,
          order: () => requete,
          then: (ok: (r: { data: unknown[] }) => unknown) => Promise.resolve({ data: lignes[table] ?? [] }).then(ok),
        };
        return requete;
      },
    }),
  };
});
vi.mock('@/lib/apprendre/donnees', () => ({
  getCours: async () => [
    {
      href: '/apprendre/bases-finance',
      lecons: [
        { href: '/apprendre/bases-finance#qu-est-ce-que-la-finance', publieeLe: '2026-11-26T08:00:00Z' },
        { href: '/apprendre/bases-finance#les-taux-d-interet', publieeLe: '2026-11-28T08:00:00Z' },
      ],
    },
  ],
}));

import sitemap from '@/app/sitemap';
import { SITE_URL } from '@/lib/config';

describe('Le plan du site donné à Google', () => {
  it('aucune adresse avec #, et chaque cours une seule fois', async () => {
    const plan = await sitemap();
    const adresses = plan.map((e) => e.url);

    expect(adresses.filter((u) => u.includes('#'))).toEqual([]);
    expect(adresses.filter((u) => u === `${SITE_URL}/apprendre/bases-finance`)).toHaveLength(1);
    expect(new Set(adresses).size).toBe(adresses.length);
  });

  it('une date seulement quand elle est vraie', async () => {
    const plan = await sitemap();
    const entree = (chemin: string) => plan.find((e) => e.url === `${SITE_URL}${chemin}`);

    // Pages fixes et simulateurs : aucune date inventée.
    expect(entree('')?.lastModified).toBeUndefined();
    expect(entree('/cgu')?.lastModified).toBeUndefined();
    expect(entree('/simulateurs/emprunt')?.lastModified).toBeUndefined();
    expect(entree('/entreprises/somair')?.lastModified).toBeUndefined();

    // Vraies dates : mise à jour de l'article, de la fiche, dernière leçon du cours.
    expect(entree('/articles/budget-2027')?.lastModified).toEqual(new Date('2026-12-03T10:00:00Z'));
    expect(entree('/entreprises/sonibank')?.lastModified).toEqual(new Date('2026-11-20T09:00:00Z'));
    expect(entree('/apprendre/bases-finance')?.lastModified).toEqual(new Date('2026-11-28T08:00:00Z'));
  });
});
