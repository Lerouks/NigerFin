import { ImageResponse } from 'next/og';
import { policesDesImagesDePartage } from '@/lib/polices-images-partage';
import { visuelPartage } from '@/components/apprendre/image-partage';
import { SIMULATEURS_MENU } from '@/lib/navigation';

/**
 * Image de partage d'un simulateur (28/12/2026, accord du propriétaire pour les
 * aperçus de partage seulement) : le nom et la phrase du simulateur tels que le
 * menu les écrit, « NFI+ » pour les trois simulateurs réservés. Rien des calculs.
 */
export const runtime = 'nodejs';
export const revalidate = 86400;
export const alt = 'Un simulateur de NFI REPORT';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Le nom et la ligne d'un simulateur, ceux de la rubrique s'il est inconnu. */
function texteDuSimulateur(slug: string): { titre: string; ligne: string } {
  const simulateur = SIMULATEURS_MENU.find((s) => s.href === `/simulateurs/${slug}`);
  if (!simulateur) return { titre: 'Simulateurs', ligne: 'Des simulateurs d’économie et de finance' };
  const ligne = simulateur.detail ?? '';
  return { titre: simulateur.label, ligne: simulateur.premium ? `${ligne} · NFI+` : ligne };
}

export default async function ImageSimulateur({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { titre, ligne } = texteDuSimulateur(slug);
  const fonts = await policesDesImagesDePartage();
  return new ImageResponse(visuelPartage({ titre, ligne, rubrique: 'Simulateurs', adresse: 'nfireport.com/simulateurs' }), {
    ...size,
    fonts,
  });
}
