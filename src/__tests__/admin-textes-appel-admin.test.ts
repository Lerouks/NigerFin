import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { appelAdmin, envoiAdmin, phraseDuServeur } from '@/app/admin/lib/appel-admin';

/**
 * Lot admin-textes (A18) : un message du serveur ne passe à l'écran que s'il
 * est écrit en français pour l'admin. Avant le 23/12/2026, toute phrase
 * contenant une espace s'affichait telle quelle : « No file provided »,
 * « User not found », le texte brut de la base.
 */

const fetchSimule = vi.fn();

function reponse(statut: number, corps: unknown) {
  return {
    ok: statut >= 200 && statut < 300,
    status: statut,
    headers: { get: () => 'application/json' },
    json: async () => corps,
  };
}

beforeEach(() => {
  fetchSimule.mockReset();
  vi.stubGlobal('fetch', fetchSimule);
  vi.stubGlobal('navigator', { onLine: true });
});

afterEach(() => { vi.unstubAllGlobals(); });

describe('phraseDuServeur', () => {
  it('refuse les messages anglais, techniques ou génériques', () => {
    const refuses = [
      'No file provided',
      'Invalid file type',
      'File too large (max 5MB)',
      'User not found',
      'action required',
      'Invalid role',
      'sections array required',
      'page_slug and heading required',
      'duplicate key value violates unique constraint "articles_slug_key"',
      'JSON invalide',
      'Erreur serveur',
      'Paramètres invalides',
      'Non authentifié',
      'Accès refusé',
      'Veuillez réessayer plus tard.',
      'donnees invalides',
      '',
      '   ',
    ];
    for (const message of refuses) expect(phraseDuServeur(message), message).toBeNull();
  });

  it('garde une phrase française et lui donne sa ponctuation', () => {
    expect(phraseDuServeur("Ce compte n'existe plus")).toBe('Ce compte n’existe plus.');
    expect(phraseDuServeur('Supprimer ce compte ?')).toBe('Supprimer ce compte\u202f?');
    expect(phraseDuServeur('Objet trop long : 200 caractères au plus.')).toContain('long\u00a0:');
    expect(phraseDuServeur('Chargement...')).toBe('Chargement…');
  });

  it('compare les mots entiers : « noté » ne passe pas pour « not »', () => {
    expect(phraseDuServeur('Le paiement a été noté')).toBe('Le paiement a été noté.');
  });
});

describe('les erreurs du serveur à l’écran', () => {
  it('une phrase anglaise laisse la place à la phrase du statut', async () => {
    fetchSimule.mockResolvedValueOnce(reponse(404, { error: 'User not found' }));
    const r = await appelAdmin('/api/admin/users?id=x', { tentatives: 1 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toBe('L’élément demandé n’existe plus.');
  });

  it('« Erreur serveur » devient une consigne, différente pour une lecture et une écriture', async () => {
    fetchSimule.mockResolvedValue(reponse(500, { error: 'Erreur serveur' }));
    const lecture = await appelAdmin('/api/admin/articles', { tentatives: 1 });
    const ecriture = await envoiAdmin('/api/admin/articles', 'POST', { title: 'Essai' });
    expect(lecture.ok).toBe(false);
    expect(ecriture.ok).toBe(false);
    if (!lecture.ok) expect(lecture.message).toBe('Le serveur a rencontré une erreur. Réessayez dans un instant.');
    if (!ecriture.ok) {
      expect(ecriture.message).toContain('Rechargez la page pour voir si l’opération a été faite');
      expect(ecriture.message).not.toMatch(/réessayez dans un instant/i);
    }
  });

  it('une phrase française du serveur passe, avec son point final', async () => {
    fetchSimule.mockResolvedValueOnce(reponse(400, { error: 'Indiquez le titre de la leçon' }));
    const r = await envoiAdmin('/api/admin/education/lessons', 'POST', {});
    if (!r.ok) expect(r.message).toBe('Indiquez le titre de la leçon.');
  });

  it('la phrase d’iPay arrive à l’écran, et non une fausse erreur du serveur', async () => {
    // Relecture finale du 24/12/2026 : la marque s'écrit avec une minuscule, et
    // le filtre des majuscules remplaçait cette phrase (route de vérification
    // des paiements, statut 502) par « Le serveur a rencontré une erreur… ».
    const phrase = 'iPay ne répond pas ou ne connaît pas cette référence. Réessayez dans un instant.';
    const route = readFileSync(join(process.cwd(), 'src/app/api/payment/verify/route.ts'), 'utf8');
    expect(route).toContain(phrase);
    fetchSimule.mockResolvedValueOnce(reponse(502, { error: phrase }));
    const r = await envoiAdmin('/api/payment/verify', 'POST', {});
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toBe(phrase);
  });

  it('une minuscule en tête reste refusée hors de la marque iPay', () => {
    expect(phraseDuServeur('ipay est indisponible')).toBeNull();
    expect(phraseDuServeur('token requis')).toBeNull();
    expect(phraseDuServeur('iPayment failed')).toBeNull();
  });
});
