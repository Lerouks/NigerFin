import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { FicheUtilisateur, type UserEntry } from '@/app/admin/UsersTab';
import { GraphiqueVues, jourCourt, jourLong, vues } from '@/app/admin/StatsManager';
import { pourcentageSigne } from '@/app/admin/CockpitView';

/**
 * Ce que les écrans de gestion de l'admin affirment (constats A2, A21, A22,
 * A45, A46 et A49 du 23/12/2026). L'admin sert au propriétaire, souvent sur
 * iPhone : chaque action dit ce qu'elle fait avant le clic.
 */

/** Le texte lu, balises retirées, insécables ramenées à des espaces. */
function texte(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, '’')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/\u2011/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

const MAINTENANT = new Date('2026-12-23T10:00:00.000Z');

const MEMBRE: UserEntry = {
  id: '00000000-0000-4000-8000-000000000042',
  email: 'lecteur@exemple.test',
  full_name: 'Compte essai',
  role: 'premium',
  subscription_status: 'active',
  blocked: false,
  created_at: '2026-12-01T10:00:00.000Z',
  subscription_start: '2026-12-12T10:00:00.000Z',
  subscription_end: '2027-01-12T10:00:00.000Z',
};

const rendre = (user: UserEntry) =>
  renderToStaticMarkup(
    <FicheUtilisateur
      user={user}
      processing={false}
      onAction={async () => ({ ok: true, donnees: {} })}
      confirmerSuppression={false}
      setDeleteConfirmUser={() => undefined}
      handleDeleteUser={async () => null}
      maintenant={MAINTENANT}
    />,
  );

describe('la fiche d’un compte', () => {
  it('annonce la date que le serveur enregistrera : un mois après la fin en cours', () => {
    const lu = texte(rendre(MEMBRE));
    expect(lu).toContain('Nouvelle fin de l’accès 12 février 2027');
    expect(lu).toContain('Comptée depuis la fin en cours, le 12 janvier 2027.');
    expect(lu).toContain('Prolonger l’accès NFI+');
  });

  it('un accès expiré repart d’aujourd’hui ; rien à retirer ni à couper', () => {
    const lu = texte(rendre({ ...MEMBRE, subscription_status: 'expired' }));
    expect(lu).toContain('Nouvelle fin de l’accès 23 janvier 2027');
    expect(lu).not.toContain('Comptée depuis la fin en cours');
    expect(lu).not.toContain('Retirer des jours');
    expect(lu).not.toContain('Rétrograder en Lecteur gratuit');
    expect(lu).toContain('Ouvrir l’accès NFI+');
  });

  it('plus de menu Rôle : le rôle admin se donne ou se retire par un bouton, après confirmation', () => {
    const html = rendre(MEMBRE);
    expect(html).not.toContain('<select');
    expect(texte(html)).toContain('Ce compte n’est pas admin. Nommer admin');
    expect(texte(rendre({ ...MEMBRE, role: 'admin' }))).toContain('Ce compte est admin. Retirer le rôle admin');
  });

  it('« Interdire de commenter » dit ce qu’il fait, et ce qu’il ne touche pas', () => {
    expect(texte(rendre(MEMBRE))).toContain(
      'Interdire de commenter : il ne pourra plus commenter ni réagir aux articles. Il garde son compte, sa lecture et son accès NFI+.',
    );
    const bloque = texte(rendre({ ...MEMBRE, blocked: true }));
    expect(bloque).toContain('Commentaires interdits');
    expect(bloque).toContain('Autoriser à commenter');
  });

  it('retirer des jours : au plus les jours restants moins un, sans mail', () => {
    // Du 23 décembre au 12 janvier : 20 jours restent, 19 peuvent partir.
    expect(texte(rendre(MEMBRE))).toContain('Retirer des jours Remboursez des jours offerts en les retirant de cet accès. Vous pouvez en retirer au plus 19. Aucun mail ne part.');
  });

  it('aucun mot interdit à l’écran : ni « premium », ni TVA, ni tiret long', () => {
    for (const user of [MEMBRE, { ...MEMBRE, subscription_status: 'expired' }, { ...MEMBRE, blocked: true, role: 'admin' }]) {
      const lu = texte(rendre(user));
      expect(lu).not.toMatch(/premium/i);
      expect(lu).not.toMatch(/\b(TVA|TTC|HT)\b/);
      expect(lu).not.toMatch(/[\u2013\u2014]/);
    }
  });
});

describe('le graphique des vues par jour (Statistiques)', () => {
  const jours = Array.from({ length: 30 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 10, 24 + i)).toISOString().slice(0, 10),
    views: i === 29 ? 42 : i,
  }));
  const html = renderToStaticMarkup(<GraphiqueVues jours={jours} />);

  it('chaque barre est un bouton qui dit son jour et ses vues : un iPhone n’a pas de survol', () => {
    expect(html.match(/<button/g)).toHaveLength(30);
    expect(html).toContain(`aria-label="${jourLong('2026-12-23')}\u00a0: ${vues(42)}"`);
    expect(html).toContain(`aria-label="${jourLong('2026-11-24')}\u00a0: ${vues(0)}"`);
  });

  it('le dernier jour s’affiche par défaut, l’échelle porte le maximum, une date sur cinq en dessous', () => {
    const lu = texte(html);
    expect(lu.startsWith('23 décembre : 42 vues 42 vues')).toBe(true);
    for (const date of ['28 nov.', '3 déc.', '8 déc.', '13 déc.', '18 déc.', '23 déc.']) expect(lu).toContain(date);
    expect(lu).not.toContain('24 nov.');
  });

  it('écrit les jours et les vues à la française', () => {
    expect(jourCourt('2026-12-01')).toBe('1er\u00a0déc.');
    expect(jourLong('2026-12-23')).toBe('23\u00a0décembre');
    expect(vues(0)).toBe('0\u00a0vue');
    expect(vues(1)).toBe('1\u00a0vue');
    expect(vues(1450)).toBe('1\u202f450\u00a0vues');
  });
});

describe('le Cockpit', () => {
  const source = (fichier: string) => readFileSync(join(process.cwd(), 'src/app/admin', fichier), 'utf8');

  it('écrit une évolution avec son signe et une insécable avant « % »', () => {
    expect(pourcentageSigne(12)).toBe('+12\u00a0%');
    expect(pourcentageSigne(12.5)).toBe('+12,5\u00a0%');
    expect(pourcentageSigne(0)).toBe('0\u00a0%');
    expect(pourcentageSigne(-5)).toBe('-5\u00a0%');
  });

  it('ne mène plus à l’ancien tableau de bord', () => {
    expect(source('CockpitView.tsx')).not.toContain('/admin/legacy');
  });

  it('la palette ne propose plus de commande qui ne fait rien', () => {
    const palette = source('CommandPalette.tsx');
    expect(palette).not.toMatch(/label[=:]\s*['"]Envoyer le briefing/);
    expect(palette).not.toMatch(/label[=:]\s*['"]Vider le cache/);
    expect(palette).not.toMatch(/bient[oô]t disponible['"]\s*\)/i);
  });
});
