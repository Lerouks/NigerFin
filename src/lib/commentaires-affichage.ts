import { nombreFr, ponctuationFr, premierDuMois } from '@/lib/typographie-fr';

/**
 * Affichage de la discussion sous un article (version C choisie par le propriétaire le
 * 04/12/2026). Fonctions pures, testées dans commentaires-affichage.test.ts.
 */

/** Un commentaire tel que le renvoie /api/comments (voir lib/commentaires). */
export interface CommentaireAffiche {
  id: string;
  user_id: string;
  user_name: string;
  content: string;
  created_at: string;
  parent_comment_id: string | null;
  /** Vidé par son auteur : il ne reste que pour garder ses réponses. */
  supprime?: true;
}

const DATE_NIAMEY = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Africa/Niamey',
});

/** « 3 décembre 2026 », à l'heure de Niamey quel que soit le fuseau du lecteur. */
export function dateCommentaire(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return premierDuMois(DATE_NIAMEY.format(date));
}

const LIEN = /(https?:\/\/\S+)/;

/**
 * Le texte d'un lecteur à la française (apostrophe, points de suspension,
 * espaces avant « ? ! : ; ») sans toucher aux adresses qu'il a collées.
 */
export function texteCommentaire(contenu: string): string {
  return (
    contenu
      .split(LIEN)
      .map((morceau, i) => (i % 2 === 1 ? morceau : ponctuationFr(morceau)))
      .join('')
      // Un « ? » juste après une adresse : le morceau qui le porte commence par
      // l'espace, ponctuationFr n'y voit pas de mot avant. Une adresse n'a
      // jamais d'espace, celle-ci est donc hors de l'adresse.
      .replace(/(\S)[ \u00a0]+([;!?])/g, '$1\u202f$2')
  );
}

/** « 1 commentaire », « 12 commentaires », « 1 200 commentaires ». */
export function nombreDeCommentaires(n: number): string {
  return `${nombreFr(n)} ${n > 1 ? 'commentaires' : 'commentaire'}`;
}

const instant = (c: CommentaireAffiche) => new Date(c.created_at).getTime();

/** Ajoute des commentaires sans doublon, du plus ancien au plus récent. */
export function fusionner(liste: CommentaireAffiche[], ajout: CommentaireAffiche[]): CommentaireAffiche[] {
  const parId = new Map(liste.map((c) => [c.id, c]));
  for (const c of ajout) parId.set(c.id, c);
  return [...parId.values()].sort((a, b) => instant(a) - instant(b));
}

/**
 * La liste après une suppression, telle que le serveur l'a faite : un
 * commentaire qui a des réponses est vidé et reste à sa place ; sinon il part,
 * avec le commentaire vidé que le serveur a effacé en même temps, s'il y en a
 * un. La page ne le devine pas : avec « Voir plus », ce commentaire vidé peut
 * avoir d'autres réponses qu'elle n'a pas encore chargées.
 */
export function apresSuppression(
  liste: CommentaireAffiche[],
  id: string,
  mode: 'vide' | 'efface',
  parentEfface: string | null = null,
): CommentaireAffiche[] {
  if (mode === 'vide') {
    return liste.map((c) => (c.id === id ? { ...c, user_name: '', content: '', supprime: true } : c));
  }
  return liste.filter((c) => c.id !== id && c.id !== parentEfface);
}
