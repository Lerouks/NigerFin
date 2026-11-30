import { describe, expect, it } from 'vitest';
import { accountDeletedEmail } from '@/lib/email-templates';
import { TRANSACTIONAL_REGISTRY } from '@/lib/emails/registry';

/** Le HTML avec des espaces ordinaires à la place des insécables de la typographie. */
const lisible = (html: string) => html.replace(/&nbsp;|\u00a0|\u202f/g, ' ');

/**
 * Mail de confirmation de suppression du compte : même design que les autres
 * mails (Cadre), valeurs échappées, une variante quand des factures restent.
 */
describe('accountDeletedEmail', () => {
  it('pose le nom et l’adresse échappés, avec l’objet au nom de NFI REPORT', () => {
    const { subject, html: brut } = accountDeletedEmail('Amadou <b>Diallo</b>', 'a&b@exemple.test');
    const html = lisible(brut);
    expect(subject).toBe('Votre compte NFI REPORT a été supprimé');
    expect(html).toContain('Bonjour Amadou &lt;b&gt;Diallo&lt;/b&gt;,');
    expect(html).toContain('a&amp;b@exemple.test');
    expect(html).not.toContain('<b>Diallo');
    expect(html).toContain('et toutes vos données personnelles ont été supprimés définitivement.');
    expect(html).not.toMatch(/factures/);
  });

  it('dit simplement « Bonjour, » quand le compte n’avait pas de nom', () => {
    const html = lisible(accountDeletedEmail('   ', 'lectrice@exemple.test').html);
    expect(html).toContain('>Bonjour,</p>');
    expect(html).not.toMatch(/cher utilisateur|Bonjour Client/);
  });

  it('annonce les factures conservées quand il y en avait', () => {
    const html = lisible(accountDeletedEmail('Amadou', 'lectrice@exemple.test', true).html);
    expect(html).toMatch(/sauf vos factures/);
    expect(html).not.toContain('toutes vos données personnelles');
  });

  it('ne porte aucun lien de désabonnement : c’est un mail de compte', () => {
    const { html } = accountDeletedEmail('Amadou', 'lectrice@exemple.test');
    expect(html).not.toMatch(/désabonner|desabonnement|unsubscribe/i);
  });

  it('figure au registre du Cockpit', () => {
    expect(TRANSACTIONAL_REGISTRY.account_deleted.render({}).subject).toBe('Votre compte NFI REPORT a été supprimé');
  });
});
