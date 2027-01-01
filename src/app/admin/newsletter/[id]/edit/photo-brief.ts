/**
 * Préparation des photos du Relevé NFI dans le navigateur, avant leur envoi au serveur.
 *
 * - « portrait » : la une, en 1200 × 800. La recette du portrait de Franklin validé par
 *   le propriétaire le 14/12/2026 : noir et blanc, contraste ×1,08, le point noir de la photo ramené
 *   au noir du bandeau (#0b0b0c) et jamais plus sombre. Depuis le 01/01/2027, la photo
 *   s'éteint en ovale avant ses quatre bords et peut être plus étroite que la une : la tête et
 *   les épaules tiennent entières, sans arête visible (essayé sur huit portraits de citations).
 * - « info » : l'info de la semaine et les brèves, en couleur, au format 16:9, 1200 × 675.
 *
 * Les réglages choisissent la partie gardée (taille, position) et, pour la une, la
 * profondeur des noirs.
 *
 * Crédit gravé (choix du propriétaire du 19/12/2026) : le crédit d'une photo « info » s'écrit en
 * petit et en blanc dans son coin en bas à droite, sur un léger voile, comme la mention
 * « Images RTN » des vidéos NFI. Le serveur garde la photo propre et la photo gravée : un
 * crédit corrigé se regrave sur la photo propre.
 */

import { phraseDuServeur } from '@/app/admin/lib/appel-admin';

export type FormePhoto = 'portrait' | 'info';

export const FORMES: Record<FormePhoto, { largeur: number; hauteur: number; qualite: number }> = {
  portrait: { largeur: 1200, hauteur: 800, qualite: 0.86 },
  info: { largeur: 1200, hauteur: 675, qualite: 0.8 },
};

/** Le curseur « Taille » : sous 1, un portrait recule et le noir de la une l'entoure. */
export const TAILLES: Record<FormePhoto, { min: number; max: number }> = {
  portrait: { min: 0.4, max: 3 },
  info: { min: 1, max: 3 },
};

export interface Reglages {
  /** 1 : toute la largeur (ou hauteur) utile ; 2 : deux fois plus près ; 0,7 (portrait) : plus loin. */
  taille: number;
  /** Position de 0 (gauche, haut) à 1 (droite, bas), sur l'axe qui a de la marge. */
  x: number;
  y: number;
  /** Le gris de la photo qui devient le noir du bandeau. */
  noirs: number;
}

export const REGLAGES: Record<FormePhoto, Reglages> = {
  portrait: { taille: 0.72, x: 0.5, y: 0.06, noirs: 40 },
  info: { taille: 1, x: 0.5, y: 0.5, noirs: 0 },
};

/** Le noir du bandeau de la une, où le portrait se fond : #0b0b0c. */
const NOIR = 11;
const FOND_DE_LA_UNE = '#0b0b0c';
/** L'ovale du portrait : son centre, un peu au-dessus du milieu, et la part du rayon où il s'éteint. */
const CENTRE_DE_L_OVALE = 0.46;
const FONDU = 0.5;
const CONTRASTE = 1.08;

export function chargerImage(fichier: Blob): Promise<HTMLImageElement> {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(fichier);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('Cette image ne se lit pas. Essayez une photo en JPEG ou en PNG.')); };
    img.src = url;
  });
}

/** La partie de la photo gardée, en pixels de la photo d'origine ; elle dépasse la photo quand un portrait recule. */
function zone(img: HTMLImageElement, forme: FormePhoto, r: Reglages) {
  const { largeur, hauteur } = FORMES[forme];
  const ratio = largeur / hauteur;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (sw / sh > ratio) sw = sh * ratio;
  else sh = sw / ratio;
  const taille = Math.max(TAILLES[forme].min, r.taille);
  sw /= taille;
  sh /= taille;
  // Sur un axe où la photo est plus petite que le cadre, elle reste au milieu.
  const debut = (photo: number, cadre: number, v: number) => (photo - cadre) * (photo > cadre ? Math.max(0, Math.min(1, v)) : 0.5);
  return { sx: debut(img.naturalWidth, sw, r.x), sy: debut(img.naturalHeight, sh, r.y), sw, sh };
}

/** Les axes sur lesquels la photo a de la marge : seuls leurs curseurs servent. */
export function marges(img: HTMLImageElement, forme: FormePhoto, r: Reglages): { x: boolean; y: boolean } {
  const { sw, sh } = zone(img, forme, r);
  return { x: img.naturalWidth - sw > 1, y: img.naturalHeight - sh > 1 };
}

