import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { messageEchecDemarrage, PAIEMENT_NON_DEMARRE } from '@/app/paiement/erreur-demarrage';
import { estUnePhraseLisible, messageDuServeur } from '@/app/compte/message-erreur';
import { SESSION_EXPIREE } from '@/lib/api/messages';

/**
 * Les messages d'erreur montrés au lecteur sont des phrases écrites pour lui,
 * jamais un message technique ni le texte d'une exception (23/12/2026).
 */

/** Le code d'un fichier, sans ses commentaires (qui citent les anciens messages pour expliquer le changement). */
const lire = (chemin: string) =>
  readFileSync(join(process.cwd(), chemin), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

describe('paiement : la phrase d’une demande refusée', () => {
  it('relaie les refus que la route écrit pour le lecteur', () => {
    expect(messageEchecDemarrage(400, { error: 'Cochez la case qui demande l’accès immédiat pour continuer.' })).toBe(
      'Cochez la case qui demande l’accès immédiat pour continuer.',
    );
    expect(messageEchecDemarrage(429, { error: 'Trop de tentatives. Réessayez plus tard.' })).toBe('Trop de tentatives. Réessayez plus tard.');
  });

  it('session expirée sans phrase : la phrase commune', () => {
    expect(messageEchecDemarrage(401, null)).toBe(SESSION_EXPIREE);
  });

  it('erreur interne, page d’erreur de l’hébergeur ou corps illisible : la phrase générale, jamais « Erreur serveur »', () => {
    expect(messageEchecDemarrage(500, { error: 'Erreur serveur' })).toBe(PAIEMENT_NON_DEMARRE);
    expect(messageEchecDemarrage(502, null)).toBe(PAIEMENT_NON_DEMARRE);
    expect(messageEchecDemarrage(403, { error: 'Forbidden' })).toBe(PAIEMENT_NON_DEMARRE);
  });

  it('la page n’écrit plus « Plan invalide » ni « Veuillez »', () => {
    const page = lire('src/app/paiement/PaymentContent.tsx');
    expect(page).not.toContain('Plan invalide');
    expect(page).not.toMatch(/Veuillez/);
    expect(page).not.toMatch(/data\.error \|\|/);
  });
});

describe('Mon compte : seule une phrase lisible passe', () => {
  it('reconnaît une phrase écrite pour le lecteur', () => {
    for (const phrase of [
      'Le mot de passe actuel est incorrect.',
      'Nom de ville invalide.',
      'Trop de tentatives. Réessayez dans 15 minutes.',
      'Votre compte a des factures, que la loi nous oblige à garder dix ans. Écrivez-nous à contact@nfireport.com\u00a0: nous supprimerons votre compte en les conservant.',
    ]) {
      expect(estUnePhraseLisible(phrase)).toBe(true);
    }
  });

  it('écarte les messages techniques que des routes renvoient encore', () => {
    for (const technique of [
      'Corps de requête invalide',
      'Rien à modifier',
      'Requête invalide.',
      'Erreur lors de la mise à jour',
      'Erreur lors de la création. Veuillez réessayer.',
      'Not configured',
      'Non authentifié',
    ]) {
      expect(estUnePhraseLisible(technique)).toBe(false);
    }
  });

  it('donne la phrase de la page à la place, et la session expirée pour un 401', () => {
    expect(messageDuServeur(400, { error: 'Requête invalide.' }, 'Le mot de passe n’a pas pu être enregistré. Réessayez.')).toBe(
      'Le mot de passe n’a pas pu être enregistré. Réessayez.',
    );
    expect(messageDuServeur(400, { error: 'Le mot de passe actuel est incorrect.' }, 'x')).toBe('Le mot de passe actuel est incorrect.');
    expect(messageDuServeur(401, { error: 'Not authenticated' }, 'x')).toBe(SESSION_EXPIREE);
    expect(messageDuServeur(500, null, 'Le changement n’a pas pu être enregistré. Réessayez.')).toBe(
      'Le changement n’a pas pu être enregistré. Réessayez.',
    );
  });

  it('le tableau de bord ne relaie plus corps.error sans le filtrer', () => {
    const page = lire('src/app/compte/AccountDashboard.tsx');
    expect(page).not.toMatch(/corps\.error \|\|/);
    expect(page).not.toContain('Erreur. Réessayez.');
  });
});

describe('commentaires : les refus de publication et de suppression', () => {
  const route = lire('src/app/api/comments/route.ts');
  // Le GET garde ses messages techniques : ses refus ne sont jamais montrés.
  const ecriture = route.slice(route.indexOf('export async function POST'));
  const constantes = Object.fromEntries(
    Array.from(route.matchAll(/^const ([A-Z_]+) = '([^']+)';$/gm)).map((m) => [m[1]!, m[2]!]),
  );
  const messages = [
    ...Array.from(ecriture.matchAll(/error: '([^']+)'/g)).map((m) => m[1]!),
    ...Array.from(ecriture.matchAll(/error: ([A-Z_]+)\b/g)).map((m) => constantes[m[1]!]).filter((m): m is string => Boolean(m)),
  ];

  it('sont tous des phrases écrites pour le lecteur', () => {
    expect(messages.length).toBeGreaterThan(8);
    for (const m of messages) expect([m, estUnePhraseLisible(m)]).toEqual([m, true]);
  });

  it('disent la limite à la française et qui peut supprimer', () => {
    expect(route).toContain('Votre commentaire dépasse 5\\u202f000 caractères.');
    expect(route).toContain('Vous ne pouvez supprimer que vos propres commentaires.');
    expect(route).not.toContain('Non autorisé');
    expect(route).not.toContain('Corps de requête JSON invalide');
  });
});

describe('la route des « j’aime » parle au lecteur quand elle est relayée', () => {
  it('429 : pas de « requêtes »', () => {
    expect(lire('src/app/api/likes/route.ts')).not.toContain('Trop de requêtes');
  });
});

describe('paiement : la route écrit chacun de ses refus pour le lecteur', () => {
  // La page relaie ses refus 400, 401, 429 et 503 tels quels (messageEchecDemarrage).
  const messages = Array.from(lire('src/app/api/ipaymoney/checkout/route.ts').matchAll(/error: '([^']+)'/g)).map((m) => m[1]!);

  it('des phrases lisibles, jamais « Plan invalide », « Non authentifié » ni « Erreur serveur »', () => {
    expect(messages.length).toBeGreaterThan(6);
    for (const m of messages) expect([m, estUnePhraseLisible(m)]).toEqual([m, true]);
  });
});

describe('la liste des simulateurs n’est plus redemandée au serveur', () => {
  it('la route /api/tools, qui renvoyait une liste figée, n’existe plus ; pdf-create reste', () => {
    expect(existsSync(join(process.cwd(), 'src/app/api/tools/route.ts'))).toBe(false);
    expect(existsSync(join(process.cwd(), 'src/app/api/tools/pdf-create/route.ts'))).toBe(true);
  });
});
