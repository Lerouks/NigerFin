import { describe, it, expect, beforeAll, vi } from 'vitest';

// Le numéro de démonstration garde ses propres lignes de marché : le tableau
// tiré des cours du jour du site (et de leurs sources en ligne) est testé dans
// sources-officielles.test.ts, sans réseau.
vi.mock('@/lib/newsletter/market-sync', () => ({
  getLiveMarketRows: async () => [],
  getMarketSourceLine: async () => '',
}));
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { renderPremiumBriefingHtml, renderPremiumBriefingText } from '../render';
import { issue001Demo } from '@/data/newsletter-issues/001-fictif';

const SITE_URL = 'https://nfireport.com';
const OUTPUT_DIR = path.resolve(process.cwd(), 'test-results/newsletter');

let html = '';
let plainText = '';

describe('PremiumBriefing render', () => {
  beforeAll(async () => {
    html = await renderPremiumBriefingHtml({
      issue: issue001Demo,
      siteUrl: SITE_URL,
      managePreferencesUrl: `${SITE_URL}/compte`,
      unsubscribeUrl: `${SITE_URL}/compte`,
      socials: {
        instagram: 'https://www.instagram.com/nfireport',
        facebook: 'https://www.facebook.com/nfireport',
      },
    });
    plainText = renderPremiumBriefingText(issue001Demo, SITE_URL);

    await mkdir(OUTPUT_DIR, { recursive: true });
    await writeFile(path.join(OUTPUT_DIR, '001-demo.html'), html, 'utf8');
    await writeFile(path.join(OUTPUT_DIR, '001-demo.txt'), plainText, 'utf8');
  });

  it('produces a non-empty HTML document', () => {
    expect(html.length).toBeGreaterThan(2000);
    expect(html).toMatch(/<!DOCTYPE html/i);
    expect(html).toContain('lang="fr"');
  });

  it('contains the issue subject and preheader', () => {
    expect(html).toContain('Édition n°01');
    expect(html).toMatch(/<title>L’or du Niger sous tension/i);
  });

  it('ne nomme pas la newsletter : son nom n’est pas encore choisi', () => {
    expect(html).not.toContain('Premium Briefing');
    expect(html).not.toContain('PREMIUM BRIEFING');
    expect(plainText).not.toMatch(/premium briefing/i);
  });

  it('la version texte d’un abonné gratuit s’arrête comme le HTML, après la première analyse', () => {
    const gratuit = renderPremiumBriefingText(issue001Demo, SITE_URL, 'free');
    const [premiere, seconde] = issue001Demo.headlines;
    expect(premiere).toBeDefined();
    expect(gratuit).toContain(premiere!.title.replace(/<[^>]+>/g, '').trim().slice(0, 20));
    expect(gratuit).toContain(`${SITE_URL}/plus/tarifs?ref=newsletter_paywall`);
    expect(gratuit).toContain('La suite de cette newsletter est réservée aux membres NFI+.');
    expect(gratuit).not.toMatch(/premium/i);
    expect(gratuit).not.toContain('TABLEAU DE BORD');
    expect(gratuit).not.toContain('BRVM Composite');
    if (seconde) expect(gratuit).not.toContain('ANALYSE 2');
    expect(gratuit.length).toBeLessThan(plainText.length);
  });

  it('renders the Niger SVG accent', () => {
    expect(html).toContain('viewBox="0 0 1000 748"');
  });

  it('renders all market rows', () => {
    expect(html).toContain('BRVM Composite');
    expect(html).toContain('EUR / XOF');
    expect(html).toContain('655,957');
  });

  it('renders both headlines and the digest items', () => {
    // Les fins de ligne sont réglées par des espaces insécables : on lit le texte sans elles.
    const texte = html.replace(/\u00a0/g, ' ');
    expect(texte).toContain('Pourquoi ça compte');
    expect(texte).toContain('Ce que ça veut dire');
    expect(texte).toContain('Mobile money');
  });

  it('règle les fins de ligne sans laisser de trace dans le mail envoyé', () => {
    expect(html).toContain('\u00a0');
    expect(html).not.toContain('data-colonne');
    expect(html).not.toContain('data-regleur');
  });

  it('produces a plain-text fallback', () => {
    expect(plainText.length).toBeGreaterThan(500);
    expect(plainText).toContain('NFI REPORT');
    expect(plainText).toContain('TABLEAU DE BORD');
    expect(plainText).toContain('BRVM Composite');
  });

  it('écrit les variations à la française dans la version texte', () => {
    expect(plainText).not.toMatch(/[+-]\d+\.\d{2}%/);
    expect(plainText).toMatch(/[+\u2212]\d+,\d{2}\u00a0%|fixe/);
  });

  it('escapes raw HTML in plain text fallback', () => {
    expect(plainText).not.toContain('<strong>');
    expect(plainText).not.toContain('<br>');
  });
});

// Le 12/12/2026, le premier envoi d'essai d'un vrai numéro débordait de l'écran de tous les
// téléphones (458 px, puis 504 px une fois « BRVM Composite » soudé). Les lignes ci-dessous
// reprennent les libellés et les unités des cours du site ; sans chiffres clés du Niger, un
// filet les remplace.
describe('PremiumBriefing, tableau des marchés avec les libellés de la production', () => {
  let mail = '';
  beforeAll(async () => {
    const { nigerKpi: _sansChiffresCles, ...numero } = issue001Demo;
    const lignes = [
      { label: 'Dollar', value: '606', unit: 'FCFA', changePercent: 0.32 },
      { label: '100 nairas', value: '43,51', unit: 'FCFA', changePercent: 0.12 },
      { label: 'BRVM Composite', value: '483,06', unit: 'points', changePercent: -0.14 },
      { label: 'BOA Niger, l’action', value: '4 480', unit: 'FCFA', changePercent: 0 },
      { label: 'Pétrole, le baril', value: '84,77', unit: 'dollars', changePercent: -6 },
    ];
    mail = await renderPremiumBriefingHtml({
      issue: { ...numero, market: { ...numero.market, autoSync: false, rows: lignes } },
      siteUrl: SITE_URL,
      managePreferencesUrl: `${SITE_URL}/compte`,
      unsubscribeUrl: `${SITE_URL}/compte`,
      socials: {},
    });
  });

  it('ne soude jamais un nom de marché : il doit pouvoir passer à la ligne', () => {
    expect(mail).toMatch(/>BRVM Composite<\/p>/);
    // Seul le mot-outil reste soudé au mot suivant.
    expect(mail).toMatch(/>Pétrole, le\u00a0baril<\/p>/);
  });

  it('sur téléphone, masque la petite courbe et passe la variation sous le chiffre', () => {
    expect(mail).toContain('td.nfi-marche-courbe{display:none!important}');
    expect(mail).toContain('td.nfi-marche-valeur,td.nfi-marche-variation{display:block!important;width:auto!important;text-align:right!important}');
    expect(mail).toContain('tr.nfi-marche-ligne{border-bottom:1px solid');
  });

  it('pose le filet sur la largeur restante, sans déborder de sa marge', () => {
    expect(mail).toMatch(/<hr[^>]*class="nfi-filet"[^>]*style="width:auto;/);
  });
});
