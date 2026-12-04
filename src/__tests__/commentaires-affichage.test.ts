import { describe, it, expect } from 'vitest';
import {
  apresSuppression,
  dateCommentaire,
  fusionner,
  nombreDeCommentaires,
  texteCommentaire,
  type CommentaireAffiche,
} from '@/lib/commentaires-affichage';
import { nombreFr } from '@/lib/typographie-fr';

function commentaire(id: string, heure: string, parent: string | null = null): CommentaireAffiche {
  return {
    id,
    user_id: `u-${id}`,
    user_name: `Nom ${id}`,
    content: `Texte ${id}`,
    created_at: `2026-12-04T${heure}:00Z`,
    parent_comment_id: parent,
  };
}

describe('dateCommentaire', () => {
  it('donne la date de Niamey, pas celle de Londres', () => {
    // 23 h 30 à Londres le 3, déjà 0 h 30 le 4 à Niamey (UTC+1).
    expect(dateCommentaire('2026-12-03T23:30:00Z')).toBe('4 décembre 2026');
  });

  it('écrit le premier du mois en ordinal', () => {
    expect(dateCommentaire('2026-12-01T10:00:00Z')).toBe('1er décembre 2026');
  });

  it('ne casse pas sur une date illisible', () => {
    expect(dateCommentaire('pas une date')).toBe('');
  });
});

describe('texteCommentaire', () => {
  it('garde les paragraphes du lecteur', () => {
    expect(texteCommentaire('Très bon résumé.\n\nUne question')).toBe('Très bon résumé.\n\nUne question');
  });

  it('écrit les points de suspension en un seul caractère', () => {
    expect(texteCommentaire('Enfin...')).toBe('Enfin…');
  });

  it('ne glisse aucune espace dans une adresse collée', () => {
    const adresse = 'https://exemple.com/page?a=1&b=2';
    const resultat = texteCommentaire(`Voir ${adresse} ?`);
    expect(resultat).toContain(adresse);
    expect(resultat.endsWith(' ?')).toBe(true);
  });
});

describe('nombreDeCommentaires', () => {
  it('accorde au singulier et au pluriel', () => {
    expect(nombreDeCommentaires(1)).toBe('1 commentaire');
    expect(nombreDeCommentaires(12)).toBe('12 commentaires');
  });

  it('sépare les milliers à la française', () => {
    expect(nombreDeCommentaires(1200)).toBe(`${nombreFr(1200)} commentaires`);
  });
});

describe('fusionner', () => {
  it('ajoute sans doublon et range du plus ancien au plus récent', () => {
    const a = commentaire('a', '08:00');
    const b = commentaire('b', '09:00');
    const c = commentaire('c', '10:00');
    expect(fusionner([a, c], [b, c]).map((x) => x.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('apresSuppression', () => {
  it('vide un commentaire qui a des réponses et garde les réponses', () => {
    const liste = [commentaire('q', '08:00'), commentaire('r', '09:00', 'q')];
    const resultat = apresSuppression(liste, 'q', 'vide');
    expect(resultat.map((x) => x.id)).toEqual(['q', 'r']);
    expect(resultat[0]).toMatchObject({ user_name: '', content: '', supprime: true });
  });

  it('retire le commentaire vidé que le serveur a effacé avec sa dernière réponse', () => {
    const vide = { ...commentaire('q', '08:00'), supprime: true as const };
    const liste = [vide, commentaire('r', '09:00', 'q'), commentaire('s', '10:00')];
    expect(apresSuppression(liste, 'r', 'efface', 'q').map((x) => x.id)).toEqual(['s']);
  });

  it('garde le commentaire vidé que le serveur a gardé : ses autres réponses ne sont pas encore chargées', () => {
    const vide = { ...commentaire('q', '08:00'), supprime: true as const };
    const liste = [vide, commentaire('r', '09:00', 'q')];
    expect(apresSuppression(liste, 'r', 'efface', null).map((x) => x.id)).toEqual(['q']);
  });

  it('laisse en place le parent d’un autre lecteur', () => {
    const liste = [commentaire('q', '08:00'), commentaire('r', '09:00', 'q')];
    expect(apresSuppression(liste, 'r', 'efface').map((x) => x.id)).toEqual(['q']);
  });
});
