import { ImageResponse } from 'next/og';
import { policesDesImagesDePartage } from '@/lib/polices-images-partage';
import { formatPrice, PREMIUM_MONTHLY_PRICE } from '@/config/pricing';

export const runtime = 'nodejs';
export const revalidate = 86400;

export const alt = 'Tarifs NFI+ de NFI REPORT';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** L'image de partage des tarifs NFI+ (ex-tarifs Premium, renommés le 07/12/2026). */
export default async function TarifsOgImage() {
  const unMois = formatPrice(PREMIUM_MONTHLY_PRICE).replace(' ', ' ');
  const fonts = await policesDesImagesDePartage();
  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: 'linear-gradient(135deg, #0a0a0a 0%, #1a1a1a 100%)',
          padding: '80px',
          fontFamily: 'Inter',
        }}
      >
        <div style={{ color: '#8a8e95', fontSize: '28px', fontWeight: 600 }}>Tarifs NFI+</div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', maxWidth: '1040px' }}>
          <div style={{ color: '#ffffff', fontSize: '72px', fontWeight: 800, lineHeight: 1.05, letterSpacing: '-0.02em' }}>
            Rejoindre NFI+
          </div>
          <div style={{ color: '#9ca3af', fontSize: '32px', lineHeight: 1.4 }}>
            {`Dès ${unMois} pour un mois. Rien n’est prélevé ensuite.`}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid rgba(255,255,255,0.12)',
            paddingTop: '28px',
          }}
        >
          <div style={{ color: '#ffffff', fontSize: '28px', fontWeight: 700 }}>NFI REPORT</div>
          <div style={{ color: '#6b7280', fontSize: '20px' }}>nfireport.com/plus/tarifs</div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
