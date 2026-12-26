import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { compressImageBuffer } from '@/lib/image-compress';
import { serverError } from '@/lib/api-error';

// Vercel refuse le corps d'une requête au-delà de 4,5 Mo avant même que cette
// route ne le lise (même limite que src/lib/factures/certifiee.ts) : annoncer
// 5 Mo, comme avant le 23/12/2026, promettait un envoi que la plateforme
// coupait. L'écran réduit les photos trop lourdes avant l'envoi
// (src/components/admin/envoi-image.ts).
const TAILLE_MAX = 4 * 1024 * 1024;

export async function POST(req: NextRequest) {
  // Contrôle d'accès unique, le même que toutes les autres routes /api/admin :
  // requireAdmin vérifie la session ET le rôle, et rend le client de service.
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;
  const service = auth.serviceClient;

  // Parse form data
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

  // Validate file type
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowedTypes.includes(file.type)) {
    return NextResponse.json({ error: 'Format non accepté. Choisissez une image JPG, PNG, WebP ou GIF.' }, { status: 415 });
  }

  if (file.size > TAILLE_MAX) {
    return NextResponse.json({ error: 'Image trop lourde\u00a0: 4\u00a0Mo au plus.' }, { status: 413 });
  }

  // Generate unique filename with cryptographically secure random ID
  const ext = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'jpg';
  const filename = `${Date.now()}-${randomUUID()}.${ext}`;
  const path = `articles/${filename}`;

  // Compressée avant l'envoi, dans son format : 300 Ko visés, 1 200 px de large au moins.
  const originalBuffer = Buffer.from(await file.arrayBuffer());
  const { buffer, beforeBytes, afterBytes } = await compressImageBuffer(originalBuffer, file.type, 'site');

  // Upload to Supabase Storage
  const { error: uploadError } = await service.storage
    .from('article-images')
    .upload(path, buffer, {
      contentType: file.type,
      upsert: false,
      cacheControl: '31536000',
    });

  if (uploadError) {
    return serverError(uploadError, 'admin-upload');
  }

  // Get public URL
  const { data: { publicUrl } } = service.storage
    .from('article-images')
    .getPublicUrl(path);

  return NextResponse.json({
    url: publicUrl,
    originalSize: beforeBytes,
    compressedSize: afterBytes,
    savedPercent: beforeBytes > 0 ? Math.round(((beforeBytes - afterBytes) / beforeBytes) * 100) : 0,
  });
}
