import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import sharp from 'sharp';
import type { SupabaseClient } from '@supabase/supabase-js';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('@/lib/admin-auth', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/lib/articles', () => ({ getAllArticles: vi.fn() }));
vi.mock('@/lib/apprendre/donnees', () => ({ getCours: vi.fn() }));
vi.mock('@/lib/newsletter/apercu-telephone', () => ({ ARTICLES_DU_TELEPHONE: 2, apercuDeLArticle: (a: { titre: string }) => a.titre }));

import { revalidatePath, revalidateTag } from 'next/cache';
import { getAllArticles } from '@/lib/articles';
import { getCours } from '@/lib/apprendre/donnees';
import { REGLAGES_D_ORIGINE } from '@/lib/nfi-plus/reglages';
import { GET, PUT } from '@/app/api/admin/nfi-plus/route';
import { POST } from '@/app/api/admin/nfi-plus/photo/route';
import { admin, baseFactice, filtre, rendue, sansDoubleVerification } from './admin-contenu-base-factice';

/** Les routes de l'écran « Fenêtres et murs ». */

const article = (titre: string, isPremium: boolean) => ({ titre, isPremium, slug: { current: titre } });
const PHOTO = { base: 'https://exemple.supabase.co/storage/v1/object/public/article-images/nfi-plus/1766-ab12', alt: 'Le marché' };

const envoi = (corps: unknown) =>
  new NextRequest('http://localhost/api/admin/nfi-plus', { method: 'PUT', body: typeof corps === 'string' ? corps : JSON.stringify(corps) });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getAllArticles).mockResolvedValue({ articles: [article('reserve', true), article('gratuit', false), article('autre', false)], total: 3 } as never);
  vi.mocked(getCours).mockResolvedValue([
    { lecons: [{ premium: false, href: '/apprendre/a#un' }, { premium: true, href: '/apprendre/a#deux' }] },
  ] as never);
});

describe('lire l’écran', () => {
  it('donne les réglages changés et une page où voir chaque fenêtre et chaque mur', async () => {
    const base = baseFactice(() => ({ data: { fenetres_et_murs: { fleuve: false } } }));
    admin(base.client);
    const corps = await (await rendue(GET())).json();
    expect(corps).toEqual({
      reglages: { fleuve: false },
      ou: { articleGratuit: '/articles/gratuit', articleReserve: '/articles/reserve', lecon: '/apprendre/a#deux' },
      telephone: ['reserve', 'gratuit'],
    });
  });

  it('sans article ni leçon lisibles, l’écran s’ouvre quand même', async () => {
    vi.mocked(getAllArticles).mockRejectedValue(new Error('panne'));
    vi.mocked(getCours).mockRejectedValue(new Error('panne'));
    admin(baseFactice(() => ({ data: { fenetres_et_murs: {} } })).client);
    const corps = await (await rendue(GET())).json();
    expect(corps.ou).toEqual({ articleGratuit: null, articleReserve: null, lecon: null });
  });

  it('une lecture en échec répond 503, jamais des réglages d’origine', async () => {
    for (const reponse of [{ error: { message: 'délai' } }, { data: null }]) {
      admin(baseFactice(() => reponse).client);
      expect((await rendue(GET())).status).toBe(503);
    }
  });
});

