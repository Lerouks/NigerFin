import { describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

/**
 * Lot du 23/12/2026 :
 * - fiches entreprises (T2, T12, T13, X23) : une vraie erreur de lecture lève,
 *   au lieu d'une 404 gardée en cache ; une fiche absente reste une 404 ; le
 *   titre s'écrit « Nom : secteur » ;
 * - liste des paiements (demande A41) : un admin sans double vérification
 *   reçoit un refus clair, au lieu de ses seuls paiements présentés en silence
 *   comme la liste.
 */

const etat = vi.hoisted(() => ({
  fiche: { data: null as unknown, error: null as unknown },
  sansService: false,
  role: 'admin',
  verifiee: false,
  mac: false,
}));

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('next/og', () => ({
  ImageResponse: class {
    constructor(
      public element: unknown,
      public options: unknown,
    ) {}
  },
}));
vi.mock('@/lib/admin-auth', () => ({
  PAGE_VERIFICATION: '/connexion/verification',
  sessionVerifiee: vi.fn(async () => etat.verifiee),
  appDuMac: vi.fn(async () => etat.mac),
}));
vi.mock('@/lib/supabase', () => ({
  createServiceClient: vi.fn(() => {
    if (etat.sansService) return null;
    const requete = { select: () => requete, eq: () => requete, maybeSingle: async () => etat.fiche };
    return { from: () => requete };
  }),
  createServerSupabaseClient: vi.fn(async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'compte-1' } } }) },
    from: () => {
      const requete = { select: () => requete, eq: () => requete, single: async () => ({ data: { role: etat.role } }) };
      return requete;
    },
  })),
}));

import { NOM_DU_SITE } from '@/lib/config';
import { generateMetadata, revalidate } from '@/app/entreprises/[slug]/page';
import EnterpriseOgImage from '@/app/entreprises/[slug]/opengraph-image';
import { GET as listerPaiements } from '@/app/api/payment/list/route';

const params = (slug: string) => ({ params: Promise.resolve({ slug }) });

describe('fiche entreprise : une panne n’est jamais prise pour une absence', () => {
  it('une vraie erreur de lecture lève (rien n’est gardé en cache)', async () => {
    etat.sansService = false;
    etat.fiche = { data: null, error: { code: '57014', message: 'délai dépassé' } };
    await expect(generateMetadata(params('bagri'))).rejects.toThrow(/strategic_enterprises/);
    await expect(EnterpriseOgImage({ params: Promise.resolve({ slug: 'bagri' }) })).rejects.toThrow(/strategic_enterprises/);
  });

  it('une fiche absente ne donne aucune métadonnée : la 404 porte les siennes', async () => {
    etat.fiche = { data: null, error: null };
    await expect(generateMetadata(params('inconnue'))).resolves.toEqual({});
  });

  it('une fiche : « Nom : secteur », type website, l’image du dossier', async () => {
    etat.fiche = {
      data: {
        name: 'BAGRI',
        full_name: 'Banque Agricole du Niger',
        sector: 'Banque & Finance',
        description: "La banque agricole finance l'agriculture du pays.",
      },
      error: null,
    };
    const m = await generateMetadata(params('bagri'));
    expect(m.title).toEqual({ absolute: `BAGRI\u00a0: banque et finance | ${NOM_DU_SITE}` });
    expect(m.description).toBe('Banque Agricole du Niger (BAGRI). La banque agricole finance l’agriculture du pays.');
    expect(m.openGraph).toMatchObject({ type: 'website', url: '/entreprises/bagri', siteName: NOM_DU_SITE, title: 'BAGRI\u00a0: banque et finance' });
    // opengraph-image.tsx, à côté, n'est servie que si la page n'en déclare aucune.
    expect(m.openGraph).not.toHaveProperty('images');
  });

  it('recalculée toutes les heures, comme les autres pages publiques', () => {
    expect(revalidate).toBe(3600);
  });
});

describe('liste des paiements : la double vérification n’est jamais contournée en silence', () => {
  const requete = () => new NextRequest('http://localhost/api/payment/list?page=1&limit=20');

  it('un admin sans double vérification reçoit un refus clair', async () => {
    Object.assign(etat, { role: 'admin', verifiee: false, mac: false, sansService: false });
    const reponse = await listerPaiements(requete());
    expect(reponse.status).toBe(403);
    expect(await reponse.json()).toEqual({
      error: 'Double vérification requise.',
      code: 'verification_requise',
      verification: '/connexion/verification',
    });
  });

  it('une session vérifiée, ou l’app du Mac, passe la porte', async () => {
    // Sans client de service, la route répond 503 juste après la porte : c'est
    // la preuve que la porte s'est ouverte.
    Object.assign(etat, { role: 'admin', verifiee: true, mac: false, sansService: true });
    expect((await listerPaiements(requete())).status).toBe(503);
    Object.assign(etat, { role: 'admin', verifiee: false, mac: true, sansService: true });
    expect((await listerPaiements(requete())).status).toBe(503);
  });
});
