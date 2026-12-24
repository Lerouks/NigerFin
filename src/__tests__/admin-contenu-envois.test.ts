import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('@/lib/audit', () => ({ logAuditEvent: vi.fn(async () => undefined), SYSTEM_AUDIT_ID: '00000000-0000-0000-0000-000000000000', AUTEUR_SYSTEME: { admin_id: null, par_le_systeme: true } }));
vi.mock('@/lib/supabase', () => ({ createServiceClient: vi.fn(() => null), createServerSupabaseClient: vi.fn(async () => null) }));
vi.mock('@/lib/admin-auth', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/lib/revalidation-contenus', () => ({ revaliderPagesLegales: vi.fn(), revaliderEntreprises: vi.fn(), revaliderArticles: vi.fn() }));
vi.mock('@/lib/image-compress', () => ({
  compressImageBuffer: vi.fn(async (buffer: Buffer) => ({ buffer, beforeBytes: buffer.length, afterBytes: buffer.length })),
}));

import * as Sentry from '@sentry/nextjs';
import { revaliderPagesLegales } from '@/lib/revalidation-contenus';
import { admin, baseFactice, rendue } from './admin-contenu-base-factice';
import {
  decisionPourImage,
  dimensionsReduites,
  nomAvecExtension,
  TAILLE_MAX_ENVOI,
} from '@/components/admin/envoi-image';

const Mo = 1024 * 1024;

/** Un client dont seul le stockage sert : il note les fichiers reçus. */
function stockageFactice(erreur: { message: string } | null = null) {
  const envois: { seau: string; chemin: string }[] = [];
  const client = {
    storage: {
      from: (seau: string) => ({
        upload: vi.fn(async (chemin: string) => {
          envois.push({ seau, chemin });
          return { error: erreur };
        }),
        getPublicUrl: (chemin: string) => ({ data: { publicUrl: `https://stockage.exemple/${seau}/${chemin}` } }),
      }),
    },
  };
  return { client: client as unknown as SupabaseClient, envois };
}

function envoi(chemin: string, fichier: File): NextRequest {
  const donnees = new FormData();
  donnees.append('file', fichier);
  return new NextRequest(new Request(`http://localhost${chemin}`, { method: 'POST', body: donnees }));
}

const image = (taille: number, type = 'image/jpeg', nom = 'photo.jpg') => new File([new Uint8Array(taille)], nom, { type });

/** Une route d'envoi, vue comme une simple fonction : les deux routes ne rendent pas le même corps. */
type RouteEnvoi = (requete: NextRequest) => Promise<Response | undefined>;

const ROUTES: { nom: string; chemin: string; charger: () => Promise<RouteEnvoi> }[] = [
  { nom: 'images des articles', chemin: '/api/admin/upload', charger: async () => (await import('@/app/api/admin/upload/route')).POST },
  { nom: 'images du Relevé NFI', chemin: '/api/admin/newsletter/upload-asset', charger: async () => (await import('@/app/api/admin/newsletter/upload-asset/route')).POST },
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe('A38 : la limite d’envoi tient sous celle de Vercel (4,5 Mo), et elle est annoncée', () => {
  it('4 Mo au plus, sous les 4,5 Mo que Vercel accepte', () => {
    expect(TAILLE_MAX_ENVOI).toBe(4 * Mo);
    expect(TAILLE_MAX_ENVOI).toBeLessThan(4.5 * 1000 * 1000);
  });

  it.each(ROUTES)('$nom : au-delà de 4 Mo, 413 et une phrase claire, sans rien stocker', async ({ chemin, charger }) => {
    const stockage = stockageFactice();
    admin(stockage.client);
    const POST = await charger();

    const reponse = await rendue(POST(envoi(chemin, image(4 * Mo + 1))));

    expect(reponse.status).toBe(413);
    expect((await reponse.json()).error).toBe('Image trop lourde\u00a0: 4\u00a0Mo au plus.');
    expect(stockage.envois).toHaveLength(0);
  });

  it.each(ROUTES)('$nom : une image de 4 Mo pile passe', async ({ chemin, charger }) => {
    const stockage = stockageFactice();
    admin(stockage.client);
    const POST = await charger();

    const reponse = await rendue(POST(envoi(chemin, image(4 * Mo))));

    expect(reponse.status).toBe(200);
    expect((await reponse.json()).url).toMatch(/^https:\/\/stockage\.exemple\//);
    expect(stockage.envois).toHaveLength(1);
  });

  it.each(ROUTES)('$nom : un format refusé répond 415 en français', async ({ chemin, charger }) => {
    const stockage = stockageFactice();
    admin(stockage.client);
    const POST = await charger();

    const reponse = await rendue(POST(envoi(chemin, image(1000, 'application/pdf', 'document.pdf'))));

    expect(reponse.status).toBe(415);
    expect((await reponse.json()).error).toBe('Format non accepté. Choisissez une image JPG, PNG, WebP ou GIF.');
  });

  it.each(ROUTES)('$nom : un envoi illisible répond 400, sans planter', async ({ chemin, charger }) => {
    const stockage = stockageFactice();
    admin(stockage.client);
    const POST = await charger();

    const reponse = await rendue(POST(new NextRequest(new Request(`http://localhost${chemin}`, {
      method: 'POST',
      headers: { 'Content-Type': 'multipart/form-data; boundary=abc' },
      body: 'pas un formulaire',
    }))));

    expect(reponse.status).toBe(400);
  });

  it('une panne du stockage ne montre pas son message brut : il part à Sentry', async () => {
    const stockage = stockageFactice({ message: 'bucket not found: newsletter-assets' });
    admin(stockage.client);
    const POST = await ROUTES[1]!.charger();

    const reponse = await rendue(POST(envoi(ROUTES[1]!.chemin, image(1000))));

    expect(reponse.status).toBe(500);
    expect(JSON.stringify(await reponse.json())).not.toContain('bucket');
    expect(vi.mocked(Sentry.captureException)).toHaveBeenCalled();
  });
});

describe('A38 : la réduction dans le navigateur', () => {
  it('ramène le plus grand côté à 2 400 pixels, proportions gardées', () => {
    expect(dimensionsReduites(4032, 3024)).toEqual({ largeur: 2400, hauteur: 1800 });
    expect(dimensionsReduites(3024, 4032)).toEqual({ largeur: 1800, hauteur: 2400 });
    expect(dimensionsReduites(1200, 800)).toEqual({ largeur: 1200, hauteur: 800 });
  });

  it('réduit une photo trop lourde ou trop grande, laisse passer le reste', () => {
    expect(decisionPourImage({ type: 'image/jpeg', size: 6 * Mo })).toBe('reduire');
    expect(decisionPourImage({ type: 'image/jpeg', size: Mo }, { largeur: 4032, hauteur: 3024 })).toBe('reduire');
    expect(decisionPourImage({ type: 'image/png', size: Mo }, { largeur: 1200, hauteur: 800 })).toBe('tel-quel');
    expect(decisionPourImage({ type: 'image/svg+xml', size: 1000 })).toBe('format-refuse');
  });

  it('un GIF n’est jamais redessiné : il passe tel quel ou il est refusé', () => {
    expect(decisionPourImage({ type: 'image/gif', size: Mo }, { largeur: 4000, hauteur: 3000 })).toBe('tel-quel');
    expect(decisionPourImage({ type: 'image/gif', size: 5 * Mo })).toBe('trop-lourde');
  });

  it('le fichier produit porte l’extension de son format', () => {
    expect(nomAvecExtension('IMG_0042.HEIC', 'image/jpeg')).toBe('IMG_0042.jpg');
    expect(nomAvecExtension('carte.webp', 'image/png')).toBe('carte.png');
    expect(nomAvecExtension('.jpg', 'image/jpeg')).toBe('image.jpg');
  });
});

describe('A48 : les sections d’une page légale s’enregistrent tout ou rien', () => {
  const S1 = '00000000-0000-4000-8000-000000000301';
  const S2 = '00000000-0000-4000-8000-000000000302';
  const routeLegale = () => import('@/app/api/admin/legal-sections/route');

  function requete(corps: string | unknown): NextRequest {
    return new NextRequest(new Request('http://localhost/api/admin/legal-sections', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: typeof corps === 'string' ? corps : JSON.stringify(corps),
    }));
  }

  const sections = [
    { id: S1, heading: 'Éditeur', text: 'Texte 1', display_order: 0 },
    { id: S2, heading: 'Hébergeur', text: 'Texte 2', display_order: 1 },
  ];

  it('un seul upsert écrit toutes les sections, avec la page lue en base', async () => {
    const base = baseFactice((d) => (d.operation === 'select'
      ? { data: [{ id: S1, page_slug: 'mentions-legales' }, { id: S2, page_slug: 'mentions-legales' }] }
      : undefined));
    admin(base.client);
    const { PUT } = await routeLegale();

    const reponse = await rendue(PUT(requete({ sections: sections.map((s) => ({ ...s, page_slug: 'cgv' })) })));

    expect(reponse.status).toBe(200);
    const ecritures = base.demandes.filter((d) => d.operation !== 'select');
    expect(ecritures).toHaveLength(1);
    expect(ecritures[0]?.operation).toBe('upsert');
    expect(ecritures[0]?.options).toEqual({ onConflict: 'id' });
    const lignes = ecritures[0]?.valeurs as Record<string, unknown>[];
    expect(lignes.map((l) => [l.id, l.page_slug, l.heading])).toEqual([
      [S1, 'mentions-legales', 'Éditeur'],
      [S2, 'mentions-legales', 'Hébergeur'],
    ]);
    expect(vi.mocked(revaliderPagesLegales)).toHaveBeenCalledTimes(1);
  });

  it('une section supprimée entre-temps : 409, et rien n’est écrit', async () => {
    const base = baseFactice((d) => (d.operation === 'select' ? { data: [{ id: S1, page_slug: 'mentions-legales' }] } : undefined));
    admin(base.client);
    const { PUT } = await routeLegale();

    const reponse = await rendue(PUT(requete({ sections })));

    expect(reponse.status).toBe(409);
    expect(base.demandes.filter((d) => d.operation !== 'select')).toHaveLength(0);
    expect(vi.mocked(revaliderPagesLegales)).not.toHaveBeenCalled();
  });

  it('un échec d’écriture le dit, et les pages ne sont pas rafraîchies', async () => {
    const base = baseFactice((d) => {
      if (d.operation === 'select') return { data: [{ id: S1, page_slug: 'cgv' }, { id: S2, page_slug: 'cgv' }] };
      return { error: { message: 'délai dépassé' } };
    });
    admin(base.client);
    const { PUT } = await routeLegale();

    const reponse = await rendue(PUT(requete({ sections })));

    expect(reponse.status).toBe(500);
    expect((await reponse.json()).error).toBe('Rien n’a été enregistré. Réessayez.');
    expect(vi.mocked(revaliderPagesLegales)).not.toHaveBeenCalled();
  });

  it.each([
    ['un corps illisible', '{illisible'],
    ['une section en double', { sections: [sections[0], sections[0]] }],
    ['une section incomplète', { sections: [{ id: S1, heading: 'Éditeur' }] }],
  ])('%s : 400, sans lecture ni écriture', async (_cas, corps) => {
    const base = baseFactice();
    admin(base.client);
    const { PUT } = await routeLegale();

    expect((await rendue(PUT(requete(corps)))).status).toBe(400);
    expect(base.from).not.toHaveBeenCalled();
  });
});
