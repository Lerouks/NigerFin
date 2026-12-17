import { ImageResponse } from 'next/og';
import { getArticleBySlug } from '@/lib/articles';
import { SECTION_META } from '@/lib/sections';
import { NOM_DU_SITE, TITRE_DU_SITE, truncateSeoDescription } from '@/lib/config';
import { policesDesImagesDePartage } from '@/lib/polices-images-partage';

export const runtime = 'nodejs';
export const revalidate = 3600;

export const alt = 'Article | NFI REPORT';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function ArticleOgImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  // Next 16 transmet params sous forme de promesse. Lu sans await, params.slug
  // valait undefined : aucun article n'était trouvé et chaque partage montrait
  // le titre par défaut au lieu de celui de l'article.
  const { slug } = await params;
  const result = await getArticleBySlug(slug);

  const title =
    result?.article.title ||
    TITRE_DU_SITE;
  // Même libellé que les badges du site (accents compris) : la valeur brute en
  // base est une clé de rubrique, « economie », que l'image affichait telle quelle.
  const article = result?.article;
  const category = article
    ? SECTION_META[article.sections?.[0] ?? article.category]?.label ?? NOM_DU_SITE
    : NOM_DU_SITE;
  const excerpt = result?.article.excerpt || '';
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
          <div
            style={{
              width: '12px',
              height: '12px',
              borderRadius: '9999px',
              background: '#8a8e95',
            }}
          />
          <div
            style={{
              color: '#8a8e95',
              fontSize: '22px',
              letterSpacing: '0.25em',
              textTransform: 'uppercase',
              fontWeight: 700,
            }}
          >
            {String(category).toUpperCase()}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
            maxWidth: '1040px',
          }}
        >
          <div
            style={{
              color: '#ffffff',
              fontSize: '64px',
              fontWeight: 800,
              lineHeight: 1.1,
              letterSpacing: '-0.02em',
              // Jamais un mot seul sur la dernière ligne (« pétrole » le 17/12/2026).
              textWrap: 'pretty',
            }}
          >
            {truncateSeoDescription(title, 120)}
          </div>
          {excerpt && (
            <div
              style={{
                color: '#9ca3af',
                fontSize: '28px',
                lineHeight: 1.4,
                maxWidth: '960px',
              }}
            >
              {truncateSeoDescription(excerpt, 140)}
            </div>
          )}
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
          <div
            style={{
              color: '#ffffff',
              fontSize: '28px',
              fontWeight: 700,
              letterSpacing: '-0.01em',
            }}
          >
            {NOM_DU_SITE}
          </div>
          <div
            style={{
              color: '#6b7280',
              fontSize: '20px',
            }}
          >
            nfireport.com
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
