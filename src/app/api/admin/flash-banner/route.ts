import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-auth';
import { serverError } from '@/lib/api-error';

/**
 * Un flash tel qu'il s'enregistre : une étiquette et un texte, jamais vides.
 * Avant le 23/12/2026, rien n'était vérifié : un flash sans texte
 * s'enregistrait, et le bandeau public affichait une étiquette seule.
 */
const Flash = z.object({
  tag: z.string().trim().min(1).max(40),
  text: z.string().trim().min(1).max(500),
});

const Modification = z.object({
  enabled: z.boolean().optional(),
  items: z.array(Flash).max(50).optional(),
});

function messageDuRefus(error: z.ZodError): string {
  const probleme = error.issues[0];
  const champ = probleme?.path.at(-1);
  const tropLong = probleme?.code === 'too_big';
  if (champ === 'text') return tropLong ? 'Un flash dépasse 500 caractères. Raccourcissez-le.' : 'Chaque flash doit avoir un texte.';
  if (champ === 'tag') return tropLong ? 'Une étiquette dépasse 40 caractères. Raccourcissez-la.' : 'Chaque flash doit avoir une étiquette.';
  if (champ === 'items' && tropLong) return 'Le bandeau accepte 50 flashs au plus.';
  return 'Données invalides. Rechargez la page, puis recommencez.';
}

// GET: admin read of flash banner config
export async function GET() {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const { data, error } = await auth.serviceClient
    .from('flash_banner')
    .select('enabled, items, updated_at')
    .order('id')
    .limit(1)
    .maybeSingle();

  // Une lecture en échec n'est pas un bandeau vide et masqué : l'écran le dit.
  if (error) {
    return NextResponse.json({ error: 'La lecture du bandeau a échoué. Réessayez.' }, { status: 503 });
  }

  if (!data) {
    return NextResponse.json({ enabled: false, items: [] });
  }

  return NextResponse.json(data);
}

// PUT: admin update flash banner
export async function PUT(request: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;
  const { serviceClient } = auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Demande illisible. Rechargez la page, puis recommencez.' }, { status: 400 });
  }

  const parsed = Modification.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: messageDuRefus(parsed.error) }, { status: 400 });
  }
  const { enabled, items } = parsed.data;
  if (enabled === undefined && items === undefined) {
    return NextResponse.json({ error: 'Rien à enregistrer.' }, { status: 400 });
  }

  // Get the first row ID
  const { data: existing, error: erreurLecture } = await serviceClient
    .from('flash_banner')
    .select('id')
    .order('id')
    .limit(1)
    .maybeSingle();

  if (erreurLecture) {
    return serverError(erreurLecture, 'admin-flash-banner-read');
  }
  if (!existing) {
    return NextResponse.json({ error: 'Le réglage du flash info est introuvable. Rechargez la page.' }, { status: 404 });
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (enabled !== undefined) updates.enabled = enabled;
  if (items !== undefined) updates.items = items;

  const { data, error } = await serviceClient
    .from('flash_banner')
    .update(updates)
    .eq('id', existing.id)
    .select()
    .single();

  if (error) {
    return serverError(error, 'admin-flash-banner');
  }

  revalidateTag('flash-banner', 'max');
  revalidatePath('/');
  return NextResponse.json(data);
}
