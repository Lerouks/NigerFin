import { ImageResponse } from 'next/og';
import { policesDesImagesDePartage } from '@/lib/polices-images-partage';

export const runtime = 'nodejs';
export const revalidate = 86400;

export const alt = 'Niger : chiffres clés et entreprises';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function NigerOgImage() {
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ width: '12px', height: '12px', borderRadius: '9999px', background: '#8a8e95' }} />
          <div style={{ color: '#8a8e95', fontSize: '22px', letterSpacing: '0.25em', textTransform: 'uppercase', fontWeight: 700 }}>
            NIGER
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', maxWidth: '1040px' }}>
          <div style={{ color: '#ffffff', fontSize: '72px', fontWeight: 800, lineHeight: 1.05, letterSpacing: '-0.02em' }}>
            Économie du Niger
          </div>
          <div style={{ color: '#9ca3af', fontSize: '30px', lineHeight: 1.4 }}>
            Les chiffres officiels du pays, chacun avec sa source,
            et les entreprises qui pèsent dans son économie.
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
          <div style={{ color: '#6b7280', fontSize: '20px' }}>nfireport.com/niger</div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
