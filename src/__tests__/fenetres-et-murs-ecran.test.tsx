import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

const reponse: { data?: unknown; error?: Error & { name: string }; isLoading?: boolean } = {};
vi.mock('@/app/admin/hooks/useAdminApi', () => ({ useAdminApi: () => ({ ...reponse, mutate: vi.fn() }) }));
const etat: Record<string, unknown> = {};
vi.mock('@/lib/auth-context', () => ({ useAuth: () => etat }));
vi.mock('next/navigation', () => ({ usePathname: () => '/articles/un-article', useRouter: () => ({ push: vi.fn() }) }));

import { FenetresEtMursManager } from '@/app/admin/site/nfi-plus/FenetresEtMursManager';
import { BarreApercu } from '@/components/apercu/BarreApercu';
import { ReglagesNfiPlus } from '@/components/nfi-plus/reglages';
import { PhotoDuFleuve } from '@/components/nfi-plus/PhotoDuFleuve';
import { PremiumPaywall } from '@/components/PremiumPaywall';
import { ongletActif } from '@/app/admin/AdminShell';

/** L'écran « Fenêtres et murs », la bande d'aperçu, et ce que les réglages changent aux murs. */

const texte = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, '’')
    .replace(/&nbsp;|[\u00a0\u202f]/g, ' ')
    .replace(/\s+/g, ' ');

const DONNEES = {
  reglages: {},
  ou: { articleGratuit: '/articles/a', articleReserve: '/articles/b', lecon: '/apprendre/c#d' },
  telephone: [],
};
const PHOTO = { base: 'https://exemple.supabase.co/storage/v1/object/public/article-images/nfi-plus/1766-ab12', alt: 'Le marché de Niamey' };
const ecran = () => renderToStaticMarkup(<FenetresEtMursManager />);
const interrupteurs = (html: string) => [...html.matchAll(/role="switch" aria-checked="(true|false)"/g)].map((m) => m[1]);

beforeEach(() => {
  for (const cle of Object.keys(reponse)) delete reponse[cle as keyof typeof reponse];
  for (const cle of Object.keys(etat)) delete etat[cle];
  Object.assign(etat, { apercu: null, isSignedIn: false, userRole: 'admin' });
});

describe('l’écran', () => {
  it('montre les quatre lecteurs, les trois fenêtres et les trois murs', () => {
    reponse.data = DONNEES;
    const html = ecran();
    const lu = texte(html);
    for (const nom of ['Visiteur', 'Compte gratuit', 'Abonné du Relevé NFI', 'Membre NFI+', 'Le fleuve', 'Le téléphone', 'La carte de membre']) {
      expect(lu).toContain(nom);
    }
    expect(interrupteurs(html)).toEqual(['true', 'true', 'true']);
    expect(html.match(/aria-label="Voir[^"]*Mur/g)).toHaveLength(3);
  });

  it('suit ce qui est enregistré, et propose de revenir au texte d’origine', () => {
    reponse.data = { ...DONNEES, reglages: { telephone: false, quand: 'moitie', bouton: 'Je m’inscris', photo: PHOTO } };
    const html = ecran();
    expect(interrupteurs(html)).toEqual(['true', 'false', 'true']);
    expect(html).toContain('value="Je m’inscris"');
    expect(html.match(/Remettre le texte d’origine/g)).toHaveLength(1);
    expect(texte(html)).toContain('Elle couvre alors une partie du texte pendant la lecture.');
    expect(texte(html)).toContain('Remettre le fleuve');
    expect(html).toContain(`${PHOTO.base}-large-1200.webp`);
  });

  it('un mur sans rien de publié ne se laisse pas toucher', () => {
    reponse.data = { ...DONNEES, ou: { articleGratuit: null, articleReserve: null, lecon: null } };
    const html = ecran();
    // Les trois fenêtres, le mur des leçons et celui des articles ; le simulateur, lui, existe toujours.
    expect(html.match(/ disabled=""/g)).toHaveLength(5);
    expect(texte(html)).toContain('Rien de publié pour la voir');
  });

  it('dit une lecture en échec au lieu de montrer des réglages d’origine', () => {
    reponse.error = Object.assign(new Error('La lecture des réglages a échoué. Réessayez.'), { name: 'Error' });
    const html = ecran();
    expect(texte(html)).toContain('La lecture des réglages a échoué. Réessayez.');
    expect(html).not.toContain('role="switch"');
  });

  it('s’ouvre sous l’onglet « Site » du Cockpit', () => {
    expect(ongletActif('/admin/site/nfi-plus')).toBe('/admin/site');
  });
});

describe('la bande d’aperçu', () => {
  it('n’existe pas hors d’un aperçu', () => {
    expect(renderToStaticMarkup(<BarreApercu />)).toBe('');
  });

  it('dit quel lecteur, et comment quitter', () => {
    etat.apercu = 'abonne';
    const html = renderToStaticMarkup(<BarreApercu />);
    expect(html).toMatch(/<option value="abonne"[^>]*selected=""/);
    expect(texte(html)).toContain('Quitter');
  });
});

describe('les murs et la photo suivent les réglages', () => {
  const avec = (reglages: unknown, contenu: 'article' | 'lecon' | 'simulateur') =>
    renderToStaticMarkup(
      <ReglagesNfiPlus value={reglages}>
        <PremiumPaywall contenu={contenu} simulateur="salaire" />
      </ReglagesNfiPlus>,
    );

  it('chaque mur prend sa phrase, « est réservé » d’un seul tenant', () => {
    expect(texte(avec({}, 'article'))).toContain('La suite de cet article est réservée aux membres NFI+.');
    expect(avec({}, 'simulateur')).toMatch(/whitespace-nowrap[^>]*>est.réservé</);
    expect(texte(avec({ murLecon: 'Cette leçon continue avec NFI+.' }, 'lecon'))).toContain('Cette leçon continue avec NFI+.');
    expect(texte(avec({ murLecon: 'Cette leçon continue avec NFI+.' }, 'article'))).not.toContain('Cette leçon');
  });

  it('la photo choisie remplace le fleuve, avec sa description', () => {
    const html = avec({ photo: PHOTO }, 'lecon');
    expect(html).toContain(`${PHOTO.base}-haut-1100.webp`);
    expect(html).toContain('alt="Le marché de Niamey"');
    expect(html).not.toContain('/nfi-plus/fleuve');
    expect(renderToStaticMarkup(<PhotoDuFleuve className="" taillesLarge="1px" taillesHaut="1px" />)).toContain('/nfi-plus/fleuve-haut-1100.webp');
  });
});
