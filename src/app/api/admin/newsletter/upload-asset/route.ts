import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { serverError } from '@/lib/api-error';
import { compressImageBuffer } from '@/lib/image-compress';

// Le SVG est refusé depuis le 6 septembre 2026. C'était le seul format qui
// exigeait un nettoyage HTML côté serveur, donc un DOM simulé, et ce DOM simulé
// est ce qui a mis la newsletter en panne pendant deux mois et demi. Les
// messageries (Gmail, Outlook, Apple Mail) n'affichent de toute façon pas les
// SVG dans un e-mail : le format ne rendait aucun service et portait à lui seul
// le risque d'injection de code dans un envoi signé du domaine.
const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
// 4 Mo : Vercel refuse le corps d'une requête au-delà de 4,5 Mo avant même
// que la route ne le lise (voir src/components/admin/envoi-image.ts).
const MAX_SIZE = 4 * 1024 * 1024;
const BUCKET = 'newsletter-assets';

function safeFilename(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9.-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80);
}

/**
 * POST /api/admin/newsletter/upload-asset
 * Multipart form-data with field "file".
 * Uploads to bucket newsletter-assets, returns the public URL.
 * Admin only.
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ('error' in auth) return auth.error;
    const { serviceClient } = auth;

    let formData: FormData;
    try {
      formData = await req.formData();
    } catch {
      return NextResponse.json({ error: 'Envoi illisible. Choisissez l’image à nouveau.' }, { status: 400 });
    }
    const file = formData.get('file');
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: 'Aucune image reçue. Choisissez l’image à nouveau.' }, { status: 400 });
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: 'Image trop lourde\u00a0: 4\u00a0Mo au plus.' }, { status: 413 });
    }
    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json(
        {
          error: file.type === 'image/svg+xml'
            ? 'Le format SVG n’est pas accepté\u00a0: les messageries ne l’affichent pas. Enregistrez l’image en PNG.'
            : 'Format non accepté. Choisissez une image JPG, PNG, WebP ou GIF.',
        },
        { status: 415 },
      );
    }

    const cleanName = safeFilename(file.name) || `image.${file.type.split('/')[1] ?? 'bin'}`;
    const path = `${new Date().getFullYear()}/${Date.now()}-${cleanName}`;

    const originalBuffer = Buffer.from(await file.arrayBuffer());
    const { buffer } = await compressImageBuffer(originalBuffer, file.type, 'mail');

    const { error: upErr } = await serviceClient.storage.from(BUCKET).upload(path, buffer, {
      contentType: file.type,
      cacheControl: 'public, max-age=31536000, immutable',
      upsert: false,
    });

    // Le message brut du stockage n'a rien à faire à l'écran : il part à Sentry.
    if (upErr) return serverError(upErr, 'admin-newsletter-upload-asset');

    const { data: pub } = serviceClient.storage.from(BUCKET).getPublicUrl(path);
    return NextResponse.json({ url: pub.publicUrl, path });
  } catch (err) {
    return serverError(err, 'admin-newsletter-upload-asset');
  }
}
