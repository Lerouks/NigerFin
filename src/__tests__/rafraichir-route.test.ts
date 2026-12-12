import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

/**
 * L'app NFI publie ses articles directement en base : sans cette route, le cache
 * des pages (étape 9) les cachait jusqu'à une heure. Elle n'agit que pour un
 * admin, et ne rafraîchit que les pages des articles.
 */

let admin = true;
const revalides: Array<string | null | undefined> = [];

vi.mock('@/lib/admin-auth', () => ({
  requireAdmin: async () =>
    admin ? { user: { id: 'admin' } } : { error: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) },
}));
vi.mock('@/lib/revalidation-contenus', () => ({
  revaliderArticles: (slug?: string | null) => {
    revalides.push(slug);
  },
}));

const { POST } = await import('@/app/api/admin/rafraichir/route');

function requete(corps: unknown) {
  return new NextRequest('https://nfireport.com/api/admin/rafraichir', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corps),
  });
}

describe('POST /api/admin/rafraichir', () => {
  beforeEach(() => {
    admin = true;
    revalides.length = 0;
  });

  it('rafraîchit les pages des articles et celle de l’article', async () => {
    const r = await POST(requete({ type: 'article', slug: 'brvm-seance-du-jour' }));
    expect(r.status).toBe(200);
    expect(revalides).toEqual(['brvm-seance-du-jour']);
  });

  it('rafraîchit les listes sans page d’article quand l’adresse est douteuse', async () => {
    await POST(requete({ type: 'article', slug: '../admin' }));
    expect(revalides).toEqual([null]);
  });

  it('refuse un autre type de contenu', async () => {
    const r = await POST(requete({ type: 'page' }));
    expect(r.status).toBe(400);
    expect(revalides).toHaveLength(0);
  });

  it('ne fait rien pour qui n’est pas admin', async () => {
    admin = false;
    const r = await POST(requete({ type: 'article', slug: 'a' }));
    expect(r.status).toBe(401);
    expect(revalides).toHaveLength(0);
  });
});
