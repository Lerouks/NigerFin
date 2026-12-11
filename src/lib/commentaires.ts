import type { SupabaseClient } from '@supabase/supabase-js';
import { erreurNom, normaliserNom } from '@/lib/regles-du-compte';

/**
 * Suppression d'un commentaire sans emporter les réponses des autres lecteurs.
 *
 * La base efface en cascade les réponses d'un commentaire effacé
 * (fk_parent_comment, ON DELETE CASCADE) : supprimer son propre commentaire
 * faisait donc disparaître les messages d'autres lecteurs (constaté le
 * 04/12/2026). Un commentaire qui a des réponses n'est plus effacé mais vidé :
 * il reste à sa place, sans nom ni texte, et le site affiche « Commentaire
 * supprimé » au-dessus de ses réponses. Rien ne change dans la base elle-même.
 *
 * Ce user_id ne peut appartenir à aucun lecteur : un vrai compte a un UUID.
 */
export const AUTEUR_SUPPRIME = 'supprime';

export interface LigneCommentaire {
  id: string;
  article_id: string;
  user_id: string;
  user_name: string;
  content: string;
  parent_comment_id: string | null;
  created_at: string;
}

export type CommentairePublic = LigneCommentaire & { supprime?: true };

/** Le nom d'un lecteur sans nom valable, ou dont le nom imite la rédaction. */
export const NOM_PAR_DEFAUT = 'Lecteur';

/**
 * Les mots qu'un lecteur ne peut pas prendre pour nom, comparés sans accents ni
 * majuscules : signé ainsi, son commentaire passerait pour celui de la rédaction.
 */
const MOTS_RESERVES = new Set([
  'nfi', 'nfireport', 'nigerfin',
  'redaction', 'redacteur', 'redactrice',
  'admin', 'administrateur', 'administratrice', 'administration',
  'moderateur', 'moderatrice', 'moderation',
  'webmaster', 'staff', 'support',
]);

function imiteLaRedaction(nom: string): boolean {
  const mots = nom
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
  const colles = mots.join('');
  return (
    mots.some((mot) => MOTS_RESERVES.has(mot))
    || colles === 'nfi'
    || colles.includes('nfireport')
    || colles.includes('nigerfin')
  );
}

/** Ce que le profil dit de l'auteur d'un commentaire. */
export interface ProfilAuteur {
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  role?: string | null;
}

/**
 * Le nom affiché sous un commentaire : le prénom et le nom du profil, que
 * « Mon compte » valide, et jamais ce que le lecteur peut réécrire seul dans sa
 * session, ni le début de son adresse mail. Un nom absent ou non valable, ou qui
 * imite la rédaction, devient « Lecteur » ; l'administrateur garde le sien.
 */
export function nomPublic(profil: ProfilAuteur | null | undefined): string {
  const prenom = normaliserNom(profil?.first_name ?? '');
  const nom = normaliserNom(profil?.last_name ?? '');
  const complet = normaliserNom(profil?.full_name ?? '');
  let retenu = '';
  if (prenom && nom && !erreurNom(prenom, 'Le prénom') && !erreurNom(nom, 'Le nom')) {
    retenu = `${prenom} ${nom}`;
  } else if (complet && !erreurNom(complet, 'Le nom')) {
    retenu = complet;
  }
  if (!retenu) return NOM_PAR_DEFAUT;
  if (profil?.role !== 'admin' && imiteLaRedaction(retenu)) return NOM_PAR_DEFAUT;
  return retenu;
}

/** Ce que voit le public : un commentaire vidé ne montre ni nom ni texte. */
export function versPublic(commentaire: LigneCommentaire): CommentairePublic {
  if (commentaire.user_id !== AUTEUR_SUPPRIME) return commentaire;
  return { ...commentaire, user_name: '', content: '', supprime: true };
}

