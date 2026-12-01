import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

/**
 * Le mur Premium depuis le 01/12/2026 : un compte gratuit n'ouvre plus d'article
 * Premium, donc le mur ne propose plus « Créer un compte gratuit » ni d'articles
 * offerts ; il propose l'abonnement, et la connexion à qui est déjà abonné.
 */

const etat = { isSignedIn: false };
vi.mock('@/lib/auth-context', () => ({ useAuth: () => etat }));
vi.mock('next/navigation', () => ({ usePathname: () => '/articles/un-article' }));

import { PremiumPaywall } from '@/components/PremiumPaywall';

const texte = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;| | /g, ' ').replace(/\s+/g, ' ');

describe('le mur Premium', () => {
  it('au visiteur : l’abonnement et la connexion, sans compte gratuit ni articles offerts', () => {
    etat.isSignedIn = false;
    const html = renderToStaticMarkup(<PremiumPaywall articleTitle="Le budget 2027" />);
    expect(texte(html)).toContain('Passez en Premium pour accéder à l’intégralité de nos analyses et contenus exclusifs.');
    expect(html).toContain('href="/pricing"');
    expect(html).toContain('/connexion?next=');
    expect(html).not.toContain('Créer un compte gratuit');
    expect(html).not.toContain('/inscription');
    expect(texte(html)).not.toMatch(/articles Premium par mois/);
  });

  it('au compte gratuit connecté : le même message, et la gestion de l’abonnement', () => {
    etat.isSignedIn = true;
    const html = renderToStaticMarkup(<PremiumPaywall articleTitle="Le budget 2027" />);
    expect(texte(html)).toContain('Passez en Premium pour accéder à l’intégralité de nos analyses et contenus exclusifs.');
    expect(html).toContain('href="/compte"');
    expect(html).not.toContain('Créer un compte gratuit');
  });
});
