/**
 * Préparer une image avant de l'envoyer depuis l'admin.
 *
 * Vercel refuse le corps d'une requête au-delà de 4,5 Mo, avant même que la
 * route ne le lise (même limite que src/lib/factures/certifiee.ts). Les
 * routes /api/admin/upload et /api/admin/newsletter/upload-asset acceptent donc
 * 4 Mo au plus. Une photo d'iPhone dépasse souvent ce poids : elle est réduite
 * ici, dans le navigateur, à 2 400 pixels sur son plus grand côté, ce qui
 * suffit largement au site (le serveur la compresse encore ensuite).
 */

export const TAILLE_MAX_ENVOI = 4 * 1024 * 1024;
export const COTE_MAX = 2400;
export const QUALITE_JPEG = 0.85;

export const TEXTE_FORMATS = 'JPG, PNG, WebP ou GIF, 4\u00a0Mo au plus';
export const ACCEPT_IMAGES = 'image/jpeg,image/png,image/webp,image/gif';
export const IMAGE_TROP_LOURDE = 'Image trop lourde\u00a0: 4\u00a0Mo au plus.';
export const FORMAT_REFUSE = 'Format non accepté. Choisissez une image JPG, PNG, WebP ou GIF.';
export const IMAGE_ILLISIBLE = 'Image illisible. Choisissez un autre fichier.';

const FORMATS = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

/** Les dimensions ramenées à `coteMax` sur le plus grand côté, proportions gardées. */
export function dimensionsReduites(
  largeur: number,
  hauteur: number,
  coteMax = COTE_MAX,
): { largeur: number; hauteur: number } {
  const plusGrand = Math.max(largeur, hauteur);
  if (plusGrand <= coteMax) return { largeur, hauteur };
  const rapport = coteMax / plusGrand;
  return {
    largeur: Math.max(1, Math.round(largeur * rapport)),
    hauteur: Math.max(1, Math.round(hauteur * rapport)),
  };
}

export type Decision = 'tel-quel' | 'reduire' | 'trop-lourde' | 'format-refuse';

/**
 * Que faire du fichier choisi. Un GIF n'est jamais redessiné (son animation
 * serait perdue) : il passe tel quel s'il est assez léger. Les dimensions
 * peuvent manquer tant que l'image n'a pas été lue.
 */
export function decisionPourImage(
  fichier: { type: string; size: number },
  dimensions?: { largeur: number; hauteur: number },
): Decision {
  if (!FORMATS.has(fichier.type)) return 'format-refuse';
  if (fichier.type === 'image/gif') return fichier.size <= TAILLE_MAX_ENVOI ? 'tel-quel' : 'trop-lourde';
  const tropGrande = dimensions ? Math.max(dimensions.largeur, dimensions.hauteur) > COTE_MAX : false;
  if (fichier.size <= TAILLE_MAX_ENVOI && !tropGrande) return 'tel-quel';
  return 'reduire';
}

/** Le nom du fichier avec l'extension du format produit. */
export function nomAvecExtension(nom: string, type: string): string {
  const extension = type === 'image/jpeg' ? 'jpg' : type.replace('image/', '');
  const base = nom.replace(/\.[^./\\]+$/, '') || 'image';
  return `${base}.${extension}`;
}

export type ImagePreparee = { ok: true; fichier: File } | { ok: false; message: string };

function encoder(canvas: HTMLCanvasElement, type: string, qualite?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, qualite));
}

function lireImage(fichier: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const adresse = URL.createObjectURL(fichier);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(adresse); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(adresse); reject(new Error('image illisible')); };
    image.src = adresse;
  });
}

/**
 * Le fichier à envoyer, réduit si besoin, ou la raison claire du refus.
 * Ne fonctionne que dans le navigateur.
 */
export async function preparerImage(fichier: File): Promise<ImagePreparee> {
  const premiere = decisionPourImage(fichier);
  if (premiere === 'format-refuse') return { ok: false, message: FORMAT_REFUSE };
  if (premiere === 'trop-lourde') return { ok: false, message: IMAGE_TROP_LOURDE };
  if (fichier.type === 'image/gif') return { ok: true, fichier };

  let image: HTMLImageElement;
  try {
    image = await lireImage(fichier);
  } catch {
    return { ok: false, message: IMAGE_ILLISIBLE };
  }
  const largeur = image.naturalWidth;
  const hauteur = image.naturalHeight;
  if (decisionPourImage(fichier, { largeur, hauteur }) === 'tel-quel') return { ok: true, fichier };

  const cible = dimensionsReduites(largeur, hauteur);
  const canvas = document.createElement('canvas');
  canvas.width = cible.largeur;
  canvas.height = cible.hauteur;
  const ctx = canvas.getContext('2d');
  if (!ctx) return fichier.size <= TAILLE_MAX_ENVOI ? { ok: true, fichier } : { ok: false, message: IMAGE_TROP_LOURDE };
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, cible.largeur, cible.hauteur);

  // Même format quand c'est possible (Safari ne sait pas produire de WebP et
  // rend alors du PNG) ; du JPEG sur fond blanc si le résultat reste trop lourd.
  let blob = await encoder(canvas, fichier.type, fichier.type === 'image/png' ? undefined : QUALITE_JPEG);
  if (!blob || blob.size > TAILLE_MAX_ENVOI || !FORMATS.has(blob.type)) {
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cible.largeur, cible.hauteur);
    blob = await encoder(canvas, 'image/jpeg', QUALITE_JPEG);
  }
  if (!blob || blob.size > TAILLE_MAX_ENVOI) return { ok: false, message: IMAGE_TROP_LOURDE };

  return {
    ok: true,
    fichier: new File([blob], nomAvecExtension(fichier.name, blob.type), { type: blob.type, lastModified: Date.now() }),
  };
}
