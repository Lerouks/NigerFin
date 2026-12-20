import * as Sentry from '@sentry/nextjs';
import { normalizeEmail } from '@/lib/validation';
import { sortirDeLaListe } from '@/lib/newsletter/subscribers';
import { ErreurResend, type ApiResend } from '@/lib/newsletter/resend-api';

/**
 * La liste des destinataires du Relevé NFI chez Resend.
 *
 * Un envoi groupé (Broadcast) part à un segment de contacts gardé chez Resend.
 * Notre base reste la seule vérité : juste avant chaque envoi, les deux
 * segments sont remis à l'identique (arrivées, départs, passages à NFI+ et
 * retours au gratuit), puis relus. Si quelqu'un s'y trouve encore à tort, rien
 * ne part. Les contacts ne portent qu'une adresse et le jeton de son lien de
 * désabonnement.
 */

export type Version = 'premium' | 'free';
export const VERSIONS: readonly Version[] = ['premium', 'free'];

/** Les deux segments, retrouvés par leur nom dans le compte Resend et créés s'ils manquent. */
export const NOMS_SEGMENTS: Record<Version, string> = {
  premium: 'Relevé NFI : membres NFI+',
  free: 'Relevé NFI : lecteurs gratuits',
};

const PROPRIETE_JETON = 'nfi_jeton';
/** Remplacé par Resend, destinataire par destinataire, dans le lien de désabonnement. */
export const REPERE_JETON = `{{{contact.${PROPRIETE_JETON}|inconnu}}}`;

export interface Destinataire {
  id: string;
  email: string;
  unsubscribe_token: string;
}

export interface ListesPretes {
  segments: Record<Version, string>;
  /** Nombre de contacts prêts à recevoir, par version. */
  prets: Record<Version, number>;
  /** Adresses que Resend n'a pas acceptées. */
  refuses: number;
}

interface Contact {
  id: string;
  email: string;
  unsubscribed: boolean;
}

/** Pause entre deux regards sur un travail que Resend fait de son côté. */
const PAUSE_MS = 2_000;
/** La liste relue peut avoir quelques secondes de retard sur l'import. */
const RELECTURES = 6;

/** Au-delà, ce n'est plus quelques départs ou une adresse mal tapée : quelque chose ne va pas. */
const anormal = (nombre: number, total: number) => nombre > 5 && nombre > total * 0.05;

export class ListeNonConforme extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ListeNonConforme';
  }
}

async function assurerSegments(api: ApiResend): Promise<Record<Version, string>> {
  const existants = await api.lister('segments.list', (r, p, o) => r.segments.list(p, o));
  const ids = {} as Record<Version, string>;
  for (const v of VERSIONS) {
    const trouve = existants.find((s) => s.name === NOMS_SEGMENTS[v]);
    ids[v] = trouve?.id ?? (await api.appeler('segments.create', (r, o) => r.segments.create({ name: NOMS_SEGMENTS[v] }, o))).id;
  }
  return ids;
}

async function assurerPropriete(api: ApiResend): Promise<void> {
  const existantes = await api.lister('contactProperties.list', (r, p, o) => r.contactProperties.list(p, o));
  if (existantes.some((p) => p.key === PROPRIETE_JETON)) return;
  await api.appeler('contactProperties.create', (r, o) => r.contactProperties.create({ key: PROPRIETE_JETON, type: 'string' }, o));
}

async function lireSegment(api: ApiResend, segmentId: string): Promise<Contact[]> {
  const contacts = await api.lister('contacts.list', (r, p, o) => r.contacts.list({ ...p, segmentId }, o));
  return contacts.map((c) => ({ id: c.id, email: normalizeEmail(c.email), unsubscribed: c.unsubscribed === true }));
}

/** Retire un contact de Resend. Déjà absent : c'est ce qu'on voulait. */
export async function retirerContact(
  api: ApiResend,
  qui: { id: string } | { email: string },
  options?: { sansReprise?: boolean },
): Promise<void> {
  try {
    await api.appeler('contacts.remove', (r, o) => r.contacts.remove(qui, o), options);
  } catch (err) {
    if (err instanceof ErreurResend && err.statut === 404) return;
    throw err;
  }
}

/** Une cellule de CSV : entre guillemets, les guillemets doublés. */
const cellule = (v: string) => `"${v.replace(/"/g, '""')}"`;

async function importer(api: ApiResend, segmentId: string, destinataires: Destinataire[], fin: number): Promise<void> {
  const csv = ['email,jeton', ...destinataires.map((d) => `${cellule(normalizeEmail(d.email))},${cellule(d.unsubscribe_token)}`)].join('\n');
  const { id } = await api.appeler('contacts.imports.create', (r, o) => r.contacts.imports.create({
    file: new Blob([csv], { type: 'text/csv' }),
    columnMap: { email: 'email', properties: { [PROPRIETE_JETON]: { column: 'jeton', type: 'string' } } },
    onConflict: 'upsert',
    segments: [{ id: segmentId }],
  }, o));
  for (;;) {
    await api.horloge.attendre(PAUSE_MS);
    const { status } = await api.appeler('contacts.imports.get', (r, o) => r.contacts.imports.get(id, o));
    if (status === 'completed') return;
    if (status === 'failed') throw new ListeNonConforme('Resend n’a pas pu enregistrer la liste des abonnés.');
    if (api.horloge.maintenant() > fin) throw new ListeNonConforme('Resend met trop de temps à enregistrer la liste des abonnés.');
  }
}

