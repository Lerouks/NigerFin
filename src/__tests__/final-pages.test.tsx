import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

/**
 * Métadonnées et contenu des pages publiques, lot du 23/12/2026 : la 404
 * (L1, X22), la newsletter nommée « Le Relevé NFI » (L23), les Tarifs et les
 * Simulateurs sous 160 signes (L14), la page À propos (L19, X40), le
 * « Code général des impôts » sans année (D23) et le plan du site, qui liste
 * ce qu'il annonce (L6, L7, X31, X38).
 */

const etat = { isSignedIn: false, userRole: 'user' as string };
vi.mock('@/lib/auth-context', () => ({ useAuth: () => etat }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/lib/site-data', () => ({ getSiteFeatures: async () => ({ marketTickerEnabled: true, prelaunchEnabled: true }) }));
vi.mock('@/lib/legal-sections', () => ({ fetchLegalSections: async () => [] }));
vi.mock('@/lib/apprendre/donnees', () => ({
  getCours: async () => [
    { titre: 'Les bases de la finance', href: '/apprendre/bases-finance' },
    { titre: 'L’économie et la monnaie', href: '/apprendre/economie-monnaie' },
  ],
}));
vi.mock('@/lib/strategic-enterprises', () => ({
  getStrategicEnterprises: async () => [
    { slug: 'bagri', name: 'BAGRI' },
    { slug: 'sonibank', name: 'SONIBANK' },
    { slug: null, name: 'Sans adresse' },
  ],
}));

import { NOM_DU_SITE } from '@/lib/config';
import { DESCRIPTION_MAX } from '@/lib/metadonnees';
import { SIMULATEURS_MENU } from '@/lib/navigation';
import { metadata as metaIntrouvable } from '@/app/not-found';
import { metadata as metaNewsletter } from '@/app/newsletter/page';
import { metadata as metaTarifs } from '@/app/plus/tarifs/page';
import SimulateursPage, { metadata as metaSimulateurs } from '@/app/simulateurs/(liste)/page';
import { metadata as metaAPropos } from '@/app/about/page';
import PlanDuSitePage, { metadata as metaPlan } from '@/app/plan-du-site/page';

function texte(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, '’')
    .replace(/&amp;/g, '&')
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

describe('la page introuvable', () => {
  it('a son propre titre, avec la marque, et une seule consigne : noindex', () => {
    expect(metaIntrouvable.title).toEqual({ absolute: `Page introuvable | ${NOM_DU_SITE}` });
    expect(metaIntrouvable.description).toBe('Cette page n’existe pas ou a changé d’adresse.');
    expect(metaIntrouvable.robots).toEqual({ index: false, follow: true });
  });
});

describe('la newsletter porte son nom, « Le Relevé NFI »', () => {
  it('dans l’onglet et dans l’aperçu de partage', () => {
    expect(metaNewsletter.title).toEqual({ absolute: `Le Relevé NFI\u00a0: la newsletter | ${NOM_DU_SITE}` });
    expect(metaNewsletter.openGraph).toMatchObject({
      title: 'Le\u00a0Relevé\u00a0NFI, la newsletter de NFI\u00a0REPORT',
      url: '/newsletter',
      siteName: NOM_DU_SITE,
    });
  });
});

describe('des descriptions sous 160 signes', () => {
  it('Tarifs : les trois prix, sans « TVA » et sans image déclarée (la carte du dossier sert)', () => {
    const d = String(metaTarifs.description);
    expect(d.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(d).toBe(
      'NFI+ coûte 5\u202f000\u00a0FCFA pour un mois, 13\u202f500\u00a0FCFA pour 3\u00a0mois, 50\u202f000\u00a0FCFA pour un an. Vous payez une seule fois\u00a0: rien n’est prélevé ensuite.',
    );
    expect(d).not.toMatch(/TVA|TTC|HT\b/);
    expect(metaTarifs.openGraph).not.toHaveProperty('images');
    expect(metaTarifs.openGraph).toMatchObject({ url: '/plus/tarifs' });
  });

  it('Simulateurs : les noms du menu, et le titre reste sans la marque', () => {
    const d = String(metaSimulateurs.description);
    expect(d.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(d).toContain('salaire net, emprunt, intérêts simples ou composés, budget familial, indices économiques');
    expect(metaSimulateurs.title).toEqual({ absolute: 'Simulateurs\u00a0: salaire, emprunt, épargne et budget au Niger' });
  });
});

describe('Simulateurs : un texte qui ne vieillit pas', () => {
  it('« du Code général des impôts », sans année', () => {
    const lu = texte(renderToStaticMarkup(<SimulateursPage />));
    expect(lu).toContain('du Code général des impôts.');
    expect(lu).not.toContain('Code général des impôts 2026');
  });

  it('sous le H1, les cartes de simulateurs sont des h2', () => {
    const html = renderToStaticMarkup(<SimulateursPage />);
    expect(html).toMatch(/<h2[^>]*>Simulateurs gratuits<\/h2>/);
    expect(html).not.toMatch(/<h3[^>]*>Simulateurs gratuits<\/h3>/);
  });
});

describe('À propos', () => {
  it('l’onglet ne promet plus une équipe que la page ne présente pas', () => {
    expect(metaAPropos.title).toEqual({ absolute: `À propos\u00a0: notre mission et notre couverture | ${NOM_DU_SITE}` });
  });
});

async function plan() {
  const html = renderToStaticMarkup(await PlanDuSitePage());
  return { liens: [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), lu: texte(html) };
}

describe('le plan du site liste ce qu’il annonce', () => {
  it('tous les articles, la newsletter, les cours et les fiches entreprises', async () => {
    const { liens, lu } = await plan();
    for (const adresse of ['/articles', '/newsletter', '/apprendre/bases-finance', '/apprendre/economie-monnaie', '/entreprises/bagri', '/entreprises/sonibank']) {
      expect(liens).toContain(adresse);
    }
    expect(lu).toContain('Le Relevé NFI, la newsletter');
    // Une fiche sans adresse n'a pas de lien.
    expect(lu).not.toContain('Sans adresse');
  });

  it('les simulateurs sous les noms du menu, et /simulateurs une seule fois', async () => {
    const { liens, lu } = await plan();
    for (const s of SIMULATEURS_MENU) {
      expect(liens).toContain(s.href);
      expect(lu).toContain(s.label);
    }
    expect(liens.filter((l) => l === '/simulateurs')).toHaveLength(1);
    expect(lu).not.toMatch(/Simulateur d’emprunt|Intérêt simple\b|Simulateur de salaire/);
  });

  it('« À propos », comme le titre de la page, et un texte pour les lecteurs', async () => {
    const { lu } = await plan();
    expect(lu).toContain('À propos');
    expect(lu).not.toContain('Qui sommes-nous');
    expect(lu).not.toMatch(/sitemap|robots\.txt|barre de recherche/i);
    expect(lu).toContain('NFI REPORT');
    expect(lu).not.toContain('NFI Report');
  });

  it('métadonnées : la marque en capitales, typographie française', () => {
    expect(metaPlan.title).toEqual({ absolute: `Plan du site\u00a0: toutes les rubriques | ${NOM_DU_SITE}` });
    expect(String(metaPlan.description)).toContain('NFI REPORT');
    expect(String(metaPlan.description)).not.toContain('et plus');
    expect(metaPlan.openGraph).toMatchObject({ url: '/plan-du-site' });
  });
});
