/**
 * Inscription à la newsletter depuis le navigateur : le formulaire de l'accueil
 * et la fenêtre qui s'ouvre sur les articles passent tous deux par ici.
 *
 * La route /api/newsletter dit si l'adresse était déjà inscrite (isNew et
 * reactivated à false) : on le dit à la personne au lieu de lui confirmer une
 * inscription qui n'a rien changé. Aucun mail ne part dans ce cas, la route
 * n'envoie le mail de bienvenue qu'à une adresse nouvelle ou revenue.
 */

import { PAS_PRET, turnstileActif } from '@/components/securite/Turnstile';

export type IssueInscription =
  | 'inscrit'
  | 'deja-inscrit'
  | 'adresse-invalide'
  | 'trop-de-tentatives'
  | 'controle-robot'
  | 'controle-pas-pret'
  | 'adresse-bloquee'
  | 'erreur'
  | 'hors-ligne';

export type EchecInscription = Exclude<IssueInscription, 'inscrit' | 'deja-inscrit'>;

/** Ce qu'on affiche quand l'inscription n'a pas pu se faire. */
export const MESSAGES_ECHEC: Record<EchecInscription, string> = {
  'adresse-invalide': 'Cette adresse e-mail n’est pas valide. Vérifiez-la et réessayez.',
  'trop-de-tentatives': 'Trop de tentatives. Réessayez dans un moment.',
  'controle-robot': 'La vérification anti-robots a échoué. Rechargez la page, puis réessayez.',
  // Envoyé avant la fin du contrôle : il suffit d'attendre une seconde, pas de recharger.
  'controle-pas-pret': PAS_PRET,
  // Les mots de « Mon compte » pour la même situation (rebond, plainte).
  'adresse-bloquee': 'L’envoi vers cette adresse ne peut pas être rétabli d’ici. Écrivez-nous à contact@nfireport.com.',
  erreur: 'Un souci est survenu. Réessayez dans un instant.',
  'hors-ligne': 'Vérifiez votre connexion et réessayez.',
};

export const MESSAGE_ADRESSE_DEJA_INSCRITE = 'Cette adresse est déjà inscrite à la newsletter.';

/**
 * Le même message de réussite sur tous les formulaires (07/12/2026). Il nomme
 * la newsletter comme ses mails, « Le Relevé NFI », d'un seul tenant
 * (23/12/2026).
 */
export const MESSAGE_INSCRIPTION_CONFIRMEE = 'Inscription au\u00a0Relevé\u00a0NFI confirmée, merci.';

export function estUnEchec(issue: IssueInscription): issue is EchecInscription {
  return issue !== 'inscrit' && issue !== 'deja-inscrit';
}

export async function inscrireALaNewsletter(
  email: string,
  source: string,
  /** Le jeton de Turnstile, le contrôle anti-robots, quand il est en service. */
  captchaToken?: string | null,
): Promise<IssueInscription> {
  if (turnstileActif && !captchaToken) return 'controle-pas-pret';
  let reponse: Response;
  try {
    reponse = await fetch('/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), source, ...(captchaToken ? { captchaToken } : {}) }),
    });
  } catch {
    return 'hors-ligne';
  }

  if (reponse.status === 400) {
    const corps = (await reponse.json().catch(() => null)) as { code?: unknown } | null;
    return corps?.code === 'captcha' ? 'controle-robot' : 'adresse-invalide';
  }
  if (reponse.status === 429) return 'trop-de-tentatives';
  if (!reponse.ok) return 'erreur';

  const corps = (await reponse.json().catch(() => null)) as
    | { isNew?: unknown; reactivated?: unknown }
    | null;
  // Seule une réponse qui dit clairement « rien de nouveau » vaut « déjà inscrite ».
  return corps?.isNew === false && corps?.reactivated === false ? 'deja-inscrit' : 'inscrit';
}

/** Deux écritures de la même adresse : espaces autour et majuscules ne comptent pas. */
export function memeAdresse(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/**
 * Le lecteur connecté inscrit l'adresse de son compte (07/12/2026) : la route
 * de l'interrupteur de « Mon compte », sur l'adresse confirmée à la création
 * du compte. La session suffit : ni contrôle anti-robots, ni mail de
 * confirmation. Rend null quand la session n'est plus valable : le formulaire
 * passe alors par l'inscription publique.
 */
export async function inscrireLeCompte(): Promise<IssueInscription | null> {
  let reponse: Response;
  try {
    reponse = await fetch('/api/user/newsletter', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recevoir: true }),
    });
  } catch {
    return 'hors-ligne';
  }
  if (reponse.status === 401 || reponse.status === 403) return null;
  if (reponse.status === 429) return 'trop-de-tentatives';
  if (!reponse.ok) return 'erreur';
  const corps = (await reponse.json().catch(() => null)) as { recoit?: unknown; bloquee?: unknown } | null;
  if (corps?.bloquee === true) return 'adresse-bloquee';
  return corps?.recoit === true ? 'inscrit' : 'erreur';
}

/**
 * Un seul chemin pour tous les formulaires : l'adresse du compte connecté
 * passe par le compte, toute autre adresse par l'inscription publique.
 */
export async function inscrire(
  email: string,
  source: string,
  captchaToken: string | null,
  /** L'adresse confirmée du lecteur connecté, préremplie dans le champ (useAdresseDuCompte). */
  adresseCompte: string | null,
): Promise<IssueInscription> {
  if (adresseCompte && memeAdresse(email, adresseCompte)) {
    const issue = await inscrireLeCompte();
    if (issue) return issue;
  }
  return inscrireALaNewsletter(email, source, captchaToken);
}
