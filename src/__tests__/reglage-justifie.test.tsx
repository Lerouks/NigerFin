import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { defautsDeLigne, empreinte, FIN_INTERDITE, titre, type FinDeParagraphe } from '@/lib/justifie/regles';

const mots = (texte: string) => texte.split(' ').map((t) => ({ texte: t, coupe: false }));
const milieu: FinDeParagraphe = { derniere: false, aFinitParagraphe: false, motsDuParagraphe: 40, partA: 1, partB: 1, suite: true };
const types = (A: string, B: string, fin: FinDeParagraphe = milieu) => defautsDeLigne(mots(A), mots(B), fin).map((d) => d.type);

describe('fins de ligne d’un texte justifié', () => {
  it('signale un mot-outil en bout de ligne, sauf un mot coupé par la césure', () => {
    expect(types('le site est protégé par les', 'lois nigériennes et internationales')).toEqual(['outil']);
    expect(types('les conditions de vente et', 'les tarifs du service')).toEqual(['outil']);
    const coupe = [...mots('le site est protégé par'), { texte: 'les', coupe: true }];
    expect(defautsDeLigne(coupe, mots('lois nigériennes'), milieu)).toEqual([]);
    expect(types('le site est protégé par la loi.', 'Les contenus publiés')).toEqual([]);
  });

  it('signale un début de phrase de un à trois mots en bout de ligne, pas de quatre', () => {
    expect(types('par les autorités ouest-africaines. Les contenus', 'publiés sont fournis')).toEqual(['debut']);
    expect(types('fin de la phrase. Toute', 'reproduction est interdite')).toEqual(['debut']);
    expect(types('fin de la phrase. Toute reproduction non autorisée', 'est interdite')).toEqual([]);
    // « M. » n'est pas une fin de phrase, ni le numéro d'un intertitre.
    expect(types('le directeur est M. Diallo', 'depuis 2026')).toEqual([]);
    const numerote = [{ texte: '5.', coupe: false, numero: true }, ...mots('Données de marché')];
    expect(defautsDeLigne(numerote, mots('et indicateurs financiers'), milieu).map((d) => d.type)).toEqual([]);
  });

  it('signale une ponctuation en tête de ligne', () => {
    expect(types('le site nfireport.com', ': une adresse')).toEqual(['ponct']);
    expect(types('les mots « cookie', '» et « traceur »')).toEqual(['ponct']);
  });

  it('veut au moins quatre mots sur la dernière ligne d’un paragraphe de huit mots ou plus', () => {
    const derniere: FinDeParagraphe = { ...milieu, derniere: true, suite: false, partB: 0.2 };
    expect(types('Les tarifs sont indiqués en francs', 'CFA (XOF).', derniere)).toEqual(['fin']);
    expect(types('Les tarifs sont indiqués', 'en francs CFA (XOF).', derniere)).toEqual([]);
    // Moins de huit mots : la règle des titres courts (dernière ligne d’au moins la moitié de la précédente).
    expect(types('Tarifs en', 'francs CFA.', { ...derniere, motsDuParagraphe: 5, partA: 0.5, partB: 0.4 })).toEqual(['outil']);
    expect(types('Tarifs en', 'francs CFA.', { ...derniere, motsDuParagraphe: 5, partA: 0.9, partB: 0.4 })).toEqual(['outil', 'fin']);
    // A finit un paragraphe : B en ouvre un autre, rien à juger entre les deux.
    expect(types('fin du paragraphe.', 'Suite.', { ...derniere, aFinitParagraphe: true })).toEqual([]);
  });

  it('ne laisse pas une fin de paragraphe à moitié vide quand un autre paragraphe suit', () => {
    const fin: FinDeParagraphe = { ...milieu, derniere: true, suite: true, partB: 0.3 };
    expect(types('ces données sont conservées pendant la durée', 'de votre compte, puis effacées.', fin)).toEqual(['fin']);
    expect(types('ces données sont conservées pendant la durée', 'de votre compte, puis effacées.', { ...fin, partB: 0.6 })).toEqual([]);
  });

  it('ne laisse jamais un mot seul sous un titre court', () => {
    const titreCourt: FinDeParagraphe = { ...milieu, derniere: true, suite: false, motsDuParagraphe: 3, partA: 0.9, partB: 0.5 };
    expect(types('Conditions générales', 'd’utilisation', titreCourt)).toEqual(['fin']);
    expect(types('Conditions', 'générales d’utilisation', { ...titreCourt, partA: 0.4, partB: 0.9 })).toEqual([]);
    expect(types('Politique de', 'confidentialité', titreCourt)).toEqual(['outil', 'fin']);
  });

  it('suit la liste de l’outil de contrôle des fins de ligne', () => {
    for (const mot of ['de', 'les', 'pour', 'avec', 'dans', 'entre', 'aussi', 'donc', 'comme', 'plus', 'jusqu’à', 'l’', 'vous', 'chaque']) {
      expect(FIN_INTERDITE.has(mot)).toBe(true);
    }
    expect(FIN_INTERDITE.has('conformément')).toBe(false);
  });
});

