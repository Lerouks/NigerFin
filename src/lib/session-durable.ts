import { DEFAULT_COOKIE_OPTIONS } from '@supabase/ssr';

/**
 * La connexion tient sur Safari, même sans visite pendant des semaines (29/12/2026).
 *
 * À la connexion, puis à chaque renouvellement du jeton dans une page ouverte,
 * supabase-js écrit la session depuis le navigateur (document.cookie). Safari
 * marque ces cookies « écrits par un script » et les efface, quelle que soit la
 * durée demandée, après trente jours d'utilisation sans un geste sur le site,
 * et dès sept jours pour qui est arrivé par un lien de Facebook ou d'Instagram :
 * ce lecteur devait se reconnecter. Le même cookie renvoyé par le serveur ne
 * porte plus cette marque (lu dans les cookies de Safari, iOS 26.5) et garde sa
 * vraie durée. Le site lit le profil juste après chaque connexion et chaque
 * renouvellement : cette réponse renvoie donc la session telle qu'elle vient
 * d'arriver.
 *
 * Jamais une session plus ancienne : le navigateur a pu la remplacer entre la
 * demande et la réponse, et la renvoyer l'écraserait. Un jeton de moins de cinq
 * minutes n'est pas renouvelé avant près d'une heure. Même raison pour un
 * compte en deux étapes qui n'a pas encore donné son code : sa session va
 * changer, c'est la suivante qui est renvoyée.
 */
const JETON_RECENT_S = 5 * 60;

/** Le cookie de session de Supabase et ses morceaux ; pas celui du code de connexion (« -code-verifier »). */
const COOKIE_DE_SESSION = /^sb-.+-auth-token(?:\.\d+)?$/;

export interface CookieLu {
  name: string;
  value: string;
}

export interface CookieDurable extends CookieLu {
  options: typeof DEFAULT_COOKIE_OPTIONS;
}

/** Ce que le jeton dit de lui-même ; il a déjà été vérifié auprès de Supabase par l'appelant. */
function contenuDuJeton(jeton: string): { iat?: number; aal?: string } | null {
  try {
    return JSON.parse(Buffer.from(jeton.split('.')[1] ?? '', 'base64url').toString('utf8')) as { iat?: number; aal?: string };
  } catch {
    return null;
  }
}

/**
 * Les cookies de session à renvoyer avec leur vraie durée ; aucun si la session
 * n'est pas neuve ou va changer.
 */
export function cookiesDurables({
  cookies,
  jeton,
  deuxEtapes,
  maintenant = Date.now(),
}: {
  cookies: readonly CookieLu[];
  /** Le jeton d'accès de la session vérifiée. */
  jeton: string | undefined;
  /** Le compte a une vérification en deux étapes. */
  deuxEtapes: boolean;
  maintenant?: number;
}): CookieDurable[] {
  const contenu = jeton ? contenuDuJeton(jeton) : null;
  if (typeof contenu?.iat !== 'number') return [];
  if (maintenant / 1000 - contenu.iat > JETON_RECENT_S) return [];
  if (deuxEtapes && contenu.aal !== 'aal2') return [];
  return cookies
    .filter(({ name, value }) => COOKIE_DE_SESSION.test(name) && value !== '')
    .map(({ name, value }) => ({ name, value, options: DEFAULT_COOKIE_OPTIONS }));
}
