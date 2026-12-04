import { describe, it, expect } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  AUTEUR_SUPPRIME,
  retirerCommentairesDuCompte,
  supprimerCommentaire,
  versPublic,
  type LigneCommentaire,
} from '@/lib/commentaires';

// Supprimer un commentaire ne doit plus emporter les réponses des autres
// lecteurs (la base les efface en cascade, constaté le 04/12/2026).

type Ligne = LigneCommentaire & Record<string, unknown>;

function ligne(id: string, user_id: string, parent: string | null = null): Ligne {
  return {
    id,
    article_id: 'a',
    user_id,
    user_name: `Nom ${user_id}`,
    content: `Texte de ${id}`,
    parent_comment_id: parent,
    created_at: '2026-12-04T10:00:00Z',
  };
}

/**
 * Une fausse table « comments » en mémoire, avec les seuls appels utilisés.
 * apresComptage s'exécute après chaque comptage de réponses : il figure un
 * autre lecteur qui agit au même moment.
 */
function fausseBase(lignes: Ligne[], apresComptage?: (table: Ligne[], comptage: number) => void) {
  const table = lignes.map((l) => ({ ...l }));
  let comptages = 0;
  const client = {
    from(nom: string) {
      expect(nom).toBe('comments');
      return {
        select(_colonnes: string, options?: { head?: boolean }) {
          return {
            eq(colonne: string, valeur: string) {
              const trouvees = table.filter((l) => l[colonne] === valeur);
              if (options?.head) {
                comptages += 1;
                const reponse = { count: trouvees.length, error: null };
                apresComptage?.(table, comptages);
                return Promise.resolve(reponse);
              }
              return Object.assign(Promise.resolve({ data: trouvees.map((l) => ({ ...l })), error: null }), {
                maybeSingle: () => Promise.resolve({ data: trouvees[0] ?? null, error: null }),
              });
            },
          };
        },
        update(valeurs: Partial<Ligne>) {
          return {
            eq(colonne: string, valeur: string) {
              table.filter((l) => l[colonne] === valeur).forEach((l) => Object.assign(l, valeurs));
              return Promise.resolve({ error: null });
            },
          };
        },
        delete() {
          return {
            eq(colonne: string, valeur: string) {
              for (let i = table.length - 1; i >= 0; i -= 1) if (table[i]![colonne] === valeur) table.splice(i, 1);
              return Promise.resolve({ error: null });
            },
          };
        },
      };
    },
  };
  return { table, service: client as unknown as SupabaseClient };
}

describe('supprimerCommentaire', () => {
  it('vide un commentaire qui a des réponses et garde ces réponses', async () => {
    const { table, service } = fausseBase([ligne('q', 'mariama'), ligne('r', 'moussa', 'q')]);
    const resultat = await supprimerCommentaire(service, 'q');
    expect(resultat).toEqual({ mode: 'vide', parentEfface: null, error: null });
    expect(table.map((l) => l.id)).toEqual(['q', 'r']);
    expect(table[0]).toMatchObject({ user_id: AUTEUR_SUPPRIME, user_name: '', content: '' });
    expect(table[1]).toMatchObject({ user_name: 'Nom moussa', content: 'Texte de r' });
  });

  it('efface un commentaire sans réponse', async () => {
    const { table, service } = fausseBase([ligne('q', 'mariama'), ligne('s', 'ibrahim')]);
    const resultat = await supprimerCommentaire(service, 's');
    expect(resultat.mode).toBe('efface');
    expect(table.map((l) => l.id)).toEqual(['q']);
  });

  it('efface aussi le commentaire vidé quand sa dernière réponse part', async () => {
    const vide = { ...ligne('q', AUTEUR_SUPPRIME), user_name: '', content: '' };
    const { table, service } = fausseBase([vide, ligne('r', 'moussa', 'q'), ligne('t', 'aicha')]);
    const resultat = await supprimerCommentaire(service, 'r');
    expect(resultat).toEqual({ mode: 'efface', parentEfface: 'q', error: null });
    expect(table.map((l) => l.id)).toEqual(['t']);
  });

  it('ne laisse pas un commentaire vidé seul quand sa dernière réponse part au même moment', async () => {
    // Moussa efface sa réponse juste après que la suppression de q l'a comptée.
    const { table, service } = fausseBase([ligne('q', 'mariama'), ligne('r', 'moussa', 'q')], (lignes, comptage) => {
      if (comptage === 1) lignes.splice(lignes.findIndex((l) => l.id === 'r'), 1);
    });
    const resultat = await supprimerCommentaire(service, 'q');
    expect(resultat).toEqual({ mode: 'efface', parentEfface: null, error: null });
    expect(table).toEqual([]);
  });

  it('garde le commentaire vidé tant qu’il lui reste une réponse', async () => {
    const vide = { ...ligne('q', AUTEUR_SUPPRIME), user_name: '', content: '' };
    const { table, service } = fausseBase([vide, ligne('r', 'moussa', 'q'), ligne('u', 'aicha', 'q')]);
    const resultat = await supprimerCommentaire(service, 'r');
    expect(resultat.parentEfface).toBeNull();
    expect(table.map((l) => l.id)).toEqual(['q', 'u']);
  });

  it('ne touche pas au commentaire parent d’un autre lecteur', async () => {
    const { table, service } = fausseBase([ligne('q', 'mariama'), ligne('r', 'moussa', 'q')]);
    await supprimerCommentaire(service, 'r');
    expect(table.map((l) => l.id)).toEqual(['q']);
    expect(table[0]).toMatchObject({ user_id: 'mariama', content: 'Texte de q' });
  });
});

describe('retirerCommentairesDuCompte', () => {
  it('vide ceux qui ont des réponses d’autres lecteurs, efface les autres', async () => {
    const { table, service } = fausseBase([
      ligne('q', 'mariama'),
      ligne('r', 'moussa', 'q'),
      ligne('s', 'mariama'),
      ligne('t', 'mariama', 'q'),
    ]);
    expect(await retirerCommentairesDuCompte(service, 'mariama')).toEqual({ error: null });
    expect(table.map((l) => l.id)).toEqual(['q', 'r']);
    expect(table[0]).toMatchObject({ user_id: AUTEUR_SUPPRIME, user_name: '', content: '' });
    expect(table[1]).toMatchObject({ user_id: 'moussa', content: 'Texte de r' });
  });

  it('efface aussi le commentaire vidé dont le compte portait la dernière réponse', async () => {
    const vide = { ...ligne('q', AUTEUR_SUPPRIME), user_name: '', content: '' };
    const { table, service } = fausseBase([vide, ligne('r', 'moussa', 'q'), ligne('t', 'aicha')]);
    await retirerCommentairesDuCompte(service, 'moussa');
    expect(table.map((l) => l.id)).toEqual(['t']);
  });
});

describe('versPublic', () => {
  it('ne montre ni nom ni texte d’un commentaire vidé', () => {
    const vide = { ...ligne('q', AUTEUR_SUPPRIME), user_name: 'resté', content: 'resté' };
    expect(versPublic(vide)).toMatchObject({ user_name: '', content: '', supprime: true });
  });

  it('laisse un commentaire ordinaire tel quel', () => {
    const c = ligne('q', 'mariama');
    expect(versPublic(c)).toEqual(c);
  });
});
