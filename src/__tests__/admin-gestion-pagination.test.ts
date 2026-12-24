import { describe, expect, it, vi } from 'vitest';
import {
  LIGNES_PAR_LECTURE,
  ajouterSansDoublon,
  effetDuChangementDeRole,
  libelleDeLaSuite,
  lireToutesLesLignes,
  pagesDeLaSuite,
} from '@/lib/pagination';

/**
 * La lecture par pages des écrans de l'admin (constats A4, A16 et A17 du
 * 23/12/2026). L'API de Supabase rend au plus 1 000 lignes par lecture, sans
 * le dire : les statistiques, le Cockpit et la file « À certifier » se
 * trompaient en silence au-delà.
 */

/** Une table de n lignes, servie comme Supabase : au plus 1 000 par lecture, bornes comprises. */
function table(n: number) {
  const lignes = Array.from({ length: n }, (_, i) => ({ id: `l${i}` }));
  const page = vi.fn(async (debut: number, fin: number) => ({
    data: lignes.slice(debut, Math.min(fin + 1, debut + LIGNES_PAR_LECTURE)),
    error: null as unknown,
  }));
  return { lignes, page };
}

describe('lireToutesLesLignes', () => {
  it('lit au-delà de 1 000 lignes, page après page, jusqu’à la dernière', async () => {
    const { page } = table(2500);
    const { data, error } = await lireToutesLesLignes(page);
    expect(error).toBeNull();
    expect(data).toHaveLength(2500);
    expect(data[2499]).toEqual({ id: 'l2499' });
    expect(page.mock.calls).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });

  it('avec le total connu, lit les pages par lots et n’en oublie aucune', async () => {
    const { page } = table(5200);
    const { data, error } = await lireToutesLesLignes(page, { total: 5200 });
    expect(error).toBeNull();
    expect(data).toHaveLength(5200);
    expect(new Set(data.map((l) => l.id)).size).toBe(5200);
  });

  it('une dernière page pleine fait lire la suite : des lignes ont pu arriver entre le total et la lecture', async () => {
    const { page } = table(2000);
    const { data } = await lireToutesLesLignes(page, { total: 1500 });
    expect(data).toHaveLength(2000);
    expect(page).toHaveBeenLastCalledWith(2000, 2999);
  });

  it('exactement 1 000 lignes : une lecture de plus, vide, confirme la fin', async () => {
    const { page } = table(1000);
    const { data } = await lireToutesLesLignes(page);
    expect(data).toHaveLength(1000);
    expect(page).toHaveBeenCalledTimes(2);
  });

  it('une erreur arrête la lecture et elle est rendue : jamais une liste partielle présentée comme complète', async () => {
    const erreur = { code: '57014', message: 'canceling statement due to statement timeout' };
    const page = vi.fn(async (debut: number) => (debut === 0
      ? { data: Array.from({ length: 1000 }, (_, i) => ({ id: `l${i}` })), error: null }
      : { data: null, error: erreur }));
    const resultat = await lireToutesLesLignes(page);
    expect(resultat.error).toBe(erreur);
  });

  it('une erreur dans un lot lu en parallèle est rendue aussi', async () => {
    const erreur = { code: 'XX000', message: 'boum' };
    const page = vi.fn(async (debut: number) => (debut === 2000
      ? { data: null, error: erreur }
      : { data: Array.from({ length: 1000 }, (_, i) => ({ id: `l${debut + i}` })), error: null }));
    expect((await lireToutesLesLignes(page, { total: 4000 })).error).toBe(erreur);
  });
});

describe('un changement de rôle dans une liste filtrée par rôle (Utilisateurs)', () => {
  // Relecture finale du 24/12/2026 : un lecteur passé NFI+ dans la liste des
  // lecteurs quittait la liste du serveur sans être compté, et la suite
  // sautait un compte.
  it('un compte qui quitte le filtre compte comme une ligne retirée', () => {
    expect(effetDuChangementDeRole('reader', 'reader', 'premium')).toEqual({ total: -1, retirees: 1 });
    expect(effetDuChangementDeRole('premium', 'premium', 'reader')).toEqual({ total: -1, retirees: 1 });
  });
  it('un compte qui y revient remonte le total, sans ligne retirée', () => {
    expect(effetDuChangementDeRole('reader', 'premium', 'reader')).toEqual({ total: 1, retirees: 0 });
  });
  it('sans filtre, sans changement ou hors du filtre : rien', () => {
    expect(effetDuChangementDeRole('', 'reader', 'premium')).toEqual({ total: 0, retirees: 0 });
    expect(effetDuChangementDeRole('reader', 'reader', 'reader')).toEqual({ total: 0, retirees: 0 });
    expect(effetDuChangementDeRole('admin', 'reader', 'premium')).toEqual({ total: 0, retirees: 0 });
    expect(effetDuChangementDeRole('reader', undefined, 'premium')).toEqual({ total: 0, retirees: 0 });
  });
  it('compté une fois, la page déjà lue est relue avec la suivante', () => {
    const { retirees } = effetDuChangementDeRole('reader', 'reader', 'premium');
    expect(pagesDeLaSuite(1, retirees, 50)).toEqual([1, 2]);
  });
});

describe('la suite d’une liste (Utilisateurs, Paiements)', () => {
  it('ajoute la page suivante sans doublon', () => {
    const avant = [{ id: 'a' }, { id: 'b' }];
    expect(ajouterSansDoublon(avant, [{ id: 'b' }, { id: 'c' }]).map((l) => l.id)).toEqual(['a', 'b', 'c']);
  });

  it('relit la page déjà lue quand des lignes ont quitté l’écran, et repart du début au-delà d’une page', () => {
    expect(pagesDeLaSuite(1, 0, 50)).toEqual([2]);
    expect(pagesDeLaSuite(3, 2, 50)).toEqual([3, 4]);
    expect(pagesDeLaSuite(3, 50, 50)).toBeNull();
  });

  it('annonce le nombre de lignes de la suite, au singulier pour une seule', () => {
    expect(libelleDeLaSuite(57, 50, 50)).toBe('Afficher les 7 suivants');
    expect(libelleDeLaSuite(51, 50, 50)).toBe('Afficher le suivant');
    expect(libelleDeLaSuite(200, 50, 50)).toBe('Afficher les 50 suivants');
    expect(libelleDeLaSuite(50, 50, 50)).toBeNull();
  });
});
