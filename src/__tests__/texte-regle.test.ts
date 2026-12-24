import { describe, expect, it } from 'vitest';
import {
  decouperPhrases,
  decouperPhrasesHtml,
  phrasesCentrees,
  regleCentre,
  regleHtmlCentre,
  regleTexte,
  regleTexteCentre,
  texteCentre,
} from '@/components/page/texte-regle';

describe('regleTexte', () => {
  it('fait du numéro un lien d’appel d’un seul tenant, même écrit avec des espaces ordinaires', () => {
    const { __html } = regleTexte('Appelez le +227 91 70 71 94.');
    expect(__html).toContain(
      '<a href="tel:+22791707194" class="whitespace-nowrap underline underline-offset-2 hover:text-[#111]">+227\u00a091\u00a070\u00a071\u00a094</a>',
    );
    expect(__html).not.toMatch(/\+227 /);
  });

  it('fait du courriel un lien mailto: d’un seul tenant', () => {
    expect(regleTexte('Écrivez à contact@nfireport.com.').__html).toContain(
      '<a href="mailto:contact@nfireport.com" class="whitespace-nowrap underline underline-offset-2 hover:text-[#111]">contact@nfireport.com</a>',
    );
  });

  it('garde une adresse web d’un seul tenant, sans en faire un lien', () => {
    const { __html } = regleTexte('Le site www.nfireport.com est en français.');
    expect(__html).toContain('<span class="whitespace-nowrap">www.nfireport.com</span>');
    expect(__html).not.toContain('mailto:');
  });

  it('ne coupe pas le nom du média', () => {
    expect(regleTexte('NFI Report couvre le Niger.').__html).toContain('NFI\u00a0Report');
  });
});

describe('regleCentre', () => {
  it('ne laisse jamais « vous » en bout de ligne', () => {
    const { __html } = regleCentre('L’inscription est gratuite, et vous pouvez vous désinscrire à tout moment.');
    expect(__html).not.toMatch(/vous /);
  });

  it('garde les quatre derniers mots du paragraphe d’un seul tenant, trente signes au plus', () => {
    const { __html } = regleCentre('La newsletter rassemble l’essentiel pour comprendre l’économie du pays et de la sous-région.');
    const fin = __html.split(' ').at(-1)!;
    expect(fin.split('\u00a0')).toHaveLength(4);
    expect(fin.length).toBeLessThanOrEqual(30);
  });

  it('ne soude pas plus loin : le régleur garde le choix de la coupure', () => {
    // « NFI Report a été / lancé pour combler ce manque. » : la fin soudée sur trente signes imposait cette coupure.
    const fin = regleCentre('NFI Report a été lancé pour combler ce manque.').__html.split(' ').at(-1)!;
    expect(fin).toBe('pour\u00a0combler\u00a0ce\u00a0manque.');
  });

  it('garde « toutes » et « nouvel » avec le mot qui suit', () => {
    expect(regleCentre('Il regroupe nos rubriques, nos cours, nos simulateurs et toutes les pages pratiques du site.').__html).toContain(
      'toutes\u00a0les',
    );
    expect(regleCentre('Le sitemap est mis à jour à chaque publication d’un nouvel article ou d’une nouvelle catégorie.').__html).toContain(
      'nouvel\u00a0article',
    );
  });

  it('ne coupe jamais un nom : « l’Afrique de l’Ouest », « Niger Telecoms »', () => {
    expect(regleCentre('La finance de l’Afrique de l’Ouest, à commencer par le Niger.').__html).toContain('Afrique\u00a0de\u00a0l’Ouest');
    expect(regleHtmlCentre('<strong>Entreprises</strong> : SONIBANK, Niger Telecoms et les PME.').__html).toContain('Niger\u00a0Telecoms');
  });
});

