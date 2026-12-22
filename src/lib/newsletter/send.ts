import * as Sentry from '@sentry/nextjs';
import { createServiceClient } from '@/lib/supabase';
import { renderPremiumBriefingHtml, renderPremiumBriefingText } from '@/emails/render';
import { SITE_URL } from '@/lib/config';
import { ceQuiManque, type NewsletterIssueRow } from '@/lib/newsletter/issues';
import { recoitLaNewsletter } from '@/lib/newsletter/subscribers';
import { normalizeEmail } from '@/lib/validation';
import { ADRESSE_CONTACT, EXPEDITEUR } from '@/lib/emails/expediteur';
import { apiResend, ErreurResend, type ApiResend } from '@/lib/newsletter/resend-api';
import { ListeNonConforme, preparerListes, REPERE_JETON, VERSIONS, type Destinataire, type Version } from '@/lib/newsletter/liste-resend';

/**
 * Envoi d'un numéro du Relevé NFI à ses abonnés, par les envois groupés
 * (Broadcasts) de Resend : gratuits jusqu'à 1 000 contacts, et comptés à part
 * des 100 mails par jour du site (20/12/2026).
 *
 * Un numéro part en deux envois : la version complète aux membres NFI+, la
 * version coupée aux lecteurs gratuits. L'ordre protège du double envoi :
 *
 *  1. le numéro est pris par une seule demande à la fois (status = sending) ;
 *  2. la liste de Resend est remise à l'identique de la nôtre, puis relue ;
 *  3. les deux envois sont créés en brouillon, et leur identifiant est noté
 *     dans la base AVANT le départ ;
 *  4. ils partent l'un après l'autre. Resend n'envoie jamais deux fois le même.
 *
 * Si tout s'arrête avant le premier départ, le numéro redevient un brouillon.
 * S'arrête-t-il entre les deux, il reste « sending » et se reprend : Resend dit
 * ce qui est déjà parti, et seule la partie manquante part.
 */

/** Temps donné à la préparation : la route peut durer 300 secondes chez Vercel. */
const DUREE_MAX_MS = 240_000;
/** Plus vieux que ça, un envoi « en cours » a été coupé : aucune route ne dure aussi longtemps. */
const VERROU_MS = 10 * 60_000;

const COLONNE: Record<Version, 'envoi_premium_id' | 'envoi_free_id'> = {
  premium: 'envoi_premium_id',
  free: 'envoi_free_id',
};
const NOM_VERSION: Record<Version, string> = { premium: 'version complète', free: 'version gratuite' };
const LIEN_DESABONNEMENT = `${SITE_URL}/api/newsletter/unsubscribe?token=${REPERE_JETON}`;

type ClientService = NonNullable<ReturnType<typeof createServiceClient>>;

export interface ResultatEnvoi {
  recipientsCount: number;
  /** Adresses que Resend n'a pas acceptées. */
  refuses: number;
  /** Le numéro était déjà parti : rien n'a été envoyé cette fois. */
  dejaEnvoye: boolean;
}

/** Un envoi qui n'a pas abouti, avec une phrase que l'admin peut lire telle quelle. */
export class EchecEnvoi extends Error {
  constructor(
    message: string,
    readonly statut: number,
  ) {
    super(message);
    this.name = 'EchecEnvoi';
  }
}

/**
 * Toutes les lignes d'une table, page par page : l'API de Supabase en rend
 * 1 000 au plus par demande, sans le signaler. Une erreur de lecture arrête
 * tout : une liste vide ou coupée passerait pour un envoi réussi.
 */
