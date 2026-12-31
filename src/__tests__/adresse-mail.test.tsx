import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AdresseMail } from '@/components/AdresseMail';

describe('une adresse mail affichée', () => {
  it('peut passer à la ligne avant « @ », sans changer un caractère', () => {
    const html = renderToStaticMarkup(<AdresseMail adresse="lecteur.niamey@exemple.invalid" />);
    expect(html).toContain('lecteur.niamey<wbr/>@exemple.invalid');
    expect(html.replace(/<[^>]+>/g, '')).toBe('lecteur.niamey@exemple.invalid');
    expect(html).not.toContain('break-all');
  });

  it('laisse tel quel un texte sans « @ »', () => {
    expect(renderToStaticMarkup(<AdresseMail adresse="adresse masquée" />)).not.toContain('<wbr');
  });
});
