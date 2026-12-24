import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('@/lib/admin-auth', () => ({ requireAdmin: vi.fn() }));

import { admin, baseFactice, rendue } from './admin-contenu-base-factice';
import { compterMessages, filtrerMessages, lienDeReponse } from '@/app/admin/MessagesManager';
import {
  BANDEAU_IPHONE,
  erreurDesFlashs,
  FLASH_SANS_ETIQUETTE,
  FLASH_SANS_TEXTE,
  nettoyerFlashs,
  partieVisible,
} from '@/components/admin/flash-info';
import { lienQuitteLaPage } from '@/components/admin/useChangementsNonEnregistres';
import { flashsAffichables } from '@/components/BreakingNews';

const routeFlash = () => import('@/app/api/admin/flash-banner/route');

function requete(corps: string | unknown): NextRequest {
  return new NextRequest(new Request('http://localhost/api/admin/flash-banner', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: typeof corps === 'string' ? corps : JSON.stringify(corps),
  }));
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('A24 : les compteurs des messages', () => {
  const messages = [
    { status: 'unread' as const }, { status: 'unread' as const },
    { status: 'read' as const }, { status: 'replied' as const },
  ];

  it('« Tous » compte toute la liste, quel que soit le filtre choisi', () => {
    expect(compterMessages(messages)).toEqual({ total: 4, unread: 2, read: 1, replied: 1 });
    expect(compterMessages(filtrerMessages(messages, ''))).toEqual({ total: 4, unread: 2, read: 1, replied: 1 });
  });

  it('chaque filtre ne garde que son statut', () => {
    expect(filtrerMessages(messages, 'unread')).toHaveLength(2);
    expect(filtrerMessages(messages, 'replied')).toHaveLength(1);
  });
});

describe('A28 : répondre à un message', () => {
  const message = {
    email: 'lecteur+essai@exemple.ne',
    subject: 'Abonnement & facture',
    full_name: 'Un lecteur',
    created_at: '2026-12-20T10:00:00.000Z',
    message: 'Bonjour,\nune question.',
  };

  it('le lien prépare la réponse sans toucher au statut, adresse et sujet encodés', () => {
    const lien = lienDeReponse(message);
    expect(lien.startsWith('mailto:lecteur%2Bessai@exemple.ne?subject=')).toBe(true);
    const parametres = new URLSearchParams(lien.slice(lien.indexOf('?') + 1));
    expect(parametres.get('subject')).toBe('Re: Abonnement & facture');
    expect(parametres.get('body')).toContain('Message de Un lecteur, reçu le');
    expect(parametres.get('body')).toContain('Bonjour,\nune question.');
  });
});

