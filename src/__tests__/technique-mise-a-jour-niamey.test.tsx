import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DynamicLegalPage, mentionMiseAJour } from '@/components/DynamicLegalPage';

/**
 * Pages légales : la date « Dernière mise à jour » suit l'heure de Niamey
 * (UTC+1, sans heure d'été), pas celle du serveur, qui tourne en UTC sur
 * Vercel. Une section enregistrée le 1er décembre à 0 h 30 à Niamey (le
 * 30 novembre à 23 h 30 UTC) affichait « 30 novembre » (constat du 23/12/2026).
 */

const FUSEAU_AVANT = process.env.TZ;

beforeAll(() => {
  // Le serveur de production : en UTC.
  process.env.TZ = 'UTC';
});

afterAll(() => {
  if (FUSEAU_AVANT === undefined) delete process.env.TZ;
  else process.env.TZ = FUSEAU_AVANT;
});

/** Le texte lu, insécables ramenées à des espaces. */
const lu = (texte: string) => texte.replace(/[\u00a0\u202f]/g, ' ');

describe('date de mise à jour des pages légales', () => {
  it('prend le jour de Niamey quand il diffère de celui d’UTC', () => {
    expect(lu(mentionMiseAJour(new Date('2026-11-30T23:30:00Z')))).toBe('Dernière mise à jour : 1er décembre 2026');
    expect(lu(mentionMiseAJour(new Date('2026-12-22T23:59:00Z')))).toBe('Dernière mise à jour : 23 décembre 2026');
  });

  it('garde le même jour en journée', () => {
    expect(lu(mentionMiseAJour(new Date('2026-12-23T12:00:00Z')))).toBe('Dernière mise à jour : 23 décembre 2026');
  });

  it('met une insécable avant le deux-points et ne laisse jamais la date seule sur sa ligne', () => {
    const mention = mentionMiseAJour(new Date('2026-11-30T23:30:00Z'));
    expect(mention).toContain('jour\u00a0:');
    // La seule coupure possible tombe avant « à jour : 1er décembre 2026 ».
    expect(mention.split(' ').at(-1)).toBe('à\u00a0jour\u00a0:\u00a01er\u00a0décembre\u00a02026');
  });

  it('la page affiche la date de la section la plus récente, à l’heure de Niamey', () => {
    const html = renderToStaticMarkup(
      <DynamicLegalPage
        title="Conditions générales d’utilisation"
        initialSections={[
          { id: '1', heading: 'Objet', text: 'Le texte.', display_order: 1, updated_at: '2026-11-02T10:00:00Z' },
          { id: '2', heading: 'Accès', text: 'Le texte.', display_order: 2, updated_at: '2026-11-30T23:30:00Z' },
        ]}
      />,
    );
    expect(lu(html)).toContain('Dernière mise à jour : 1er décembre 2026');
    expect(html).not.toContain('novembre');
  });
});
