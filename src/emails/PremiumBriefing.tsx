import * as React from 'react';
import { Body, Container, Head, Html, Preview, Section, Text, Hr } from '@react-email/components';
import { colors, fonts, lineHeights, sizes } from './components/tokens';
import { Header } from './components/Header';
import { MarketTable } from './components/MarketTable';
import { NigerKpiBlock } from './components/NigerKpiBlock';
import { HeadlineCard } from './components/HeadlineCard';
import { ChartBlock } from './components/ChartBlock';
import { QuoteBlock } from './components/QuoteBlock';
import { DigestList } from './components/DigestList';
import { Sponsor } from './components/Sponsor';
import { Radar } from './components/Radar';
import { ToolsPromoBlock } from './components/ToolsPromoBlock';
import { DiscoverBlock } from './components/DiscoverBlock';
import { EditoNote } from './components/EditoNote';
import { Footer } from './components/Footer';
import { PremiumPaywall } from './components/PremiumPaywall';
import type { NewsletterIssue } from './types';

export interface PremiumBriefingProps {
  issue: NewsletterIssue;
  siteUrl: string;
  managePreferencesUrl?: string;
  unsubscribeUrl?: string;
  socials?: { instagram?: string; facebook?: string; linkedin?: string; tiktok?: string };
  /**
   * Audience pour ce rendu spécifique :
   *  - 'premium' (défaut) : tout le contenu visible
   *  - 'free'             : email coupé après l'intro + 1er headline + mur
   *                         NFI+, reste des blocs supprimé
   */
  audience?: 'premium' | 'free';
}

function IntroBlock({ issue }: { issue: NewsletterIssue }) {
  // Lettrine sur la première lettre alphabétique du paragraphe.
  const match = issue.intro.paragraph.match(/^(\s*)([\p{L}])/u);
  const firstChar = match?.[2] ?? '';
  const remainder = match ? issue.intro.paragraph.slice((match[1]?.length ?? 0) + (match[2]?.length ?? 0)) : issue.intro.paragraph;

  return (
    <Section style={{ padding: '52px 32px 24px' }}>
      {issue.intro.eyebrow ? (
        <Text
          style={{
            margin: '0 0 14px',
            color: colors.gold,
            fontFamily: fonts.sans,
            fontSize: '11px',
            fontWeight: 700,
            letterSpacing: '4px',
            textTransform: 'uppercase',
          }}
        >
          {issue.intro.eyebrow}
        </Text>
      ) : null}
      <Text
        style={{
          margin: '0 0 28px',
          color: colors.ink,
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: '30px',
          fontWeight: 700,
          letterSpacing: '-0.7px',
          lineHeight: 1.25,
        }}
      >
        {issue.intro.heading}
      </Text>
      <Text
        style={{
          margin: '0 0 28px',
          color: colors.inkSoft,
          fontFamily: fonts.sans,
          fontSize: '16px',
          lineHeight: lineHeights.relaxed,
        }}
      >
        {firstChar ? (
          <span
            style={{
              display: 'inline-block',
              float: 'left',
              color: colors.gold,
              fontFamily: "Arial, Helvetica, sans-serif",
              fontSize: '64px',
              fontWeight: 700,
              letterSpacing: '-2px',
              lineHeight: 0.85,
              marginRight: '12px',
              marginTop: '4px',
            }}
          >
            {firstChar}
          </span>
        ) : null}
        {remainder}
      </Text>

      {issue.intro.summary && issue.intro.summary.length > 0 ? (
        <table
          role="presentation"
          cellPadding={0}
          cellSpacing={0}
          border={0}
          width="100%"
          style={{ borderCollapse: 'collapse', borderTop: `1px solid ${colors.divider}`, borderBottom: `1px solid ${colors.divider}`, margin: '8px 0 4px' }}
        >
          <tr>
            <td style={{ padding: '14px 0' }}>
              <Text
                style={{
                  margin: '0 0 12px',
                  color: colors.gold,
                  fontFamily: fonts.sans,
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '4px',
                  textTransform: 'uppercase',
                }}
              >
                Au sommaire
              </Text>
              {issue.intro.summary.map((item, idx) => {
                const isLast = idx === issue.intro.summary!.length - 1;
                return (
                  <table key={idx} role="presentation" cellPadding={0} cellSpacing={0} border={0} width="100%" style={{ borderCollapse: 'collapse' }}>
                    <tr>
                      <td width={56} style={{ verticalAlign: 'middle', paddingRight: '14px' }}>
                        <Text
                          style={{
                            margin: 0,
                            color: colors.gold,
                            fontFamily: fonts.sans,
                            fontSize: '20px',
                            fontWeight: 900,
                            letterSpacing: '0.5px',
                            lineHeight: 1,
                          }}
                        >
                          {item.number}
                        </Text>
                      </td>
                      <td style={{ verticalAlign: 'middle', padding: isLast ? '10px 0 0' : '10px 0', borderTop: idx === 0 ? 'none' : `1px dashed ${colors.divider}` }}>
                        <Text data-colonne="184"
                          style={{
                            margin: 0,
                            color: colors.ink,
                            fontFamily: fonts.sans,
                            fontSize: '15px',
                            fontWeight: 600,
                            lineHeight: lineHeights.normal,
                            letterSpacing: '-0.1px',
                          }}
                        >
                          {item.label}
                        </Text>
                      </td>
                    </tr>
                  </table>
                );
              })}
            </td>
          </tr>
        </table>
      ) : null}
    </Section>
  );
}