describe('soudures du texte centré', () => {
  it('soude aussi deux mots-outils qui se suivent', () => {
    expect(regleCentre('Remplissez le formulaire ci-dessous, nous vous répondrons rapidement.').__html).toContain(
      'nous\u00a0vous\u00a0répondrons',
    );
  });

  it('garde les balises du HTML court et soude le texte seul', () => {
    const { __html } = regleHtmlCentre(
      'Nous publions un sitemap à l’adresse <a href="/sitemap.xml" class="underline">/sitemap.xml</a> qui contient l’ensemble des articles et des pages.',
    );
    expect(__html).toContain('<a href="/sitemap.xml" class="underline">/sitemap.xml</a>');
    expect(__html).toContain('Nous\u00a0publions');
    expect(__html.replace(/<\/span>$/, '').split(' ').at(-1)!.length).toBeLessThanOrEqual(30);
  });

  it('au centre aussi, le numéro est un lien d’appel', () => {
    const { __html } = regleTexteCentre('Pour un partenariat ou une publicité, écrivez à contact@nfireport.com ou appelez le +227 91 70 71 94.');
    expect(__html).toContain('href="tel:+22791707194"');
    expect(__html).toContain('<a href="mailto:contact@nfireport.com" class="whitespace-nowrap underline underline-offset-2 hover:text-[#111]">contact@nfireport.com</a>');
  });
});

describe('au centre, une phrase par ligne', () => {
  it('coupe un texte en phrases, jamais après « M. »', () => {
    expect(decouperPhrases('Une question ? Notre équipe répond. M. Diallo signe. Merci !')).toEqual([
      'Une question ?',
      'Notre équipe répond.',
      'M. Diallo signe.',
      'Merci !',
    ]);
    expect(decouperPhrases('Le taux est de 3.5 % cette année.')).toEqual(['Le taux est de 3.5 % cette année.']);
  });

  it('ne coupe jamais dans une balise du HTML court', () => {
    expect(
      decouperPhrasesHtml('Voir <a href="/plan">le plan. Ici</a> pour tout. Puis le reste.'),
    ).toEqual(['Voir <a href="/plan">le plan. Ici</a> pour tout.', 'Puis le reste.']);
  });

  it('fait de chaque phrase un bloc réglé au centre', () => {
    expect(texteCentre('Une question, une suggestion ? Notre équipe est à votre écoute.').__html.match(/<span class="phrase block">/g)).toHaveLength(2);
    expect(regleTexteCentre('Écrivez-nous. Ou appelez le +227 91 70 71 94.').__html.match(/<span class="phrase block">/g)).toHaveLength(2);
    expect(regleHtmlCentre('Une <strong>première</strong> phrase. Une seconde.').__html.match(/<span class="phrase block">/g)).toHaveLength(2);
  });
});

describe('références entières', () => {
  it('« n° 2017-28 » ne se coupe ni au trait d’union ni après « n° »', () => {
    const attendu = '<span class="whitespace-nowrap">n°\u00a02017-28</span>';
    expect(regleHtmlCentre('Comme le prévoit la loi nigérienne n° 2017-28 relative aux données.').__html).toContain(attendu);
    expect(regleCentre('La loi n° 2017-28 protège vos données personnelles.').__html).toContain(attendu);
    expect(regleTexte('La loi n° 2017-28 protège vos données.').__html).toContain(attendu);
  });

  it('ni une période, ni dans une balise', () => {
    expect(regleCentre('Les comptes de 2025-2026 sont publiés.').__html).toContain('<span class="whitespace-nowrap">2025-2026</span>');
    expect(regleHtmlCentre('Voir <a href="/loi-2017-28">le texte</a> en entier.').__html).toContain('<a href="/loi-2017-28">');
  });
});

describe('phrasesCentrees', () => {
  it('fait partir chaque phrase d’une nouvelle ligne', () => {
    const { __html } = phrasesCentrees(['Une première phrase assez longue.', 'Puis une seconde.']);
    expect(__html.match(/<span class="phrase block">/g)).toHaveLength(2);
  });
});
