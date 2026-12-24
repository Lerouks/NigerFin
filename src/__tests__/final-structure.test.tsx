import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

/**
 * La structure des pages publiques, lot du 23/12/2026 : le pied de page
 * n'ajoute plus de titres au plan de la page et dit « À propos » (L16, X40),
 * son année ne provoque plus d'écart d'hydratation (T10), les cartes de
 * simulateurs portent les noms du menu (X31, L8) et le bon niveau de titre
 * (L16), la liste d'articles a son titre pour les lecteurs d'écran (L16).
 */

const etat = { isSignedIn: false, userRole: 'user' as string };
vi.mock('@/lib/auth-context', () => ({ useAuth: () => etat }));

import { Footer } from '@/components/Footer';
import { PracticalTools } from '@/components/PracticalTools';
import { SectionArticlesFiltered } from '@/components/SectionArticlesFiltered';
import { SIMULATEURS_MENU } from '@/lib/navigation';
import type { Article } from '@/types';

function texte(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, '’')
    .replace(/&amp;/g, '&')
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const source = (chemin: string) => readFileSync(join(process.cwd(), chemin), 'utf8');

describe('le pied de page', () => {
  const html = renderToStaticMarkup(<Footer />);

  it('n’ajoute aucun titre au plan de la page', () => {
    expect(html).not.toMatch(/<h[1-6][\s>]/);
  });

  it('range ses liens dans deux navigations nommées par leur intitulé', () => {
    const noms = [...html.matchAll(/<nav aria-labelledby="([^"]+)"/g)].map((m) => m[1]);
    expect(noms).toEqual(['pied-rubriques', 'pied-societe']);
    for (const id of noms) expect(html).toContain(`id="${id}"`);
  });

  it('dit « À propos », le nom de la page, et plus « Qui sommes-nous »', () => {
    const lu = texte(html);
    expect(lu).toContain('À propos');
    expect(lu).not.toContain('Qui sommes-nous');
  });

  it('le logo, voisin du nom écrit, n’est pas lu deux fois', () => {
    expect(html).toMatch(/<img[^>]*alt=""[^>]*src="\/logo-pied\.png"|<img[^>]*src="\/logo-pied\.png"[^>]*alt=""/);
  });

  it('l’année du © ne déclenche plus d’erreur d’hydratation autour du 1er janvier', () => {
    expect(texte(html)).toContain(`© ${new Date().getFullYear()} NFI REPORT. Tous droits réservés.`);
    expect(source('src/components/Footer.tsx')).toMatch(/<p suppressHydrationWarning>&copy; \{new Date\(\)\.getFullYear\(\)\}/);
  });
});

describe('les cartes de simulateurs', () => {
  it('portent les noms du menu, gratuits d’un côté, NFI+ de l’autre', () => {
    const html = renderToStaticMarkup(<PracticalTools />);
    const [gratuits, reserves] = html.split('Simulateurs NFI+');
    for (const s of SIMULATEURS_MENU) {
      const carte = s.premium ? reserves : gratuits;
      expect(texte(carte ?? '')).toContain(s.label);
      expect(carte).toContain(`href="${s.href}"`);
    }
    expect(texte(html)).not.toMatch(/Simulateur d’emprunt|Intérêt simple\b|Intérêt composé\b|Simulateur de salaire/);
  });

  it('h3 sous le titre de section de l’accueil, h2 sur /simulateurs', () => {
    expect(renderToStaticMarkup(<PracticalTools />)).toMatch(/<h3[^>]*>Simulateurs gratuits<\/h3>/);
    const sansEnTete = renderToStaticMarkup(<PracticalTools avecEnTete={false} />);
    expect(sansEnTete).toMatch(/<h2[^>]*>Simulateurs gratuits<\/h2>/);
    expect(sansEnTete).toMatch(/<h2[^>]*>Simulateurs NFI\+<\/h2>/);
  });
});

describe('la liste d’articles des rubriques', () => {
  const article = (id: string): Article => ({
    _id: id,
    slug: { current: id },
    title: `Article ${id}`,
    excerpt: 'Un chapô.',
    category: 'economie',
    sections: ['economie'],
    author: { name: 'NFI REPORT', avatar: null },
    publishedAt: '2026-12-01T10:00:00Z',
    mainImage: null,
    body: [],
    isPremium: false,
    readTime: 3,
    tags: [],
  });

  it('a un titre h2 pour les lecteurs d’écran, avant les titres des cartes', () => {
    const html = renderToStaticMarkup(
      <SectionArticlesFiltered articles={[article('a'), article('b')]} total={2} sectionLabel="Économie" sectionPath="/economie" />,
    );
    const titre = html.indexOf('<h2 class="sr-only">Articles</h2>');
    expect(titre).toBeGreaterThan(-1);
    expect(html.indexOf('<h3')).toBeGreaterThan(titre);
  });
});

describe('textes et messages corrigés à la source', () => {
  it('l’inscription donne la même aide du mot de passe que les autres pages', () => {
    const formulaire = source('src/components/compte/FormulaireInscription.tsx');
    expect(formulaire).toContain("montre('motDePasse') ?? AIDE_MOT_DE_PASSE");
    expect(formulaire).not.toContain('rien d’autre');
  });

  it('les messages des routes sont des phrases à l’impératif, jamais « Veuillez » ni « Erreur serveur »', () => {
    for (const chemin of ['src/app/api/contact/route.ts', 'src/app/api/user/change-password/route.ts']) {
      expect(source(chemin)).not.toMatch(/Veuillez|'Erreur serveur'|Erreur lors de la/);
    }
  });

  it('la double vérification nomme la marque en capitales', () => {
    const page = source('src/app/(auth)/connexion/verification/VerificationAdmin.tsx');
    expect(page).not.toMatch(/'[^'\n]*NFI[ \u00a0]Report[^'\n]*'/);
    expect(page).toContain('const NOM_APPLICATION = NOM_DU_SITE;');
  });

  it('plus d’exception pour la page /dev-cockpit-preview, qui n’existe plus', () => {
    for (const chemin of ['src/components/CookieBanner.tsx', 'src/components/CivilityPrompt.tsx', 'src/components/MainLayoutShell.tsx']) {
      expect(source(chemin)).not.toContain("startsWith('/dev-cockpit-preview')");
    }
  });
});
