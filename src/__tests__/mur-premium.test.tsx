import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

/**
 * Le mur des contenus réservés, version M2 choisie par le propriétaire le 07/12/2026.
 * Depuis le 01/12/2026, un compte gratuit n'ouvre plus de contenu réservé : le
 * mur propose NFI+, et la connexion à qui est déjà membre, sans compte gratuit
 * ni articles offerts.
 */

const etat = { isSignedIn: false };
vi.mock('@/lib/auth-context', () => ({ useAuth: () => etat }));
vi.mock('next/navigation', () => ({ usePathname: () => '/articles/un-article' }));

import { PremiumPaywall } from '@/components/PremiumPaywall';

const texte = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;| | /g, ' ').replace(/\s+/g, ' ');

describe('le mur NFI+', () => {
  it('au visiteur : NFI+ et la connexion, qui revient sur l’article, sans compte gratuit', () => {
    etat.isSignedIn = false;
    const html = renderToStaticMarkup(<PremiumPaywall />);
    expect(texte(html)).toContain('La suite de cet article est réservée aux membres NFI+.');
    expect(texte(html)).toContain('Rejoindre NFI+');
    expect(html).toContain('href="/plus/tarifs"');
    expect(html).toContain(`/connexion?next=${encodeURIComponent('/articles/un-article')}`);
    expect(html).not.toContain('Créer un compte gratuit');
    expect(html).not.toContain('/inscription');
    expect(texte(html)).not.toContain('Premium');
  });

  it('au compte gratuit connecté : le même message, et son compte au lieu de la connexion', () => {
    etat.isSignedIn = true;
    const html = renderToStaticMarkup(<PremiumPaywall />);
    expect(texte(html)).toContain('La suite de cet article est réservée aux membres NFI+.');
    expect(html).toContain('href="/compte"');
    expect(html).not.toContain('/connexion?next=');
  });

  it('dans une leçon : le message de la leçon, et le retour à la leçon après la connexion', () => {
    etat.isSignedIn = false;
    const html = renderToStaticMarkup(<PremiumPaywall contenu="lecon" suite="/apprendre/bases-finance#epargne" />);
    expect(texte(html)).toContain('La suite de cette leçon est réservée aux membres NFI+.');
    expect(html).toContain(`/connexion?next=${encodeURIComponent('/apprendre/bases-finance#epargne')}`);
  });

  // Sur téléphone, son rond noir mordait le coin du bouton « Rejoindre NFI+ ».
  it('devant un mur, la flèche « remonter » s’efface', () => {
    expect(renderToStaticMarkup(<PremiumPaywall />)).toContain('data-mur=');
    expect(readFileSync('src/components/BackToTop.tsx', 'utf8')).toContain('data-flottant="remonter"');
    expect(readFileSync('src/app/globals.css', 'utf8')).toMatch(/body:has\(\[data-mur\]\) \[data-flottant="remonter"\] \{\s*display: none;/);
  });
});