export function PremiumBriefing({
  issue,
  siteUrl,
  managePreferencesUrl,
  unsubscribeUrl,
  socials,
  audience = 'premium',
}: PremiumBriefingProps) {
  const headlines = issue.headlines ?? [];
  const isFree = audience === 'free';
  return (
    <Html lang="fr">
      <Head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <meta name="x-apple-disable-message-reformatting" />
        <meta name="color-scheme" content="light only" />
        <meta name="supported-color-schemes" content="light only" />
        <title>{issue.subject}</title>
        {/* Téléphones étroits : les chiffres clés passent l'un sous l'autre (côte à côte, leurs
            nombres en 32 px imposaient 377 px au mail sur un écran de 320 à 375), et le bouton
            « Accéder » de chaque simulateur passe sous son texte (336 px à 320) ; le tableau des
            marchés resserre ses marges (333 px à 320). Sous 400 px, l'en-tête se resserre aussi pour
            que « NFI REPORT », la mention et la date tiennent chacun sur une ligne. Sous 360 px, la date et la durée de
            lecture resserrent leurs lettres : avec la police de l'iPhone, elles élargissaient le mail de 4 px
            sur un écran de 320 (12/12/2026). Avec les vrais cours (« BRVM Composite », « 483,06 points »,
            « 72 969 FCFA »), le tableau des marchés imposait 458 px au mail sur tous les téléphones : sous
            480 px, la petite courbe sur 7 jours disparaît (Gmail ne l'affiche jamais) et la variation passe
            sous le chiffre, comme dans « Les cours du jour » du site sur téléphone ; le trait entre deux
            marchés est alors porté par la ligne entière (porté par deux cellules, il faisait une marche
            d'un pixel au milieu). Le filet qui remplace
            les chiffres clés prenait 100 % de la largeur plus sa marge, soit 32 px de trop : il prend
            désormais la largeur restante (12/12/2026). */}
        <style
          dangerouslySetInnerHTML={{
            __html:
              '@media only screen and (max-width:480px){table.nfi-kpi{margin-left:0!important;margin-right:0!important;border-spacing:0!important}td.nfi-kpi-cell{display:block!important;width:auto!important;padding-bottom:18px!important}td.nfi-outil-icone{display:none!important}td.nfi-outil-texte,td.nfi-outil-bouton{display:block!important;width:auto!important}td.nfi-outil-bouton{padding:10px 0 0!important;text-align:left!important}table.nfi-marche{padding-left:16px!important;padding-right:16px!important}td.nfi-marche-nom{padding-left:10px!important}td.nfi-marche-courbe{display:none!important}td.nfi-marche-valeur,td.nfi-marche-variation{display:block!important;width:auto!important;text-align:right!important}td.nfi-marche-valeur{padding:12px 10px 3px 4px!important;border-bottom:none!important}td.nfi-marche-variation{padding:0 10px 12px 4px!important}td.nfi-marche-nom,td.nfi-marche-variation{border-bottom:none!important}tr.nfi-marche-ligne{border-bottom:1px solid ' +
              colors.divider +
              '}hr.nfi-filet{margin-left:16px!important;margin-right:16px!important}}@media only screen and (max-width:400px){td.nfi-une{padding-left:16px!important;padding-right:16px!important}.nfi-une-titre{font-size:26px!important;letter-spacing:4px!important;white-space:nowrap!important}.nfi-une-mention{letter-spacing:2px!important;white-space:nowrap!important}td.nfi-une-filet{width:20px!important}td.nfi-meta{padding-left:16px!important;padding-right:16px!important}.nfi-meta-texte{letter-spacing:1.5px!important;white-space:nowrap!important}}@media only screen and (max-width:360px){.nfi-meta-texte{letter-spacing:1.2px!important}}',
          }}
        />
      </Head>
      <Preview>{issue.preheader}</Preview>
      <Body
        style={{
          margin: 0,
          padding: 0,
          backgroundColor: colors.paper,
          fontFamily: fonts.sans,
          color: colors.ink,
          WebkitTextSizeAdjust: '100%',
        }}
      >
        <Container
          style={{
            width: '100%',
            maxWidth: `${sizes.containerWidth}px`,
            margin: '0 auto',
            backgroundColor: colors.surface,
            borderTop: `4px solid ${colors.gold}`,
          }}
        >
          <Header
            issueNumber={issue.number}
            issueDateLabel={issue.issueDateLabel}
            readTimeMinutes={issue.readTimeMinutes}
            webViewUrl={issue.webViewUrl}
            coverHeadline={issue.coverHeadline}
            editionType={issue.editionType}
          />

          {issue.editoNote ? (
            <EditoNote
              eyebrow={issue.editoNote.eyebrow}
              body={issue.editoNote.body}
              signature={issue.editoNote.signature}
            />
          ) : null}

          {issue.quote ? <QuoteBlock {...issue.quote} /> : null}

          <IntroBlock issue={issue} />

          {/* Pour les abonnés gratuits : on garde uniquement le 1er headline
              (la promesse principale de l'édition) puis le mur NFI+.
              Les autres blocs (marché, KPI, digest, radar, etc.) sont réservés
              aux membres NFI+. */}
          {isFree ? (
            <>
              {headlines[0] ? (
                <HeadlineCard
                  {...headlines[0]}
                  sectionNumeral={headlines[0].sectionNumeral ?? 'III'}
                  dropCap
                />
              ) : null}
              <PremiumPaywall upgradeUrl={`${siteUrl}/plus/tarifs?ref=newsletter_paywall`} />
            </>
          ) : (
            <>
              <MarketTable
                title={issue.market.title}
                caption={issue.market.caption}
                rows={issue.market.rows}
                source={issue.market.source}
              />

              {issue.nigerKpi ? (
                <NigerKpiBlock
                  eyebrow={issue.nigerKpi.eyebrow}
                  title={issue.nigerKpi.title}
                  caption={issue.nigerKpi.caption}
                  items={issue.nigerKpi.items}
                />
              ) : (
                <Hr className="nfi-filet" style={{ borderColor: colors.divider, margin: '8px 32px', width: 'auto' }} />
              )}

              {headlines[0] ? (
                <HeadlineCard
                  {...headlines[0]}
                  sectionNumeral={headlines[0].sectionNumeral ?? 'III'}
                  dropCap
                />
              ) : null}

              {issue.chart ? <ChartBlock {...issue.chart} /> : null}

              {issue.sponsor ? <Sponsor {...issue.sponsor} /> : null}

              {headlines[1] ? (
                <HeadlineCard
                  {...headlines[1]}
                  sectionNumeral={headlines[1].sectionNumeral ?? 'IV'}
                />
              ) : null}

              {issue.digest ? (
                <DigestList
                  sectionNumeral={issue.digest.sectionNumeral ?? 'V'}
                  eyebrow={issue.digest.eyebrow}
                  title={issue.digest.title}
                  items={issue.digest.items}
                />
              ) : null}

              {issue.radar ? (
                <Radar
                  sectionNumeral={issue.radar.sectionNumeral ?? 'VI'}
                  eyebrow={issue.radar.eyebrow}
                  title={issue.radar.title}
                  items={issue.radar.items}
                />
              ) : null}

              {issue.toolsPromo ? (
                <ToolsPromoBlock
                  sectionNumeral={issue.toolsPromo.sectionNumeral ?? 'VII'}
                  eyebrow={issue.toolsPromo.eyebrow}
                  title={issue.toolsPromo.title}
                  caption={issue.toolsPromo.caption}
                  items={issue.toolsPromo.items}
                />
              ) : null}

              {issue.discover ? (
                <DiscoverBlock
                  sectionNumeral={issue.discover.sectionNumeral ?? 'VIII'}
                  eyebrow={issue.discover.eyebrow}
                  title={issue.discover.title}
                  caption={issue.discover.caption}
                  items={issue.discover.items}
                />
              ) : null}
            </>
          )}

          <Footer
            siteUrl={siteUrl}
            managePreferencesUrl={managePreferencesUrl}
            unsubscribeUrl={unsubscribeUrl}
            socials={socials}
            nextIssueLabel={issue.nextIssueLabel}
          />
        </Container>

        {/* Marge bas pour aérer dans Gmail web */}
        <Section style={{ height: '32px', backgroundColor: colors.paper }}>&nbsp;</Section>
      </Body>
    </Html>
  );
}

export default PremiumBriefing;