describe('enregistrer', () => {
  it('ne garde que ce qui diffère, sur la seule ligne des réglages, et refait les pages', async () => {
    const base = baseFactice((d) => (d.operation === 'update' ? { data: d.valeurs } : undefined));
    admin(base.client);
    const reponse = await rendue(PUT(envoi({ ...REGLAGES_D_ORIGINE, telephone: false, delai: 14, photo: PHOTO, prelaunch_enabled: false })));
    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual({ reglages: { telephone: false, delai: 14, photo: PHOTO } });
    const [ecriture, ...autres] = base.demandes;
    expect(autres).toEqual([]);
    // Une seule colonne écrite : jamais l'ouverture du site.
    expect(ecriture!.valeurs).toEqual({ fenetres_et_murs: { telephone: false, delai: 14, photo: PHOTO } });
    expect(filtre(ecriture!, 'eq', 'id')).toBe(1);
    expect(revalidateTag).toHaveBeenCalledWith('reglages-nfi-plus', { expire: 0 });
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });

  it('refuse en clair, sans rien écrire', async () => {
    const base = baseFactice();
    admin(base.client);
    for (const [corps, message] of [
      ['{pas du json', 'Demande illisible. Rechargez la page, puis recommencez.'],
      [[], 'Demande illisible. Rechargez la page, puis recommencez.'],
      [{ ...REGLAGES_D_ORIGINE, titre: '' }, 'Le titre de la fenêtre est vide.'],
      [{ ...REGLAGES_D_ORIGINE, photo: { base: 'https://ailleurs.com/a', alt: 'x' } }, 'La photo est introuvable. Choisissez-la à nouveau.'],
    ] as const) {
      const reponse = await rendue(PUT(envoi(corps)));
      expect(reponse.status).toBe(400);
      expect(await reponse.json()).toEqual({ error: message });
    }
    expect(base.from).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('une écriture en échec ne refait aucune page', async () => {
    admin(baseFactice(() => ({ error: { message: 'panne' } })).client);
    expect((await rendue(PUT(envoi(REGLAGES_D_ORIGINE)))).status).toBe(500);
    admin(baseFactice(() => ({ data: null })).client);
    expect((await rendue(PUT(envoi(REGLAGES_D_ORIGINE)))).status).toBe(404);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe('la photo', () => {
  const ranges: { chemin: string; image: Buffer; options: unknown }[] = [];
  const rangement = (echec = false) =>
    ({
      storage: {
        from: (seau: string) => ({
          upload: async (chemin: string, image: Buffer, options: unknown) => {
            ranges.push({ chemin: `${seau}/${chemin}`, image, options });
            return { error: echec ? { message: 'plein' } : null };
          },
          getPublicUrl: (chemin: string) => ({ data: { publicUrl: `https://exemple.supabase.co/storage/v1/object/public/${seau}/${chemin}` } }),
        }),
      },
    }) as unknown as SupabaseClient;

  const demande = (fichier: File | null, champs: Record<string, string> = {}) => {
    const corps = new FormData();
    if (fichier) corps.append('file', fichier);
    for (const [cle, valeur] of Object.entries(champs)) corps.append(cle, valeur);
    return new NextRequest('http://localhost/api/admin/nfi-plus/photo', { method: 'POST', body: corps });
  };
  /** Moitié gauche rouge, moitié droite bleue : le cadrage se lit dans la couleur. */
  const photo = async (largeur: number, hauteur: number) => {
    const rouge = await sharp({ create: { width: Math.round(largeur / 2), height: hauteur, channels: 3, background: '#e00000' } }).png().toBuffer();
    const octets = await sharp({ create: { width: largeur, height: hauteur, channels: 3, background: '#0000e0' } })
      .composite([{ input: rouge, left: 0, top: 0 }])
      .jpeg()
      .toBuffer();
    return new File([new Uint8Array(octets)], 'photo.jpg', { type: 'image/jpeg' });
  };
  const couleur = async (image: Buffer) => (await sharp(image).stats()).channels.map((c) => Math.round(c.mean));

  beforeEach(() => {
    ranges.length = 0;
  });

  it('range les trois cadrages sous une seule adresse, en noir et blanc', async () => {
    admin(rangement());
    const reponse = await rendue(POST(demande(await photo(2000, 1400))));
    expect(reponse.status).toBe(200);
    const { base } = await reponse.json();
    expect(base).toMatch(/\/article-images\/nfi-plus\/\d+-[a-f0-9]{8}$/);
    const nom = base.split('/public/')[1];
    expect(ranges.map((r) => r.chemin).sort()).toEqual([`${nom}-haut-1100.webp`, `${nom}-large-1200.webp`, `${nom}-large-800.webp`]);
    for (const { chemin, image, options } of ranges) {
      const { width, height, format } = await sharp(image).metadata();
      expect(`${width}x${height} ${format}`).toBe(chemin.includes('haut') ? '1100x1207 webp' : chemin.includes('800') ? '800x477 webp' : '1200x715 webp');
      expect(options).toMatchObject({ contentType: 'image/webp' });
      const teintes = await couleur(image);
      expect(Math.max(...teintes) - Math.min(...teintes)).toBeLessThan(4);
    }
  });

  it('suit le point choisi, et garde les couleurs si on le demande', async () => {
    admin(rangement());
    await rendue(POST(demande(await photo(2400, 1300), { x: '0', y: '0.5', noirEtBlanc: 'non' })));
    const haut = ranges.find((r) => r.chemin.includes('haut'))!;
    const [r, , b] = await couleur(haut.image);
    expect(r).toBeGreaterThan(180);
    expect(b).toBeLessThan(40);
  });

  it('refuse en clair ce qui ne donnerait pas une belle photo, sans rien ranger', async () => {
    admin(rangement());
    for (const [fichier, statut, message] of [
      [null, 400, 'Aucune photo reçue. Choisissez-la à nouveau.'],
      [new File(['x'], 'a.gif', { type: 'image/gif' }), 415, 'Format non accepté. Choisissez une photo JPG, PNG ou WebP.'],
      [new File([new Uint8Array(4 * 1024 * 1024 + 1)], 'a.jpg', { type: 'image/jpeg' }), 413, 'Photo trop lourde : 4 Mo au plus.'],
      [new File(['pas une image'], 'a.jpg', { type: 'image/jpeg' }), 400, 'Photo illisible. Choisissez un autre fichier.'],
      [await photo(1000, 900), 400, 'Photo trop petite : 1 200 pixels de large et 800 de haut au moins.'],
    ] as const) {
      const reponse = await rendue(POST(demande(fichier)));
      expect(reponse.status, message).toBe(statut);
      expect((await reponse.json()).error.replace(/[\u00a0\u202f]/g, ' ')).toBe(message);
    }
    expect(ranges).toHaveLength(0);
  });

  it('un rangement en échec se dit, sans adresse', async () => {
    admin(rangement(true));
    const reponse = await rendue(POST(demande(await photo(1300, 900))));
    expect(reponse.status).toBe(500);
    expect(await reponse.json()).not.toHaveProperty('base');
  });
});

it('sans administration vérifiée, aucune des trois routes ne répond', async () => {
  sansDoubleVerification();
  expect((await rendue(GET())).status).toBe(403);
  expect((await rendue(PUT(envoi(REGLAGES_D_ORIGINE)))).status).toBe(403);
  expect((await rendue(POST(new NextRequest('http://localhost/x', { method: 'POST' })))).status).toBe(403);
});
