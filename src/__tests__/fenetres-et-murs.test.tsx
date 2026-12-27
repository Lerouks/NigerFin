import { describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';

/**
 * La fenêtre de fin d'article, les images des murs NFI+ et la liste des moyens
 * de paiement (choix du propriétaire, 27/12/2026).
 */

const etat: { isSignedIn: boolean; profile?: { full_name: string | null } } = { isSignedIn: false };
vi.mock('@/lib/auth-context', () => ({ useAuth: () => etat }));
vi.mock('next/navigation', () => ({ usePathname: () => '/articles/un-article' }));

import { choisirProposition, DELAI_AVANT_RETOUR, type Lecteur } from '@/components/newsletter/proposition';
import { MoyensDePaiement } from '@/components/nfi-plus/elements';
import { MOYENS_DE_PAIEMENT, PHRASE_DES_MOYENS, QUESTIONS } from '@/components/nfi-plus/offre';
import { PremiumPaywall } from '@/components/PremiumPaywall';
import { SIMULATEURS_MENU } from '@/lib/navigation';
import { metadata as metaTarifs } from '@/app/plus/tarifs/page';

const texte = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|[\u00a0\u202f]/g, ' ')
    .replace(/\s+/g, ' ');

const MAINTENANT = Date.parse('2026-12-27T10:00:00Z');
const ilYA = (jours: number) => MAINTENANT - jours * 24 * 3600 * 1000;
const VISITEUR: Lecteur = {
  role: null,
  abonne: false,
  desabonne: false,
  fermetures: 0,
  releveFermeLe: null,
  nfiPlusFermeLe: null,
  inscritLe: null,
};
const propose = (l: Partial<Lecteur>) => choisirProposition({ ...VISITEUR, ...l }, MAINTENANT);

describe('la fenêtre de fin d’article : quoi, à qui, et avec quelle image', () => {
  it('à un visiteur : Le Relevé NFI, avec le fleuve la première fois', () => {
    expect(propose({})).toEqual({ offre: 'releve', image: 'fleuve' });
  });

  it('fermée, elle attend 7 jours, puis revient avec le téléphone, puis le fleuve', () => {
    expect(DELAI_AVANT_RETOUR).toBe(7 * 24 * 3600 * 1000);
    expect(propose({ fermetures: 1, releveFermeLe: ilYA(6.9) })).toBeNull();
    expect(propose({ fermetures: 1, releveFermeLe: ilYA(7.1) })).toEqual({ offre: 'releve', image: 'telephone' });
    expect(propose({ fermetures: 2, releveFermeLe: ilYA(7.1) })).toEqual({ offre: 'releve', image: 'fleuve' });
  });

  it('à un abonné du Relevé : NFI+, sept jours après son inscription, et sept jours après l’avoir fermée', () => {
    expect(propose({ abonne: true })).toEqual({ offre: 'nfi-plus' });
    expect(propose({ abonne: true, inscritLe: ilYA(2) })).toBeNull();
    expect(propose({ abonne: true, inscritLe: ilYA(8) })).toEqual({ offre: 'nfi-plus' });
    expect(propose({ abonne: true, nfiPlusFermeLe: ilYA(3) })).toBeNull();
  });

  it('jamais à un membre, à l’administration, ni à qui s’est désabonné', () => {
    expect(propose({ role: 'premium' })).toBeNull();
    expect(propose({ role: 'admin', abonne: true })).toBeNull();
    expect(propose({ desabonne: true })).toBeNull();
  });
});

describe('les murs NFI+ : une image par lieu, les mêmes mots', () => {
  it('dans un article, la carte de membre : « Votre nom », puis le nom du compte', () => {
    etat.isSignedIn = false;
    delete etat.profile;
    expect(texte(renderToStaticMarkup(<PremiumPaywall />))).toContain('Membre Votre nom');
    etat.isSignedIn = true;
    etat.profile = { full_name: 'Aïcha Moussa' };
    expect(texte(renderToStaticMarkup(<PremiumPaywall />))).toContain('Au nom de Aïcha Moussa');
    // Un compte sans nom garde l'invitation, jamais une ligne vide.
    etat.profile = { full_name: null };
    expect(texte(renderToStaticMarkup(<PremiumPaywall />))).toContain('Membre Votre nom');
    etat.isSignedIn = false;
  });

  it('dans une leçon, le fleuve Niger', () => {
    expect(renderToStaticMarkup(<PremiumPaywall contenu="lecon" />)).toContain('/nfi-plus/fleuve-');
  });

  it('devant chaque simulateur réservé, son propre écran, présent dans le dépôt', () => {
    const reserves = SIMULATEURS_MENU.filter((s) => s.premium).map((s) => s.href.split('/').pop()!);
    expect(reserves.length).toBeGreaterThan(0);
    for (const slug of reserves) {
      const fichier = `/premium/simulateur-${slug}.webp`;
      expect(existsSync(join(process.cwd(), 'public', fichier)), fichier).toBe(true);
      expect(renderToStaticMarkup(<PremiumPaywall contenu="simulateur" simulateur={slug} />)).toContain(encodeURIComponent(fichier));
    }
  });
});

describe('les moyens de paiement : une seule liste, la même partout', () => {
  const noms = MOYENS_DE_PAIEMENT.flat();

  it('les puces, la question « Comment je paie ? » et l’aperçu de partage les nomment tous', () => {
    const puces = texte(renderToStaticMarkup(<MoyensDePaiement />));
    const reponse = QUESTIONS.find((q) => q.q === 'Comment je paie ?')!.r;
    const partage = String(metaTarifs.openGraph?.description).replace(/[\u00a0\u202f]/g, ' ');
    for (const nom of noms) {
      expect(puces).toContain(nom);
      expect(reponse).toContain(nom);
      expect(partage).toContain(nom);
    }
    expect(PHRASE_DES_MOYENS).toBe(
      'Vous payez avec Airtel Money, Moov Money, Zamani Cash, Nita, Amanata ou Coris Money, ou par carte Visa ou Mastercard.',
    );
  });

  it('aucun autre fichier du site ne recopie la liste à la main', () => {
    for (const f of ['src/app/plus/tarifs/page.tsx', 'src/app/paiement/PaymentContent.tsx', 'src/config/pricing.ts', 'src/components/nfi-plus/elements.tsx']) {
      expect(readFileSync(join(process.cwd(), f), 'utf8'), f).not.toMatch(/Airtel Money[,'’ ]/);
    }
  });
});
