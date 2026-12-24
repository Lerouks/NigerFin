import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// POST /api/education/progress : une leçon NFI+ ne se coche « lue » (ni ne
// reçoit de score) que pour qui a pu en lire le contenu, la règle de
// /api/apprendre/lecons/[id]. Avant le 23/12/2026, le repère de fin posé sous
// le mur d'un lecteur gratuit cochait une leçon jamais lue.

const LECON = '11111111-1111-4111-8111-111111111111';
const LECTEUR = '22222222-2222-4222-8222-222222222222';
const DEMAIN = new Date(Date.now() + 86_400_000).toISOString();
const HIER = new Date(Date.now() - 86_400_000).toISOString();

let lecon: { access_level: string } | null = null;
let profil: { role: string; subscription_status: string | null; subscription_end: string | null } | null = null;
let verifiee = false;
const enregistrements: Record<string, unknown>[] = [];
const leconsLues: string[] = [];

function chaine(resultat: () => unknown) {
  const c = {
    select: () => c,
    eq: () => c,
    maybeSingle: async () => ({ data: resultat(), error: null }),
    single: async () => ({ data: resultat(), error: null }),
  };
  return c;
}

vi.mock('@/lib/supabase', () => ({
  createServerSupabaseClient: vi.fn(async () => ({
    auth: { getUser: async () => ({ data: { user: { id: LECTEUR } } }) },
    from: (table: string) => {
      if (table === 'user_profiles') return chaine(() => profil);
      if (table === 'user_lesson_progress') {
        return {
          upsert: (ligne: Record<string, unknown>) => {
            enregistrements.push(ligne);
            return chaine(() => ({ lesson_id: ligne.lesson_id, completed_at: ligne.completed_at ?? null, quiz_score: ligne.quiz_score ?? null }));
          },
        };
      }
      throw new Error(`table inattendue : ${table}`);
    },
  })),
  createServiceClient: vi.fn(() => ({
    from: (table: string) => {
      if (table !== 'education_lessons') throw new Error(`table inattendue : ${table}`);
      leconsLues.push(table);
      return chaine(() => lecon);
    },
  })),
}));
vi.mock('@/lib/admin-auth', () => ({ sessionVerifiee: vi.fn(async () => verifiee) }));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));

const noter = async (corps: Record<string, unknown>) => {
  const { POST } = await import('@/app/api/education/progress/route');
  return POST(
    new NextRequest(
      new Request('http://localhost/api/education/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lesson_id: LECON, ...corps }),
      }),
    ),
  );
};

beforeEach(() => {
  lecon = { access_level: 'premium' };
  profil = { role: 'reader', subscription_status: null, subscription_end: null };
  verifiee = false;
  enregistrements.length = 0;
  leconsLues.length = 0;
});

describe('POST /api/education/progress', () => {
  it('coche une leçon gratuite pour tout lecteur connecté', async () => {
    lecon = { access_level: 'free' };
    const res = await noter({ completed: true });
    expect(res.status).toBe(200);
    expect(enregistrements).toHaveLength(1);
  });

  it('refuse de cocher une leçon NFI+ pour un lecteur gratuit, sans rien écrire', async () => {
    const res = await noter({ completed: true });
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe('Réservé aux membres NFI+');
    expect(enregistrements).toHaveLength(0);
  });

  it('refuse aussi le score d’une leçon NFI+ sans accès', async () => {
    expect((await noter({ quiz_score: 100 })).status).toBe(403);
    expect(enregistrements).toHaveLength(0);
  });

  it('coche une leçon NFI+ pour un membre dont l’accès court encore', async () => {
    profil = { role: 'premium', subscription_status: 'active', subscription_end: DEMAIN };
    expect((await noter({ completed: true, quiz_score: 80 })).status).toBe(200);
    expect(enregistrements).toHaveLength(1);
  });

  it('refuse un membre dont l’accès est échu, même avant la tâche de nuit', async () => {
    profil = { role: 'premium', subscription_status: 'active', subscription_end: HIER };
    expect((await noter({ completed: true })).status).toBe(403);
  });

  it('accepte l’administration seulement avec la double vérification', async () => {
    profil = { role: 'admin', subscription_status: null, subscription_end: null };
    expect((await noter({ completed: true })).status).toBe(403);
    verifiee = true;
    expect((await noter({ completed: true })).status).toBe(200);
  });

  it('laisse toujours décocher, sans lire la leçon', async () => {
    expect((await noter({ completed: false })).status).toBe(200);
    expect(leconsLues).toHaveLength(0);
    expect(enregistrements[0]).toMatchObject({ completed_at: null });
  });

  it('répond 404 pour une leçon inconnue', async () => {
    lecon = null;
    expect((await noter({ completed: true })).status).toBe(404);
    expect(enregistrements).toHaveLength(0);
  });
});