function toile(l: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(l));
  c.height = Math.max(1, Math.round(h));
  const x = c.getContext('2d');
  if (!x) throw new Error('Le navigateur refuse de traiter l’image.');
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = 'high';
  return [c, x];
}

/** Ce que la photo couvre sur la toile finale, en pixels : tout, sauf quand un portrait recule. */
interface Cadre { x0: number; y0: number; x1: number; y1: number }

/** Découpe, puis réduit par moitiés : une seule réduction crénèle les grandes photos. */
function recadrer(img: HTMLImageElement, forme: FormePhoto, r: Reglages): [HTMLCanvasElement, Cadre] {
  const { largeur, hauteur } = FORMES[forme];
  const { sx, sy, sw, sh } = zone(img, forme, r);
  // La part du cadre où il y a de la photo : découper hors de l'image ne se dessine pas partout pareil.
  const gx = Math.max(0, sx);
  const gy = Math.max(0, sy);
  const gw = Math.min(img.naturalWidth, sx + sw) - gx;
  const gh = Math.min(img.naturalHeight, sy + sh) - gy;
  const cadre = { x0: ((gx - sx) / sw) * largeur, y0: ((gy - sy) / sh) * hauteur, x1: ((gx - sx + gw) / sw) * largeur, y1: ((gy - sy + gh) / sh) * hauteur };
  const utile = cadre.x1 - cadre.x0;
  // Première toile limitée à quatre fois la largeur finale : jamais une toile géante.
  const echelle = Math.min(1, (utile * 4) / gw);
  let [c, x] = toile(gw * echelle, gh * echelle);
  x.drawImage(img, gx, gy, gw, gh, 0, 0, c.width, c.height);
  while (c.width / 2 >= utile) {
    const [d, y] = toile(c.width / 2, c.height / 2);
    y.drawImage(c, 0, 0, d.width, d.height);
    c = d;
    x = y;
  }
  const [f, fx] = toile(largeur, hauteur);
  fx.fillStyle = FOND_DE_LA_UNE;
  fx.fillRect(0, 0, largeur, hauteur);
  fx.drawImage(c, cadre.x0, cadre.y0, utile, cadre.y1 - cadre.y0);
  return [f, cadre];
}

/** Fondu doux, comme la recette validée : 0 au bord, 1 à l'intérieur. */
const lisse = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };

/** Noir et blanc (luminance ITU-R 601), contraste, noirs ramenés au bandeau, puis l'ovale qui s'éteint avant les bords de la photo. */
function fondreLePortrait(c: HTMLCanvasElement, noirs: number, cadre: Cadre): void {
  const x = c.getContext('2d')!;
  const { width: L, height: H } = c;
  const image = x.getImageData(0, 0, L, H);
  const d = image.data;
  const gris = new Float32Array(L * H);
  // La moyenne se prend sur la photo seule, sans le noir ajouté autour.
  let somme = 0;
  let points = 0;
  for (let j = 0, i = 0; j < gris.length; i += 4, j++) {
    gris[j] = (d[i]! * 299 + d[i + 1]! * 587 + d[i + 2]! * 114) / 1000;
    const px = j % L;
    const py = (j - px) / L;
    if (px >= cadre.x0 && px < cadre.x1 && py >= cadre.y0 && py < cadre.y1) {
      somme += gris[j]!;
      points++;
    }
  }
  const moyenne = Math.round(somme / Math.max(1, points));
  const pente = (255 - NOIR) / (255 - noirs);
  const cx = (cadre.x0 + cadre.x1) / 2;
  const cy = cadre.y0 + (cadre.y1 - cadre.y0) * CENTRE_DE_L_OVALE;
  const rx = (cadre.x1 - cadre.x0) / 2;
  for (let py = 0; py < H; py++) {
    const vy = (py - cy) / (py < cy ? cy - cadre.y0 : cadre.y1 - cy);
    for (let px = 0; px < L; px++) {
      const m = lisse((1 - Math.hypot((px - cx) / rx, vy)) / FONDU);
      const j = py * L + px;
      const contraste = Math.round(Math.max(0, Math.min(255, moyenne + CONTRASTE * (gris[j]! - moyenne))));
      const v = Math.max(NOIR, Math.min(255, Math.round(NOIR + (contraste - noirs) * pente)));
      const sortie = Math.round(v * m + NOIR * (1 - m));
      const i = j * 4;
      d[i] = sortie;
      d[i + 1] = sortie;
      // Le noir du bandeau est (11, 11, 12) : on garde son léger bleu.
      d[i + 2] = sortie === NOIR ? NOIR + 1 : sortie;
      d[i + 3] = 255;
    }
  }
  x.putImageData(image, 0, 0);
}

