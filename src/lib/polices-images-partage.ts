import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Police des images de partage (aperçus WhatsApp, Facebook, Google) : Inter,
 * celle du site, lue sur le disque. Sans police donnée, le moteur des images
 * (Satori, dans next/og) prend sa police par défaut, qui espace mal certains
 * mots : « ACTUALITÉS  ÉCONOMIQUES », « Afrique  de » (vu le 17/12/2026).
 * Une seule graisse, 400, comme le rendu d'avant : la police par défaut n'en
 * avait pas d'autre, et les graisses plus fortes demandées par les images
 * retombent sur celle-ci.
 */
export async function policesDesImagesDePartage() {
  const inter = await readFile(join(process.cwd(), 'public/fonts/pdf/Inter-Regular.otf'));
  return [{ name: 'Inter', data: inter, weight: 400 as const, style: 'normal' as const }];
}