describe('A27 : un flash ne s’enregistre jamais vide', () => {
  it('l’écran refuse un texte ou une étiquette vides, espaces compris', () => {
    expect(erreurDesFlashs([{ tag: 'MARCHÉS', text: '   ' }])).toBe(FLASH_SANS_TEXTE);
    expect(erreurDesFlashs([{ tag: ' ', text: 'La BRVM progresse.' }])).toBe(FLASH_SANS_ETIQUETTE);
    expect(erreurDesFlashs([{ tag: 'MARCHÉS', text: 'La BRVM progresse.' }])).toBeNull();
    expect(nettoyerFlashs([{ tag: ' MARCHÉS ', text: ' Texte ' }])).toEqual([{ tag: 'MARCHÉS', text: 'Texte' }]);
  });

  it.each([
    [{ items: [{ tag: 'MARCHÉS', text: '  ' }] }, 'Chaque flash doit avoir un texte.'],
    [{ items: [{ tag: '', text: 'La BRVM progresse.' }] }, 'Chaque flash doit avoir une étiquette.'],
    [{ items: [{ tag: 'MARCHÉS', text: 'x'.repeat(501) }] }, 'Un flash dépasse 500 caractères. Raccourcissez-le.'],
    [{ items: [{ tag: 'x'.repeat(41), text: 'La BRVM progresse.' }] }, 'Une étiquette dépasse 40 caractères. Raccourcissez-la.'],
    [{}, 'Rien à enregistrer.'],
    ['{illisible', 'Demande illisible. Rechargez la page, puis recommencez.'],
  ])('la route refuse %j en 400, sans écrire', async (corps, message) => {
    const base = baseFactice();
    admin(base.client);
    const { PUT } = await routeFlash();

    const reponse = await rendue(PUT(requete(corps)));

    expect(reponse.status).toBe(400);
    expect((await reponse.json()).error).toBe(message);
    expect(base.from).not.toHaveBeenCalled();
  });

  it('les flashs sont enregistrés sans les espaces autour', async () => {
    const base = baseFactice((d) => {
      if (d.operation === 'select') return { data: { id: 1 } };
      if (d.operation === 'update') return { data: { id: 1, ...(d.valeurs as object) } };
      return undefined;
    });
    admin(base.client);
    const { PUT } = await routeFlash();

    expect((await rendue(PUT(requete({ items: [{ tag: ' MARCHÉS ', text: ' La BRVM progresse. ' }] })))).status).toBe(200);
    const ecriture = base.demandes.find((d) => d.operation === 'update');
    expect((ecriture?.valeurs as Record<string, unknown>).items).toEqual([{ tag: 'MARCHÉS', text: 'La BRVM progresse.' }]);
  });

  it('une lecture en échec n’est pas un bandeau vide : 503', async () => {
    const base = baseFactice(() => ({ error: { message: 'panne' } }));
    admin(base.client);
    const { GET } = await routeFlash();

    const reponse = await rendue(GET());
    expect(reponse.status).toBe(503);
    expect(await reponse.json()).not.toHaveProperty('items');
  });

  it('le bandeau public écarte un flash déjà enregistré sans texte', () => {
    const items = [
      { tag: 'MARCHÉS', text: '' },
      { tag: 'ÉNERGIE', text: '   ' },
      { tag: '', text: 'La BRVM progresse.' },
    ];
    expect(flashsAffichables(items)).toEqual([{ tag: '', text: 'La BRVM progresse.' }]);
  });
});

describe('A27 : ce qu’un iPhone montre du flash', () => {
  // Une police à chasse fixe : 6 px par caractère, 6 px pour « … ».
  const largeurDe = (s: string) => s.length * 6;

  it('un texte qui tient est entier', () => {
    expect(partieVisible('Court', largeurDe, 100)).toEqual({ visible: 'Court', coupe: false });
  });

  it('un texte trop long est coupé à la plus longue tête qui tient avec « … »', () => {
    const { visible, coupe } = partieVisible('La BRVM termine la semaine en hausse', largeurDe, 60);
    expect(coupe).toBe(true);
    expect(largeurDe(visible) + largeurDe('…')).toBeLessThanOrEqual(60);
    expect(visible).toBe('La BRVM t');
  });

  it('la largeur fixe suit les classes du bandeau public', () => {
    // px-4 ×2, éclair 14, gap-1.5, gap-3, trait 1 px, gap-3, gap-3, ml-1, bouton Fermer 22.
    expect(BANDEAU_IPHONE.largeurFixe).toBe(115);
    expect(BANDEAU_IPHONE.policeTexte.graisse).toBe(500);
  });
});

describe('A27 : quitter l’écran avec des changements non enregistrés', () => {
  const ici = 'https://nfireport.com/admin/contenu/flash';

  it('un lien interne vers une autre page demande confirmation', () => {
    expect(lienQuitteLaPage({ href: '/admin' }, ici)).toBe(true);
    expect(lienQuitteLaPage({ href: 'https://nfireport.com/admin/site' }, ici)).toBe(true);
  });

  it('une ancre, un autre onglet, un téléchargement ou un autre site ne demandent rien', () => {
    expect(lienQuitteLaPage({ href: '#bas' }, ici)).toBe(false);
    expect(lienQuitteLaPage({ href: '/admin', target: '_blank' }, ici)).toBe(false);
    expect(lienQuitteLaPage({ href: '/export.csv', hasDownload: true }, ici)).toBe(false);
    expect(lienQuitteLaPage({ href: 'mailto:contact@nfireport.com' }, ici)).toBe(false);
    expect(lienQuitteLaPage({ href: 'https://www.brvm.org/' }, ici)).toBe(false);
  });
});
