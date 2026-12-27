import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import { requireAdmin } from '@/lib/admin-auth';
import { serverError } from '@/lib/api-error';
import { CADRAGES, cadrer, HAUTEUR_MIN, LARGEUR_MIN } from '@/lib/nfi-plus/cadrage';

// Vercel refuse un envoi au-delà de 4,5 Mo ; l'écran réduit la photo avant (envoi-image.ts).
const TAILLE_MAX = 4 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const refus = (error: string, status = 400) => NextResponse.json({ error }, { status });
const part = (valeur: FormDataEntryValue | null) => {
  const n = typeof valeur === 'string' ? Number.parseFloat(valeur) : NaN;
  return n >= 0 && n <= 1 ? n : 0.5;
};

/**
 * La photo qui remplace le fleuve (« Fenêtres et murs ») : recadrée autour du
 * point choisi aux trois formats du site, puis rangée sous une seule adresse.
 */
export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const envoi = await request.formData().catch(() => null);
  const fichier = envoi?.get('file');
  if (!envoi || !(fichier instanceof File) || fichier.size === 0) return refus('Aucune photo reçue. Choisissez-la à nouveau.');
  if (!TYPES.includes(fichier.type)) return refus('Format non accepté. Choisissez une photo JPG, PNG ou WebP.', 415);
  if (fichier.size > TAILLE_MAX) return refus('Photo trop lourde\u00a0: 4\u00a0Mo au plus.', 413);

  const octets = Buffer.from(await fichier.arrayBuffer());
  const point = { x: part(envoi.get('x')), y: part(envoi.get('y')) };
  const noirEtBlanc = envoi.get('noirEtBlanc') !== 'non';

  let images: { fin: string; image: Buffer }[];
  try {
    // Les dimensions une fois la photo redressée : un iPhone note seulement son sens.
    const { autoOrient } = await sharp(octets).metadata();
    const photo = { largeur: autoOrient.width, hauteur: autoOrient.height };
    if (photo.largeur < LARGEUR_MIN || photo.hauteur < HAUTEUR_MIN) {
      return refus('Photo trop petite\u00a0: 1\u202f200\u00a0pixels de large et 800 de haut au moins.');
    }
    images = await Promise.all(
      CADRAGES.map(async (c) => ({
        fin: c.fin,
        image: await sharp(octets)
          .autoOrient()
          .extract(cadrer(photo, c, point))
          .resize(c.largeur, c.hauteur)
          .grayscale(noirEtBlanc)
          .webp({ quality: 82 })
          .toBuffer(),
      })),
    );
  } catch {
    return refus('Photo illisible. Choisissez un autre fichier.');
  }

  const rangement = auth.serviceClient.storage.from('article-images');
  const nom = `nfi-plus/${Date.now()}-${randomUUID().slice(0, 8)}`;
  const envois = await Promise.all(
    images.map(({ fin, image }) =>
      rangement.upload(`${nom}-${fin}.webp`, image, { contentType: 'image/webp', cacheControl: '31536000' }),
    ),
  );
  const echec = envois.find((e) => e.error);
  if (echec) return serverError(echec.error, 'admin-nfi-plus-photo');

  return NextResponse.json({ base: rangement.getPublicUrl(nom).data.publicUrl });
}