/** La police du crédit gravé : celle du site (Inter), en demi-gras, à 2,6 % de la largeur (31 px sur 1200). */
function policeDuCredit(largeur: number): string {
  const famille = (typeof document !== 'undefined' && getComputedStyle(document.body).fontFamily) || 'Inter, Helvetica, Arial, sans-serif';
  return `600 ${Math.round(largeur * 0.026)}px ${famille}`;
}

/** Attend la police du crédit : sans elle, la gravure partirait dans une police de secours. */
export async function policeDuCreditPrete(): Promise<void> {
  try {
    await document.fonts.load(policeDuCredit(1200), 'Photo\u00a0: DGI');
  } catch {
    // La police de secours (Helvetica, Arial) reste lisible : on grave quand même.
  }
}

/**
 * Le crédit gravé en bas à droite, sur une copie de la photo : voile sombre en demi-ellipse
 * sous le texte (la photo garde sa lumière partout ailleurs), texte blanc légèrement ombré.
 * La recette des maquettes du 17/12/2026, choisie le 19/12.
 */
export function graverCredit(c: HTMLCanvasElement, credit: string): HTMLCanvasElement {
  const texte = credit.trim().replace(/ :/g, '\u00a0:');
  const [d, x] = toile(c.width, c.height);
  x.drawImage(c, 0, 0);
  if (!texte) return d;
  const taille = Math.round(c.width * 0.026);
  const marge = Math.round(c.width * 0.02);
  x.font = policeDuCredit(c.width);
  const largeur = x.measureText(texte).width;
  const ry = taille * 3.4;
  const rx = largeur + marge * 3;
  x.save();
  x.translate(c.width, c.height);
  x.scale(rx / ry, 1);
  const voile = x.createRadialGradient(0, 0, 0, 0, 0, ry);
  voile.addColorStop(0, 'rgba(0,0,0,0.46)');
  voile.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  voile.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = voile;
  x.fillRect(-ry, -ry, ry, ry);
  x.restore();
  x.shadowColor = 'rgba(0,0,0,0.6)';
  x.shadowBlur = Math.round(taille * 0.28);
  x.shadowOffsetY = 1;
  x.fillStyle = 'rgba(255,255,255,0.93)';
  x.textAlign = 'right';
  x.textBaseline = 'alphabetic';
  x.fillText(texte, c.width - marge, c.height - marge);
  return d;
}

/** Une photo déjà envoyée, relue pour y graver un crédit (le stockage autorise cette lecture). */
export function chargerPhotoEnvoyee(url: string): Promise<HTMLCanvasElement> {
  return new Promise((ok, ko) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const [c, x] = toile(img.naturalWidth, img.naturalHeight);
        x.drawImage(img, 0, 0);
        ok(c);
      } catch (e) {
        ko(e instanceof Error ? e : new Error('La photo envoyée ne se relit pas.'));
      }
    };
    img.onerror = () => ko(new Error('La photo envoyée ne se relit pas.'));
    img.src = url;
  });
}

/** La photo prête, sur une toile : l'aperçu du formulaire et le fichier envoyé en viennent. */
export function preparerPhoto(img: HTMLImageElement, forme: FormePhoto, r: Reglages): HTMLCanvasElement {
  const [c, cadre] = recadrer(img, forme, r);
  if (forme === 'portrait') fondreLePortrait(c, Math.max(0, Math.min(80, r.noirs)), cadre);
  return c;
}

export function enJpeg(c: HTMLCanvasElement, forme: FormePhoto, nom: string): Promise<File> {
  return new Promise((ok, ko) => {
    c.toBlob(
      (b) => (b ? ok(new File([b], nom, { type: 'image/jpeg' })) : ko(new Error('La photo n’a pas pu être préparée.'))),
      'image/jpeg',
      FORMES[forme].qualite,
    );
  });
}

/** Envoie la photo préparée dans le stockage des images de la newsletter ; rend son adresse publique. */
export async function envoyerPhoto(fichier: File): Promise<string> {
  const donnees = new FormData();
  donnees.append('file', fichier);
  const res = await fetch('/api/admin/newsletter/upload-asset', { method: 'POST', body: donnees });
  const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !json.url) {
    const phrase = typeof json.error === 'string' ? phraseDuServeur(json.error) : null;
    throw new Error(phrase ?? `L’envoi de la photo a échoué (erreur ${res.status}).`);
  }
  return json.url;
}
