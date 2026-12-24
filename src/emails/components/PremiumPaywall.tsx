import * as React from 'react';
import { Button, Section, Text } from '@react-email/components';
import { OUVRE, PRIX_UN_MOIS, prixFr } from '@/components/nfi-plus/offre';
import { souder } from '@/lib/soudure-lignes';
import { colors, fonts } from './tokens';

export interface PremiumPaywallProps {
  /** Adresse de la page Tarifs de NFI+ sur le site. */
  upgradeUrl: string;
}

const police = { fontFamily: fonts.sans } as const;

/**
 * La fin de la newsletter d'un abonné gratuit : le mur NFI+ des articles et
 * des leçons du site (accord du propriétaire du 10/12/2026), dans une version que
 * lisent les messageries. La signature en deux tons, le message, le bouton,
 * le prix d'entrée, puis ce qu'ouvre NFI+, avec les mêmes mots que sur le
 * site. Sans l'image du téléphone, que plusieurs messageries n'affichent pas.
 *
 * L'édition est coupée net après l'intro et la première analyse : ce bloc
 * remplace toute la suite (marchés, chiffres du Niger, revue, citations).
 * Pas de flou en CSS, instable dans Outlook et Yahoo.
 */
export function PremiumPaywall({ upgradeUrl }: PremiumPaywallProps) {
  return (
    <Section style={{ padding: '8px 32px 48px' }}>
      <table
        role="presentation"
        cellPadding={0}
        cellSpacing={0}
        border={0}
        width="100%"
        style={{ borderCollapse: 'collapse', borderTop: `1px solid ${colors.divider}` }}
      >
        <tbody>
          <tr>
            <td style={{ padding: '40px 0 0', textAlign: 'center' }}>
              <Text
                style={{
                  ...police,
                  margin: 0,
                  color: colors.primary,
                  fontSize: '24px',
                  fontWeight: 700,
                  letterSpacing: '-0.5px',
                  lineHeight: 1.15,
                }}
              >
                {souder('La connaissance,')}
                <br />
                <span style={{ color: colors.gold }}>{souder('votre meilleur capital.')}</span>
              </Text>
              <Text style={{ ...police, margin: '16px 0 0', color: '#4b5563', fontSize: '16px', lineHeight: 1.6 }}>
                {/* Deux lignes voulues : coupée par la messagerie, la phrase laissait
                    « aux membres NFI+. » seul en fin de ligne sur iPhone. */}
                {souder('La suite de cette newsletter')}
                <br />
                {souder('est réservée aux membres NFI+.')}
              </Text>
              <Button
                href={upgradeUrl}
                style={{
                  ...police,
                  display: 'inline-block',
                  marginTop: '28px',
                  padding: '17px 56px',
                  borderRadius: '999px',
                  backgroundColor: colors.primary,
                  color: '#ffffff',
                  fontSize: '16px',
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                Rejoindre NFI+
              </Button>
              <Text style={{ ...police, margin: '12px 0 0', color: colors.inkMuted, fontSize: '14px', lineHeight: 1.5 }}>
                {souder(`Dès ${prixFr(PRIX_UN_MOIS)} pour un mois`)}
              </Text>
              <table
                role="presentation"
                cellPadding={0}
                cellSpacing={0}
                border={0}
                align="center"
                style={{ borderCollapse: 'collapse', margin: '36px auto 0' }}
              >
                <tbody>
                  {OUVRE.map((o) => (
                    <tr key={o.titre}>
                      <td
                        valign="top"
                        style={{
                          ...police,
                          width: '26px',
                          paddingBottom: '14px',
                          color: colors.primary,
                          fontSize: '16px',
                          fontWeight: 700,
                          lineHeight: 1.4,
                          textAlign: 'left',
                        }}
                      >
                        ✓
                      </td>
                      <td
                        style={{
                          ...police,
                          paddingBottom: '14px',
                          color: colors.primary,
                          fontSize: '16px',
                          fontWeight: 600,
                          lineHeight: 1.4,
                          textAlign: 'left',
                        }}
                      >
                        {o.titre}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </td>
          </tr>
        </tbody>
      </table>
    </Section>
  );
}