async function nombreDeReponses(service: SupabaseClient, id: string) {
  const { count, error } = await service
    .from('comments')
    .select('id', { count: 'exact', head: true })
    .eq('parent_comment_id', id);
  return { nombre: count ?? 0, error };
}

/** Ce que la suppression a fait, pour que la page affiche la même chose. */
export interface ResultatSuppression {
  mode: 'vide' | 'efface';
  /** Le commentaire vidé effacé avec sa dernière réponse, s'il y en a eu un. */
  parentEfface: string | null;
  error: unknown;
}

/**
 * Supprime un commentaire. À appeler avec le client de service, une fois le
 * droit de supprimer vérifié (auteur ou administrateur).
 * - Avec des réponses : il est vidé et ses réponses restent.
 * - Sans réponse : il est effacé ; si c'était la dernière réponse d'un
 *   commentaire déjà vidé, ce dernier est effacé aussi, il ne sert plus à rien.
 */
export async function supprimerCommentaire(service: SupabaseClient, id: string): Promise<ResultatSuppression> {
  const reponses = await nombreDeReponses(service, id);
  if (reponses.error) return { mode: 'efface', parentEfface: null, error: reponses.error };

  if (reponses.nombre > 0) {
    const { error } = await service
      .from('comments')
      .update({ user_id: AUTEUR_SUPPRIME, user_name: '', content: '' })
      .eq('id', id);
    if (error) return { mode: 'vide', parentEfface: null, error };
    // Sa dernière réponse a pu partir au même moment, effacée par un lecteur
    // qui ne le voyait pas encore vidé : on recompte, pour ne jamais laisser
    // un « commentaire supprimé » seul, que personne ne pourrait plus retirer.
    // Un commentaire vidé le reste : l'effacer ici ne touche à rien d'autre.
    const reste = await nombreDeReponses(service, id);
    if (!reste.error && reste.nombre === 0) {
      const { error: erreurEffacement } = await service.from('comments').delete().eq('id', id);
      if (!erreurEffacement) return { mode: 'efface', parentEfface: null, error: null };
    }
    return { mode: 'vide', parentEfface: null, error: null };
  }

  const { data: ligne } = await service
    .from('comments')
    .select('parent_comment_id')
    .eq('id', id)
    .maybeSingle();

  const { error } = await service.from('comments').delete().eq('id', id);
  if (error) return { mode: 'efface', parentEfface: null, error };

  let parentEfface: string | null = null;
  const parentId = (ligne as { parent_comment_id: string | null } | null)?.parent_comment_id;
  if (parentId) {
    const { data: parent } = await service
      .from('comments')
      .select('user_id')
      .eq('id', parentId)
      .maybeSingle();
    if ((parent as { user_id: string } | null)?.user_id === AUTEUR_SUPPRIME) {
      const reste = await nombreDeReponses(service, parentId);
      if (!reste.error && reste.nombre === 0) {
        const { error: erreurParent } = await service.from('comments').delete().eq('id', parentId);
        if (!erreurParent) parentEfface = parentId;
      }
    }
  }

  return { mode: 'efface', parentEfface, error: null };
}

/**
 * Les commentaires d'un compte qu'on supprime, un par un. Effacés en bloc,
 * ceux qui avaient des réponses emportaient en cascade celles des autres
 * lecteurs. Ceux-là sont vidés : il n'en reste ni nom ni texte. Une erreur
 * n'arrête pas les suivants ; la première est renvoyée.
 */
export async function retirerCommentairesDuCompte(
  service: SupabaseClient,
  userId: string,
): Promise<{ error: unknown }> {
  const { data, error } = await service.from('comments').select('id').eq('user_id', userId);
  if (error) return { error };
  let premiere: unknown = null;
  for (const { id } of (data ?? []) as { id: string }[]) {
    const resultat = await supprimerCommentaire(service, id);
    if (resultat.error && !premiere) premiere = resultat.error;
  }
  return { error: premiere };
}
