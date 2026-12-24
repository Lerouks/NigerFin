import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// La route des « j'aime » sur une fausse base en mémoire. Depuis la migration
// 00040 (11/12/2026), le client du lecteur ne peut plus écrire : la route
// vérifie la demande, puis écrit avec le client de service.

type Ligne = Record<string, unknown>;

let tables: Record<string, Ligne[]>;
let connecte: { id: string } | null;
let numero = 0;

/** Une fausse table PostgREST, avec les seuls appels de la route. */
function table(nom: string, ecritureRefusee: boolean) {
  const lignes = (tables[nom] ??= []);
  const filtres: ((l: Ligne) => boolean)[] = [];
  let operation: 'select' | 'insert' | 'delete' = 'select';
  let valeurs: Ligne = {};
  const refus = { data: null, error: { code: '42501', message: `permission denied for table ${nom}` } };
  const executer = () => {
    if (operation !== 'select' && ecritureRefusee) return refus;
    if (operation === 'insert') {
      numero += 1;
      lignes.push({ id: `like-${numero}`, ...valeurs });
      return { data: null, error: null };
    }
    const trouvees = lignes.filter((l) => filtres.every((f) => f(l)));
    if (operation === 'delete') {
      for (const l of trouvees) lignes.splice(lignes.indexOf(l), 1);
      return { data: null, error: null };
    }
    return { data: trouvees[0] ?? null, error: null };
  };
  const requete = {
    select: () => requete,
    insert(v: Ligne) {
      operation = 'insert';
      valeurs = v;
      return requete;
    },
    delete() {
      operation = 'delete';
      return requete;
    },
    eq(colonne: string, valeur: unknown) {
      filtres.push((l) => String(l[colonne]) === String(valeur));
      return requete;
    },
    maybeSingle: async () => executer(),
    then: (resoudre: (v: unknown) => unknown, rejeter?: (e: unknown) => unknown) =>
      Promise.resolve(executer()).then(resoudre, rejeter),
  };
  return requete;
}

vi.mock('@/lib/supabase', () => ({
  createServerSupabaseClient: vi.fn(async () => ({
    from: (nom: string) => table(nom, true),
    auth: { getUser: async () => ({ data: { user: connecte } }) },
  })),
  createServiceClient: vi.fn(() => ({ from: (nom: string) => table(nom, false) })),
}));
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn(async () => ({ limited: false, remaining: 10, resetAt: new Date() })),
  RATE_LIMITS: { likes: { limit: 30, windowMs: 60000 } },
}));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));

const ARTICLE = '550e8400-e29b-41d4-a716-446655440000';
const LECTEUR = '00000000-0000-4000-8000-000000000001';
const AUTRE = '00000000-0000-4000-8000-000000000002';

const aimer = (articleId: string) =>
  new NextRequest(new Request('http://localhost/api/likes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ article_id: articleId }),
  }));

beforeEach(() => {
  tables = {
    articles: [{ id: ARTICLE, status: 'published' }],
    article_likes: [],
    user_profiles: [{ id: LECTEUR, role: 'reader' }, { id: AUTRE, role: 'reader' }],
  };
  connecte = null;
});

describe('POST /api/likes', () => {
  it('refuse un visiteur non connecté', async () => {
    const { POST } = await import('@/app/api/likes/route');
    expect((await POST(aimer(ARTICLE))).status).toBe(401);
    expect(tables.article_likes).toHaveLength(0);
  });

  it('enregistre le j’aime, puis le retire au second appel', async () => {
    connecte = { id: LECTEUR };
    const { POST } = await import('@/app/api/likes/route');
    expect(await (await POST(aimer(ARTICLE))).json()).toEqual({ liked: true });
    expect(tables.article_likes).toEqual([expect.objectContaining({ article_id: ARTICLE, user_id: LECTEUR })]);
    expect(await (await POST(aimer(ARTICLE))).json()).toEqual({ liked: false });
    expect(tables.article_likes).toHaveLength(0);
  });

  it('refuse le j’aime sur un article non publié', async () => {
    tables.articles = [{ id: ARTICLE, status: 'draft' }];
    connecte = { id: LECTEUR };
    const { POST } = await import('@/app/api/likes/route');
    expect((await POST(aimer(ARTICLE))).status).toBe(404);
    expect(tables.article_likes).toHaveLength(0);
  });

  it('ne retire jamais le j’aime d’un autre lecteur', async () => {
    tables.article_likes!.push({ id: 'like-autre', article_id: ARTICLE, user_id: AUTRE });
    connecte = { id: LECTEUR };
    const { POST } = await import('@/app/api/likes/route');
    expect(await (await POST(aimer(ARTICLE))).json()).toEqual({ liked: true });
    expect(tables.article_likes!.map((l) => l.user_id).sort()).toEqual([LECTEUR, AUTRE].sort());
  });

  it('refuse un compte bloqué, sans rien écrire', async () => {
    tables.user_profiles![0] = { id: LECTEUR, role: 'reader', blocked: true };
    connecte = { id: LECTEUR };
    const { POST } = await import('@/app/api/likes/route');
    const res = await POST(aimer(ARTICLE));
    expect(res.status).toBe(403);
    expect(tables.article_likes).toHaveLength(0);
  });

  it('refuse un article qui n’existe pas', async () => {
    connecte = { id: LECTEUR };
    const { POST } = await import('@/app/api/likes/route');
    const res = await POST(aimer('00000000-0000-4000-8000-000000000099'));
    expect(res.status).toBe(404);
    expect(tables.article_likes).toHaveLength(0);
  });
});
