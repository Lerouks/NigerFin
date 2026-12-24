import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase';
import { serverError } from '@/lib/api-error';
import { isValidUUID } from '@/lib/validation';
import { DEMANDE_ILLISIBLE, SERVICE_INDISPONIBLE } from '@/lib/api/messages';
import { sessionVerifiee } from '@/lib/admin-auth';
import { roleEffectif } from '@/lib/access-control';
import type { UserRole } from '@/types';

/** Progression du lecteur connecté dans Apprendre : leçons lues et score des questions de fin. */
export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json([]);

  const { data, error } = await supabase
    .from('user_lesson_progress')
    .select('lesson_id, completed_at, last_viewed_at, quiz_score')
    .eq('user_id', user.id);

  if (error) return serverError(error, 'progress-get');
  return NextResponse.json(data || [], { headers: { 'Cache-Control': 'private, no-store' } });
}

/**
 * Enregistre la lecture d'une leçon (`completed`) et/ou le score de sa question
 * de fin (`quiz_score`, de 0 à 100). Un champ absent n'est pas touché : noter
 * le score ne décoche pas une leçon déjà lue.
 */
export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Connexion requise' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: DEMANDE_ILLISIBLE }, { status: 400 });
  }

  if (typeof body !== 'object' || body === null) {
    return NextResponse.json({ error: 'Corps invalide' }, { status: 400 });
  }

  const { lesson_id, completed, quiz_score } = body as { lesson_id?: unknown; completed?: unknown; quiz_score?: unknown };

  if (!isValidUUID(lesson_id)) {
    return NextResponse.json({ error: 'lesson_id invalide' }, { status: 400 });
  }
  if (completed !== undefined && typeof completed !== 'boolean') {
    return NextResponse.json({ error: 'completed doit être vrai ou faux' }, { status: 400 });
  }
  if (
    quiz_score !== undefined &&
    (typeof quiz_score !== 'number' || !Number.isInteger(quiz_score) || quiz_score < 0 || quiz_score > 100)
  ) {
    return NextResponse.json({ error: 'quiz_score doit être un entier de 0 à 100' }, { status: 400 });
  }
  if (completed === undefined && quiz_score === undefined) {
    return NextResponse.json({ error: 'Rien à enregistrer' }, { status: 400 });
  }

  // Une leçon NFI+ ne se note (lue, score) que si son contenu a pu être lu :
  // la règle de /api/apprendre/lecons/[id], un membre dont l'accès court
  // encore ou l'administration vérifiée. Décocher reste permis à tous. Avant le
  // 23/12/2026, le repère de fin, posé sous le mur d'un lecteur gratuit,
  // cochait une leçon jamais lue.
  if (completed === true || quiz_score !== undefined) {
    const service = createServiceClient();
    if (!service) {
      return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
    }
    const { data: lecon } = await service
      .from('education_lessons')
      .select('access_level')
      .eq('id', lesson_id)
      .maybeSingle();
    if (!lecon) {
      return NextResponse.json({ error: 'Leçon introuvable' }, { status: 404 });
    }
    if (lecon.access_level === 'premium') {
      const { data: profil } = await supabase
        .from('user_profiles')
        .select('role, subscription_status, subscription_end')
        .eq('id', user.id)
        .maybeSingle();
      const admin = profil?.role === 'admin' && (await sessionVerifiee(supabase));
      const membre = roleEffectif((profil?.role ?? null) as UserRole | null, profil) === 'premium';
      if (!admin && !membre) {
        return NextResponse.json({ error: 'Réservé aux membres NFI+' }, { status: 403 });
      }
    }
  }

  const now = new Date().toISOString();
  const payload: Record<string, unknown> = {
    user_id: user.id,
    lesson_id,
    last_viewed_at: now,
  };
  if (completed !== undefined) payload.completed_at = completed ? now : null;
  if (quiz_score !== undefined) payload.quiz_score = quiz_score;

  const { data, error } = await supabase
    .from('user_lesson_progress')
    .upsert(payload, { onConflict: 'user_id,lesson_id' })
    .select('lesson_id, completed_at, last_viewed_at, quiz_score')
    .single();

  if (error) return serverError(error, 'progress-upsert');
  return NextResponse.json(data);
}