async function toutLire<T extends { id: string }>(
  quoi: string,
  page: (apres: string | null) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T[]> {
  const tout: T[] = [];
  for (let apres: string | null = null; ; ) {
    const { data, error } = await page(apres);
    if (error || !Array.isArray(data)) throw new Error(`Lecture impossible (${quoi}) : ${error?.message ?? 'réponse vide'}`);
    const lignes = data as T[];
    const derniere = lignes.at(-1);
    if (!derniere) return tout;
    tout.push(...lignes);
    apres = derniere.id;
  }
}

/** Les abonnés actifs, rangés par version du numéro. */
export async function resolveRecipients(): Promise<Record<Version, Destinataire[]>> {
  const supabase = createServiceClient();
  if (!supabase) throw new Error('Supabase service client unavailable');

  const inscrits = await toutLire<Destinataire & { user_id: string | null; source: string | null }>('abonnés', (apres) => {
    const q = supabase
      .from('newsletter_subscribers')
      .select('id, email, unsubscribe_token, user_id, source')
      .eq('status', 'active')
      .order('id', { ascending: true })
      .limit(1000);
    return apres ? q.gt('id', apres) : q;
  });

  // La version complète va aux comptes NFI+ et admin : la ligne rattachée à un
  // tel compte, ou l'adresse d'un tel compte (07/12/2026). Avant, seul le
  // rattachement comptait : un membre inscrit avec un formulaire avant d'avoir
  // son compte recevait la version coupée.
  const comptes = await toutLire<{ id: string; email: string | null }>('comptes NFI+', (apres) => {
    const q = supabase
      .from('user_profiles')
      .select('id, email')
      .in('role', ['premium', 'admin'])
      .order('id', { ascending: true })
      .limit(1000);
    return apres ? q.gt('id', apres) : q;
  });
  const idsPremium = new Set(comptes.map((c) => c.id));
  const adressesPremium = new Set(comptes.flatMap((c) => (c.email ? [normalizeEmail(c.email)] : [])));

  const listes: Record<Version, Destinataire[]> = { premium: [], free: [] };
  for (const { id, email, unsubscribe_token, user_id, source } of inscrits) {
    // La liste d'attente ne reçoit pas la newsletter (promesse de la page d'attente).
    if (!recoitLaNewsletter(source)) continue;
    const membre = (!!user_id && idsPremium.has(user_id)) || adressesPremium.has(normalizeEmail(email));
    listes[membre ? 'premium' : 'free'].push({ id, email, unsubscribe_token });
  }
  return listes;
}

/** Prend le numéro pour cette demande seulement, ou dit pourquoi c'est impossible. */
async function prendreLeNumero(supabase: ClientService, issueId: string): Promise<NewsletterIssueRow | { dejaEnvoye: number }> {
  const { data: lu, error: erreurLecture } = await supabase.from('newsletter_issues').select('*').eq('id', issueId).maybeSingle();
  if (erreurLecture) throw new EchecEnvoi('La base de données ne répond pas. Rien n’est parti.', 503);
  if (!lu) throw new EchecEnvoi('Ce numéro n’existe plus.', 404);
  const numero = lu as NewsletterIssueRow;
  if (numero.status === 'sent') return { dejaEnvoye: numero.recipients_count };
  if (numero.status === 'cancelled') throw new EchecEnvoi('Ce numéro est annulé. Rien n’est parti.', 409);
  const manque = ceQuiManque(numero);
  if (manque) throw new EchecEnvoi(`Il manque ${manque}. Rien n’est parti.`, 422);

  const maintenant = Date.now();
  const prendre = () =>
    supabase
      .from('newsletter_issues')
      .update({ status: 'sending', envoi_debut_at: new Date(maintenant).toISOString(), envoi_erreur: null })
      .eq('id', issueId);
  // Un numéro prêt, un envoi interrompu, ou un envoi coupé sans avoir pu le dire.
  const essais = [
    () => prendre().in('status', ['draft', 'scheduled']),
    () => prendre().eq('status', 'sending').is('envoi_debut_at', null),
    () => prendre().eq('status', 'sending').lt('envoi_debut_at', new Date(maintenant - VERROU_MS).toISOString()),
  ];
  for (const essai of essais) {
    const { data, error } = await essai().select('*').maybeSingle();
    if (error) throw new EchecEnvoi('La base de données ne répond pas. Rien n’est parti.', 503);
    if (data) return data as NewsletterIssueRow;
  }
  throw new EchecEnvoi('Cet envoi est déjà en cours. Attendez quelques minutes, puis rechargez la page.', 409);
}

/** Où en est un envoi chez Resend. */
async function etatEnvoi(api: ApiResend, id: string): Promise<'parti' | 'brouillon' | 'absent'> {
  try {
    const { status } = await api.appeler('broadcasts.get', (r, o) => r.broadcasts.get(id, o));
    return status === 'draft' ? 'brouillon' : 'parti';
  } catch (err) {
    if (err instanceof ErreurResend && err.statut === 404) return 'absent';
    throw err;
  }
}

async function creerBrouillon(api: ApiResend, issue: NewsletterIssueRow, version: Version, segmentId: string): Promise<string> {
  const html = await renderPremiumBriefingHtml({
    issue: issue.content,
    siteUrl: SITE_URL,
    managePreferencesUrl: `${SITE_URL}/compte/preferences-newsletter`,
    unsubscribeUrl: LIEN_DESABONNEMENT,
    socials: {
      instagram: 'https://instagram.com/nfireport',
      facebook: 'https://www.facebook.com/nfireport',
      tiktok: 'https://tiktok.com/@nfireport',
    },
    audience: version,
  });
  if (!html.includes(REPERE_JETON)) throw new ListeNonConforme('Le lien de désabonnement manque dans le mail.');
  // Le texte brut compte pour les filtres anti-indésirables et les messageries
  // sans HTML. Coupé comme le HTML pour les lecteurs gratuits.
  const text = renderPremiumBriefingText(issue.content, SITE_URL, version, LIEN_DESABONNEMENT);
  const { id } = await api.appeler('broadcasts.create', (r, o) => r.broadcasts.create({
    name: `Relevé NFI n° ${issue.number}, ${NOM_VERSION[version]}`,
    segmentId,
    from: EXPEDITEUR,
    replyTo: ADRESSE_CONTACT,
    subject: issue.subject,
    html,
    text,
  }, o));
  return id;
}

/**
 * Fait partir un envoi. Après un refus ou une réponse perdue, c'est Resend qui
 * dit s'il est parti : une reprise redemande le départ d'un envoi dont le
 * premier départ a pu aboutir, et Resend refuse alors le second.
 */
async function partir(api: ApiResend, id: string): Promise<void> {
  try {
    await api.appeler('broadcasts.send', (r, o) => r.broadcasts.send(id, undefined, o), { sansReprise: true });
  } catch (err) {
    if (!(err instanceof ErreurResend)) throw err;
    for (let essai = 0; essai < (err.incertaine ? 3 : 1); essai++) {
      if (err.incertaine) await api.horloge.attendre(2_000);
      // Une lecture ratée ne remplace pas l'erreur du départ, qui seule dit
      // si la demande a pu aboutir.
      if ((await etatEnvoi(api, id).catch(() => null)) === 'parti') return;
    }
    throw err;
  }
}

/** La cause d'un échec, dite pour l'admin. Le détail technique part chez Sentry. */
function causeEnClair(err: unknown): string {
  if (err instanceof ListeNonConforme) return err.message;
  if (err instanceof ErreurResend) {
    if (err.incertaine) return 'Resend ne répond pas.';
    if (err.statut === 403) return 'Resend refuse la demande : la liste dépasse peut-être les 1 000 contacts de son offre gratuite.';
    return `Resend refuse la demande (${err.operation}, ${err.code}).`;
  }
  return 'Le site a rencontré une erreur pendant la préparation.';
}

/**
 * Envoie un numéro à toute son audience. Déjà parti : ne fait rien. Lève une
 * EchecEnvoi, qui dit si quelque chose est parti.
 */
export async function sendNewsletterIssue(issueId: string, api: ApiResend | null = apiResend()): Promise<ResultatEnvoi> {
  const supabase = createServiceClient();
  if (!supabase || !api) throw new EchecEnvoi('L’envoi n’est pas réglé sur ce serveur. Rien n’est parti.', 503);

  const pris = await prendreLeNumero(supabase, issueId);
  if ('dejaEnvoye' in pris) return { recipientsCount: pris.dejaEnvoye, refuses: 0, dejaEnvoye: true };
  const issue = pris;

  const ecrire = async (valeurs: Record<string, unknown>) => {
    const { error } = await supabase.from('newsletter_issues').update(valeurs).eq('id', issueId);
    if (error) throw new Error(`Numéro non mis à jour : ${error.message}`);
  };
  const fin = api.horloge.maintenant() + DUREE_MAX_MS;
  const brouillons = new Map<Version, string>();
  // Vrai dès qu'une version est partie, ou a pu partir : le numéro ne redevient
  // alors jamais un brouillon. Un envoi déjà noté compte, tant que Resend n'a
  // pas dit ce qu'il est devenu.
  let parti = VERSIONS.some((v) => issue[COLONNE[v]]);

  try {
    const abonnes = await resolveRecipients();
    const versions = VERSIONS.filter((v) => issue.audience === 'all' || issue.audience === v);

    // Reprise d'un envoi interrompu : ce qui est parti ne repart pas.
    const parties = new Set<Version>();
    for (const v of VERSIONS) {
      const id = issue[COLONNE[v]];
      if (!id) continue;
      const etat = await etatEnvoi(api, id);
      if (etat === 'parti') parties.add(v);
      if (etat === 'brouillon') brouillons.set(v, id);
    }
    // Resend vient de dire ce que chaque envoi noté est devenu : seuls ceux
    // qu'il dit partis comptent désormais.
    parti = parties.size > 0;

    const restantes = versions.filter((v) => !parties.has(v) && abonnes[v].length > 0);
    if (!parti && !restantes.length) throw new ListeNonConforme('Aucun abonné ne correspond à l’audience choisie.');

    // Pour une version partie lors d'un essai précédent, le nombre est celui des
    // abonnés d'aujourd'hui : une estimation, que les avis de Resend (reçus,
    // ouverts) remplacent dans les statistiques du numéro.
    let destinataires = [...parties].reduce((n, v) => n + abonnes[v].length, 0);
    let refuses = 0;
    if (restantes.length) {
      const listes = await preparerListes(api, abonnes, fin);
      refuses = listes.refuses;
      for (const v of restantes) {
        // Un envoi déjà noté resert tel quel, jamais effacé pour un neuf : son
        // départ a pu être demandé, et Resend ne fait jamais partir deux fois
        // le même envoi. Son contenu est le bon : un numéro en cours d'envoi
        // ne se modifie plus (updateIssue).
        if (!brouillons.has(v)) {
          const id = await creerBrouillon(api, issue, v, listes.segments[v]);
          brouillons.set(v, id);
          await ecrire({ [COLONNE[v]]: id });
        }
        destinataires += listes.prets[v];
      }
      if (api.horloge.maintenant() > fin) throw new ListeNonConforme('La préparation a pris trop de temps.');

      for (const v of restantes) {
        const avant = parti;
        parti = true;
        try {
          await partir(api, brouillons.get(v)!);
        } catch (err) {
          // Un refus net : celui-ci n'est pas parti.
          if (err instanceof ErreurResend && !err.incertaine) parti = avant;
          throw err;
        }
        brouillons.delete(v);
      }
    }

    await ecrire({
      status: 'sent',
      sent_at: new Date().toISOString(),
      recipients_count: destinataires,
      envoi_debut_at: null,
      envoi_erreur: null,
    });
    if (destinataires >= 900) {
      Sentry.captureMessage('Relevé NFI : la liste approche des 1 000 contacts gratuits de Resend', {
        level: 'warning',
        tags: { context: 'newsletter-envoi' },
        extra: { destinataires },
      });
    }
    return { recipientsCount: destinataires, refuses, dejaEnvoye: false };
  } catch (err) {
    // Rien n'est parti : les brouillons s'effacent chez Resend. Un brouillon qui
    // refuse de s'effacer a pu partir (Resend n'efface jamais un envoi parti) :
    // il reste noté, et le numéro attend une reprise au lieu de redevenir un
    // brouillon qui repartirait par un envoi neuf.
    if (!parti) {
      for (const id of brouillons.values()) {
        try {
          await api.appeler('broadcasts.remove', (r, o) => r.broadcasts.remove(id, o));
        } catch (refus) {
          if (!(refus instanceof ErreurResend && refus.statut === 404)) parti = true;
        }
      }
    }
    Sentry.captureException(err, { tags: { context: 'newsletter-envoi' }, extra: { issueId, numero: issue.number, parti } });
    const cause = causeEnClair(err);
    const message = parti
      ? `${cause} Une partie du numéro a pu partir : reprenez l’envoi, seul ce qui manque partira.`
      : `${cause} Rien n’est parti.`;
    try {
      await ecrire(parti
        ? { envoi_debut_at: null, envoi_erreur: message }
        : { status: 'draft', envoi_debut_at: null, envoi_erreur: message, envoi_premium_id: null, envoi_free_id: null });
    } catch (suite) {
      Sentry.captureException(suite, { tags: { context: 'newsletter-envoi-remise' }, extra: { issueId, parti } });
    }
    throw new EchecEnvoi(message, 502);
  }
}
