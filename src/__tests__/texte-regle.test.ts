import { describe, expect, it } from 'vitest';
import { phrasesCentrees, regleCentre, regleTexte } from '@/components/page/texte-regle';

describe('regleTexte', () => {
  it('garde un numéro de téléphone d’un seul tenant, même écrit avec des espaces ordinaires', () => {
    const { __html } = regleTexte('Appelez le +227 91 70 71 94.');
    expect(__html).toContain('<span class="whitespace-nowrap">+227\u00a091\u00a070\u00a071\u00a094</span>');
    expect(__html).not.toMatch(/\+227 /);
  });

  it('garde un courriel d’un seul tenant', () => {
    expect(regleTexte('Écrivez à contact@nfireport.com.').__html).toContain('<span class="whitespace-nowrap">contact@nfireport.com</span>');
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

  it('garde la fin du paragraphe d’un seul tenant, trente signes au plus', () => {
    const { __html } = regleCentre('La newsletter rassemble l’essentiel pour comprendre l’économie du pays et de la sous-région.');
    const fin = __html.split(' ').at(-1)!;
    expect(fin).toContain('pays');
    expect(fin.length).toBeLessThanOrEqual(30);
  });
});

describe('phrasesCentrees', () => {
  it('fait partir chaque phrase d’une nouvelle ligne', () => {
    const { __html } = phrasesCentrees(['Une première phrase assez longue.', 'Puis une seconde.']);
    expect(__html.match(/<span class="phrase block">/g)).toHaveLength(2);
  });
});