describe('titres soudés dès le serveur', () => {
  it('garde le numéro avec son mot et chaque mot-outil avec le suivant', () => {
    expect(titre('4. Responsabilité éditoriale et absence de conseil en investissement')).toBe(
      '4.\u00a0Responsabilité éditoriale et\u00a0absence de\u00a0conseil en\u00a0investissement',
    );
    expect(titre('10. Droit applicable et juridiction compétente')).toBe('10.\u00a0Droit applicable et\u00a0juridiction compétente');
  });

  it('soude les deux derniers mots d’un titre de page, jamais ceux d’un titre de deux mots', () => {
    expect(titre('Conditions générales d’utilisation', { derniers: true })).toBe('Conditions générales\u00a0d’utilisation');
    expect(titre('Politique de confidentialité', { derniers: true })).toBe('Politique de\u00a0confidentialité');
    expect(titre('Mentions légales', { derniers: true })).toBe('Mentions légales');
  });

  it('change d’empreinte dès que le texte change', () => {
    expect(empreinte('Conditions générales')).toBe(empreinte('Conditions générales'));
    expect(empreinte('Conditions générales')).not.toBe(empreinte('Conditions générales.'));
  });
});

describe('pages légales : texte justifié et régleur', () => {
  const lire = (chemin: string) => readFileSync(join(process.cwd(), chemin), 'utf8');

  it('justifie partout, césure posée par le régleur sur téléphone, sans césure dès 640 px ni text-wrap: pretty', () => {
    const css = lire('src/components/TexteJustifie.module.css').replace(/\/\*[\s\S]*?\*\//g, '');
    // Téléphone (27/12/2026) : justifié, le navigateur ne coupe qu'aux traits d'union conditionnels du régleur.
    expect(css).toMatch(/\.justifie\s*\{[^}]*text-align:\s*justify/);
    expect(css).toMatch(/\.justifie\s*\{[^}]*(^|[^-])hyphens:\s*manual/m);
    expect(css).toMatch(/\.justifie\s*\{[^}]*--cesure:\s*1/);
    // Tablette et ordinateur : sans césure, la largeur d'une ligne se prévoit, le régleur recoupe chaque paragraphe d'un coup.
    expect(css).toMatch(/@media \(min-width:\s*640px\)\s*\{\s*\.justifie\s*\{[^}]*-webkit-hyphens:\s*none[^}]*--cesure:\s*0/);
    expect(css).not.toMatch(/hyphens:\s*auto/);
    expect(css).not.toMatch(/text-wrap:\s*pretty/);
  });

  it('pose la classe sur chaque paragraphe réglé, jamais sur leur parent (règle de base « p { text-wrap: pretty } »)', () => {
    expect(lire('src/components/LegalIntroBlock.tsx')).toMatch(/<p key=\{[^}]+\} className=\{classeJustifie\} data-justifie="">/);
    expect(lire('src/app/confidentialite/page.tsx')).toMatch(/<p className=\{`\$\{classeJustifie\}[^`]*`\} data-justifie="">/);
  });

  it('chaque bloc justifié est marqué pour le régleur, qui entoure tout le contenu', () => {
    const page = lire('src/components/DynamicLegalPage.tsx');
    expect(page).toContain('<ReglageJustifie key={cleTexte}');
    expect(page.match(/data-justifie=""/g)).toHaveLength(2);
    expect(page.match(/data-titre=""/g)).toHaveLength(2);
    expect(lire('src/components/LegalIntroBlock.tsx')).toContain('data-justifie=""');
    expect(lire('src/app/confidentialite/page.tsx')).toContain('data-justifie=""');
    for (const fichier of ['src/components/DynamicLegalPage.tsx', 'src/components/LegalIntroBlock.tsx', 'src/app/confidentialite/page.tsx']) {
      expect(lire(fichier)).not.toContain('texte-justifie');
    }
  });
});

describe('texte justifié : adresses', () => {
  it('ne coupe un courriel qu’après « @ », jamais par la césure', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { texteJustifie } = await import('@/components/TexteJustifie');
    const html = renderToStaticMarkup(<>{texteJustifie('Pour l’exercer, écrivez à contact@nfireport.com.')}</>);
    expect(html).toContain(
      '<span class="[hyphens:none]"><span class="whitespace-nowrap">contact@</span><wbr/><span class="whitespace-nowrap">nfireport.com</span></span>.',
    );
    expect(renderToStaticMarkup(<>{texteJustifie('Le site nfireport.com publie.')}</>)).toContain(
      '<span class="whitespace-nowrap [hyphens:none]">nfireport.com</span>',
    );
  });

  it('fait du numéro de téléphone un lien d’appel', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { texteJustifie } = await import('@/components/TexteJustifie');
    const html = renderToStaticMarkup(<>{texteJustifie('Siège à Niamey. Tél. +227 91 70 71 94. Le Site publie.')}</>);
    // Le numéro garde ses espaces : d'un seul tenant, il creusait la ligne justifiée d'avant.
    expect(html).toMatch(
      /<a href="tel:\+22791707194" class="py-\[13px\] font-medium text-\[#111\] underline-offset-2 hover:underline">\+227[ \u00a0]91[ \u00a0]70[ \u00a0]71[ \u00a0]94<\/a>/,
    );
  });

  it('ne laisse jamais « e- » seul en bout de ligne', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { texteJustifie } = await import('@/components/TexteJustifie');
    expect(renderToStaticMarkup(<>{texteJustifie('Votre adresse e-mail.')}</>)).toBe('Votre adresse e\u2011mail.');
  });

  it('garde le libellé et la valeur d’une liste chacun d’un seul tenant', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { texteJustifie } = await import('@/components/TexteJustifie');
    const html = renderToStaticMarkup(
      <>{texteJustifie('Le site est édité par NFI Group SARL.\n\nCapital social : 1 000 FCFA\nRCCM : NE-NIM-01-2026-B12-00204\n\nLe Site informe.')}</>,
    );
    // Le numéro garde ses vrais traits d'union (copié, il se retrouve dans le registre) et ne se coupe pas.
    expect(html).toContain(
      '<span class="inline-block [hyphens:none]">RCCM :</span> <span class="inline-block [hyphens:none]"><span class="whitespace-nowrap">NE-NIM-01-2026-B12-00204</span></span>',
    );
    expect(html).not.toContain('\u2011');
    expect(html).toContain('<span class="inline-block [hyphens:none]">Capital social :</span>');
    // Le retour à la ligne reste collé au mot qui le précède : le régleur y lit la fin du paragraphe.
    // La raison sociale ne se coupe pas : « NFI Group / SARL » vu sur téléphone (23/12/2026).
    expect(html.startsWith('Le site est édité par NFI\u00a0Group\u00a0SARL.\n\n<span')).toBe(true);
    expect(html.endsWith('</span>\n\nLe Site informe.')).toBe(true);
  });

  it('laisse une ligne « Libellé : valeur » isolée dans le texte courant', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { texteJustifie } = await import('@/components/TexteJustifie');
    const html = renderToStaticMarkup(<>{texteJustifie('Siège social : Quartier Plateau, Niamey.\n\nLe Site informe.')}</>);
    expect(html).not.toContain('inline-block');
    expect(html).toBe('Siège social : Quartier Plateau, Niamey.\n\nLe Site informe.');
  });

  it('ne coupe ni « cookies » ni la marque, qui reste d’un seul tenant', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { texteJustifie } = await import('@/components/TexteJustifie');
    expect(renderToStaticMarkup(<>{texteJustifie('Les cookies du site.')}</>)).toBe('Les cookies du site.');
    expect(renderToStaticMarkup(<>{texteJustifie('NFI Report publie à Niamey, au Niger.')}</>)).toBe(
      'NFI\u00a0<span class="[hyphens:none]">Report</span> publie à Niamey, au Niger.',
    );
    expect(renderToStaticMarkup(<>{texteJustifie('(Wikimedia Commons). NFI\u00a0REPORT l’a passée.')}</>)).toContain(
      '<span class="[hyphens:none]">REPORT</span>',
    );
  });
});
