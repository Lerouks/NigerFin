import { describe, it, expect, vi } from 'vitest';

// Le Brief fige ses chiffres dans le numéro : aucun appel aux cours du jour pendant le rendu.
vi.mock('@/lib/newsletter/market-sync', () => ({
  getLiveMarketRows: async () => { throw new Error('le Brief ne lit pas les cours du jour au rendu'); },
  getMarketSourceLine: async () => '',
}));
import { renderPremiumBriefingHtml, renderPremiumBriefingText } from '../render';
import { NUMERO_EXEMPLE } from '../brief/exemple';
import { minutesDeLecture, titresDeLaSuite } from '../brief/rendu';
import type { BriefContenu } from '../brief/types';
import { briefVide } from '../brief/types';

const SITE = 'https://nfireport.com';
const DESABO = `${SITE}/api/newsletter/unsubscribe?token=PREVIEW`;
const rendre = (audience: 'premium' | 'free', brief: BriefContenu = NUMERO_EXEMPLE.brief) =>
  renderPremiumBriefingHtml({ issue: { ...NUMERO_EXEMPLE, brief }, siteUrl: SITE, unsubscribeUrl: DESABO, audience });
/** Le texte visible, sans balises ni insécables, pour chercher des phrases. */
const visible = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/[\u00a0\u202f\u2011]/g, (c) => (c === '\u2011' ? '-' : ' ')).replace(/\s+/g, ' ');

describe('Le Brief NFI, version complète', () => {
  it('suit l’ordre validé le 14/12/2026', async () => {
    const v = visible(await rendre('premium'));
    const ordre = ['La citation de la semaine', 'Bonjour.', 'Au programme', 'Les marchés', 'Ce que signifient ces chiffres', 'L’info de la semaine', 'Les faits', 'Ce que ça change', 'À retenir', 'En bref les autres infos', 'Ce qui arrive cette semaine', 'Le mot de la semaine', 'Cet e-mail vous a été transféré ?'];
    let depuis = 0;
    for (const x of ordre) {
      const i = v.indexOf(x, depuis);
      expect(i, x).toBeGreaterThanOrEqual(0);
      depuis = i;
    }
  });

  it('affiche la date, le numéro et le temps de lecture calculé', async () => {
    const v = visible(await rendre('premium'));
    expect(v).toContain('Lundi 14 décembre 2026 · Numéro 1');
    expect(v).toContain('3 minutes de lecture');
  });

  it('pose les pastilles avec un triangle et un vrai signe moins', async () => {
    const html = await rendre('premium');
    expect(html).toContain('▼\u00a0−1,12\u00a0%');
    expect(html).toContain('▲\u00a0+1,82\u00a0%');
    expect(html).toContain('class="p-hausse"');
    expect(html).toContain('class="p-baisse"');
  });

  it('n’a que de vrais liens, et aucun tiret cadratin', async () => {
    const html = await rendre('premium');
    expect(html).not.toContain('href="#"');
    expect(html).toContain(`href="${SITE}/bourse"`);
    expect(html).toContain(`href="${SITE}/newsletter"`);
    expect(html).toContain(`href="${DESABO.replace(/&/g, '&amp;')}"`);
    expect(html).not.toContain('—');
  });

  it('ne lit pas les cours du jour : les chiffres sont ceux du numéro', async () => {
    await expect(rendre('premium')).resolves.toContain('483,06');
  });

  it('a son mode sombre, pastilles comprises', async () => {
    const html = await rendre('premium');
    expect(html).toContain('@media (prefers-color-scheme: dark){');
    expect(html).toContain('.f-papier{background:#161618!important}');
    expect(html).toContain('.p-baisse{background:#3a1a1c!important;color:#f87171!important}');
  });
});

describe('Le Brief NFI, version gratuite', () => {
  it('s’arrête après l’info de la semaine, sur les titres de la suite et le mur NFI+', async () => {
    const v = visible(await rendre('free'));
    expect(v).toContain('L’info de la semaine');
    expect(v).toContain('Dans la suite de ce numéro');
    for (const titre of titresDeLaSuite(NUMERO_EXEMPLE.brief)) expect(v).toContain(titre.replace(/\u00a0/g, ' '));
    expect(v).toContain('La suite de cette newsletter est réservée aux membres NFI+.');
    // Rien de ce qui est réservé : ni le programme, ni les chiffres, ni le texte des brèves.
    expect(v).not.toContain('Au programme');
    expect(v).not.toContain('483,06');
    expect(v).not.toContain('SONIDEP');
    expect(v).not.toContain('Prix de la recherche');
    expect(v).toContain('2 minutes de lecture');
  });

  it('mène au tarif de NFI+', async () => {
    expect(await rendre('free')).toContain(`href="${SITE}/plus/tarifs?ref=newsletter_paywall"`);
  });
});

describe('Le Brief NFI, contenu saisi dans l’admin', () => {
  it('échappe le HTML tapé dans un champ', async () => {
    const b = structuredClone(NUMERO_EXEMPLE.brief);
    b.info.titre = 'Un <script>alert(1)</script> titre';
    const html = await rendre('premium', b);
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('n’affiche ni une case sans chiffre, ni une pastille sans variation', async () => {
    const b = structuredClone(NUMERO_EXEMPLE.brief);
    b.marches.tuiles[1]!.valeur = '';
    b.marches.tuiles[3]!.variation = null;
    expect(await rendre('premium')).toContain('>BOA Niger</p>');
    const html = await rendre('premium', b);
    expect(html).not.toContain('>BOA Niger</p>');
    expect(html).toContain('606,24');
    expect(html).not.toContain('−0,18');
  });

  it('rend un numéro vide sans planter, et sans rubrique vide', async () => {
    const v = visible(await rendre('premium', briefVide()));
    expect(v).toContain('Bonjour.');
    // Sans citation, la une se referme sous la date : pas de guillemets vides.
    expect(v).not.toContain('“”');
    expect(v).not.toContain('La citation de la semaine');
    for (const x of ['Au programme', 'Les marchés', 'L’info de la semaine', 'En bref', 'Ce qui arrive', 'Le mot de la semaine']) expect(v).not.toContain(x);
  });

  it('compte au moins une minute de lecture', () => {
    expect(minutesDeLecture('<p>Bonjour.</p>')).toBe(1);
  });
});

describe('Le Brief NFI, version texte', () => {
  it('donne tout le numéro aux membres NFI+', () => {
    const txt = renderPremiumBriefingText(NUMERO_EXEMPLE, SITE, 'premium');
    for (const x of ['LE BRIEF NFI', 'AU PROGRAMME', 'LES MARCHÉS', 'L’INFO DE LA SEMAINE', 'EN BREF', 'CE QUI ARRIVE CETTE SEMAINE', 'LE MOT DE LA SEMAINE : Taux directeur', `${SITE}/bourse`]) expect(txt).toContain(x);
    expect(txt).not.toContain('\u00a0');
  });

  it('coupe la version gratuite au même endroit que le HTML', () => {
    const txt = renderPremiumBriefingText(NUMERO_EXEMPLE, SITE, 'free');
    expect(txt).toContain('DANS LA SUITE DE CE NUMÉRO');
    expect(txt).toContain(`${SITE}/plus/tarifs?ref=newsletter_paywall`);
    expect(txt).not.toContain('SONIDEP');
    expect(txt).not.toContain('AU PROGRAMME');
  });
});
