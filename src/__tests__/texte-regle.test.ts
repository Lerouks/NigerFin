import { describe, expect, it } from 'vitest';
import { regleTexte } from '@/components/page/texte-regle';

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