/**
 * Remet les deux segments à l'identique de notre base, puis les relit. Lève une
 * erreur plutôt que de laisser partir un numéro à une liste qui n'est pas la
 * bonne. `fin` : l'heure limite, en millisecondes.
 */
export async function preparerListes(api: ApiResend, abonnes: Record<Version, Destinataire[]>, fin: number): Promise<ListesPretes> {
  const voulus: Record<Version, Map<string, Destinataire>> = {
    premium: new Map(abonnes.premium.map((d) => [normalizeEmail(d.email), d])),
    free: new Map(abonnes.free.map((d) => [normalizeEmail(d.email), d])),
  };
  const total = voulus.premium.size + voulus.free.size;
  await assurerPropriete(api);
  const segments = await assurerSegments(api);
  const avant = { premium: await lireSegment(api, segments.premium), free: await lireSegment(api, segments.free) };

  // 1. Désabonnés chez Resend (le bouton de Gmail ou de l'iPhone) alors que
  // notre base les croit inscrits : l'avis s'est perdu. Leur choix passe avant
  // tout. Beaucoup d'un coup ne ressemble pas à des lecteurs qui partent : on
  // s'arrête au lieu de vider la base sur une réponse anormale.
  const retires = new Set<string>();
  const partis = VERSIONS.flatMap((v) => avant[v]).filter((c) => c.unsubscribed);
  const aDesabonner = new Set(partis.map((c) => c.email).filter((e) => voulus.premium.has(e) || voulus.free.has(e)));
  if (anormal(aDesabonner.size, total)) {
    throw new ListeNonConforme(`Resend annonce ${aDesabonner.size} désabonnements d’un coup sur ${total} abonnés, ce qui n’est pas normal.`);
  }
  for (const email of aDesabonner) {
    await sortirDeLaListe(email, 'unsubscribed');
    voulus.premium.delete(email);
    voulus.free.delete(email);
  }

  // 2. Les départs, et les changements de version.
  for (const v of VERSIONS) {
    const autre: Version = v === 'premium' ? 'free' : 'premium';
    for (const c of avant[v]) {
      if (voulus[v].has(c.email) || retires.has(c.id)) continue;
      if (voulus[autre].has(c.email)) {
        await api.appeler('contacts.segments.remove', (r, o) => r.contacts.segments.remove({ contactId: c.id, segmentId: segments[v] }, o));
      } else {
        await retirerContact(api, { id: c.id });
        retires.add(c.id);
      }
    }
  }

  // 3. Tous les inscrits, avec leur jeton du moment : un jeton périmé donnerait
  // un lien de désabonnement qui ne marche pas.
  for (const v of VERSIONS) {
    if (voulus[v].size) await importer(api, segments[v], [...voulus[v].values()], fin);
  }

  // 4. La relecture : chaque segment contient tous ses destinataires, et personne d'autre.
  let prets: Record<Version, number> = { premium: 0, free: 0 };
  let intrus = 0;
  for (let essai = 1; ; essai++) {
    const apres = { premium: await lireSegment(api, segments.premium), free: await lireSegment(api, segments.free) };
    const presents = (v: Version) => new Set(apres[v].filter((c) => !c.unsubscribed && voulus[v].has(c.email)).map((c) => c.email)).size;
    prets = { premium: presents('premium'), free: presents('free') };
    intrus = VERSIONS.reduce((n, v) => n + apres[v].filter((c) => !voulus[v].has(c.email)).length, 0);
    const complet = VERSIONS.every((v) => prets[v] === voulus[v].size);
    if ((complet && !intrus) || essai >= RELECTURES || api.horloge.maintenant() > fin) break;
    await api.horloge.attendre(PAUSE_MS);
  }
  if (intrus) throw new ListeNonConforme(`La liste chez Resend contient ${intrus} adresse${intrus > 1 ? 's' : ''} en trop.`);
  const refuses = voulus.premium.size + voulus.free.size - prets.premium - prets.free;
  const versionVide = VERSIONS.some((v) => voulus[v].size > 0 && prets[v] === 0);
  if (versionVide || anormal(refuses, total)) {
    throw new ListeNonConforme(`Resend n’a gardé que ${prets.premium + prets.free} adresses sur ${voulus.premium.size + voulus.free.size}.`);
  }
  if (refuses) {
    Sentry.captureMessage('Relevé NFI : des adresses refusées par Resend', { level: 'warning', tags: { context: 'newsletter-liste' }, extra: { refuses, total } });
  }
  return { segments, prets, refuses };
}
