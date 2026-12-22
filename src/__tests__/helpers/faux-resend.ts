/**
 * Une fausse API de Resend, branchée à la place de `fetch` : la vraie
 * bibliothèque lui parle, rien ne part sur Internet. Elle suit la
 * documentation de Resend relevée le 20/12/2026 (segments, propriétés,
 * contacts, imports en CSV, envois groupés), avec les limites de l'offre
 * gratuite.
 */
interface Contact {
  id: string;
  email: string;
  unsubscribed: boolean;
  segments: Set<string>;
  proprietes: Record<string, string>;
}

interface Envoi {
  id: string;
  name: string;
  segment_id: string;
  from: string;
  reply_to: string;
  subject: string;
  html: string;
  text: string;
  status: 'draft' | 'queued';
}

export interface Livraison {
  envoi: string;
  nom: string;
  email: string;
  html: string;
  text: string;
}

type Panne = { statut: number; name: string; message?: string; entetes?: Record<string, string> } | 'coupure';

const CONTACTS_MAX = 1000;
const SEGMENTS_MAX = 3;

export class FauxResend {
  segments: { id: string; name: string }[] = [];
  proprietes: { id: string; key: string; type: string }[] = [];
  contacts: Contact[] = [];
  envois: Envoi[] = [];
  livraisons: Livraison[] = [];
  /** Les demandes reçues, dans l'ordre : « POST /broadcasts ». */
  journal: string[] = [];
  /** Adresses que l'import refuse. */
  refusees = new Set<string>();
  /** État rendu pour un import : « completed » après ce nombre de regards. */
  regardsAvantFin = 1;
  importEchoue = false;
  /** Fait échouer une demande AVANT (elle n'a pas d'effet) ou APRÈS (elle a eu lieu, la réponse se perd). */
  panne: (demande: string) => { quand: 'avant' | 'apres'; quoi: Panne } | null | void = () => null;

  private imports = new Map<string, number>();
  private compteur = 0;

  constructor() {
    this.creerSegment('General');
  }

  private id(): string {
    return `00000000-0000-4000-a000-${String(++this.compteur).padStart(12, '0')}`;
  }

  creerSegment(name: string): string {
    const id = this.id();
    this.segments.push({ id, name });
    return id;
  }

  /** Un contact déjà là avant l'envoi. */
  poserContact(email: string, segment: string | null, unsubscribed = false): Contact {
    const c: Contact = { id: this.id(), email, unsubscribed, segments: new Set(segment ? [segment] : []), proprietes: {} };
    this.contacts.push(c);
    return c;
  }

  /**
   * Fait partir un envoi encore brouillon, comme Resend le fait d'un départ
   * demandé : sert aussi à imiter un départ accepté en silence, qui aboutit
   * plus tard.
   */
  faireParti(id: string): void {
    const envoi = this.envois.find((e) => e.id === id);
    if (!envoi || envoi.status !== 'draft') return;
    envoi.status = 'queued';
    for (const x of this.contacts.filter((y) => y.segments.has(envoi.segment_id) && !y.unsubscribed)) {
      const remplir = (s: string) => s.replace(/\{\{\{contact\.(\w+)\|(\w*)\}\}\}/g, (_m, cle: string, sinon: string) => x.proprietes[cle] ?? sinon);
      this.livraisons.push({ envoi: envoi.id, nom: envoi.name, email: x.email, html: remplir(envoi.html), text: remplir(envoi.text) });
    }
  }

  segment(nom: RegExp): string {
    return this.segments.find((s) => nom.test(s.name))!.id;
  }

  dansLeSegment(nom: RegExp): string[] {
    const s = this.segments.find((x) => nom.test(x.name));
    return s ? this.contacts.filter((c) => c.segments.has(s.id)).map((c) => c.email).sort() : [];
  }

  nombreDe(demande: RegExp): number {
    return this.journal.filter((l) => demande.test(l)).length;
  }

  fetch = async (adresse: string | URL | Request, options: RequestInit = {}): Promise<Response> => {
    const url = new URL(String(adresse));
    const demande = `${options.method ?? 'GET'} ${decodeURIComponent(url.pathname)}`;
    this.journal.push(demande);
    const panne = this.panne(demande);
    const rater = (quoi: Panne): Response => {
      if (quoi === 'coupure') throw new TypeError('fetch failed');
      return new Response(JSON.stringify({ statusCode: quoi.statut, name: quoi.name, message: quoi.message ?? 'refusé' }), { status: quoi.statut, headers: quoi.entetes });
    };
    if (panne?.quand === 'avant') return rater(panne.quoi);
    const reponse = await this.repondre(options.method ?? 'GET', decodeURIComponent(url.pathname), url.searchParams, options.body);
    return panne ? rater(panne.quoi) : reponse;
  };

  private ok = (corps: unknown) => new Response(JSON.stringify(corps), { status: 200 });
  private refus = (statut: number, name: string, message = 'refusé') =>
    new Response(JSON.stringify({ statusCode: statut, name, message }), { status: statut });

  private page<T extends { id: string }>(tout: T[], params: URLSearchParams) {
    const limite = Number(params.get('limit') ?? 20);
    const apres = params.get('after');
    const debut = apres ? tout.findIndex((x) => x.id === apres) + 1 : 0;
    const data = tout.slice(debut, debut + limite);
    return this.ok({ object: 'list', data, has_more: debut + limite < tout.length });
  }

  private async repondre(methode: string, chemin: string, params: URLSearchParams, corps: BodyInit | null | undefined): Promise<Response> {
    const json = () => JSON.parse(String(corps)) as Record<string, string>;
    const [, racine, a, b, c] = chemin.split('/');

    if (racine === 'segments' && !a) {
      if (methode === 'GET') return this.page(this.segments, params);
      if (this.segments.length >= SEGMENTS_MAX) return this.refus(403, 'validation_error', 'segment limit reached');
      const { name } = json();
      return this.ok({ object: 'segment', id: this.creerSegment(name!), name });
    }
    if (racine === 'segments' && b === 'contacts') {
      const liste = this.contacts.filter((x) => x.segments.has(a!)).map(({ id, email, unsubscribed }) => ({ id, email, unsubscribed }));
      return this.page(liste, params);
    }
    if (racine === 'contact-properties') {
      if (methode === 'GET') return this.page(this.proprietes, params);
      const { key, type } = json();
      const propriete = { id: this.id(), key: key!, type: type! };
      this.proprietes.push(propriete);
      return this.ok({ object: 'contact_property', id: propriete.id });
    }
    if (racine === 'contacts' && a === 'imports') {
      if (methode === 'POST') return this.importer(corps as FormData);
      const reste = this.imports.get(b!);
      if (reste === undefined) return this.refus(404, 'not_found');
      this.imports.set(b!, reste - 1);
      const status = reste > 1 ? 'in_progress' : this.importEchoue ? 'failed' : 'completed';
      return this.ok({ object: 'contact_import', id: b, status, counts: {} });
    }
    if (racine === 'contacts' && methode === 'DELETE') {
      const i = this.contacts.findIndex((x) => x.id === a || x.email === a);
      if (i < 0) return this.refus(404, 'not_found', `Contact not found: ${a}`);
      if (b === 'segments') this.contacts[i]!.segments.delete(c!);
      else this.contacts.splice(i, 1);
      return this.ok({ id: a, deleted: true });
    }
    if (racine === 'broadcasts' && !a) {
      const envoi = { id: this.id(), status: 'draft', ...json() } as unknown as Envoi;
      if (!this.segments.some((s) => s.id === envoi.segment_id)) return this.refus(422, 'validation_error');
      this.envois.push(envoi);
      return this.ok({ id: envoi.id });
    }
    if (racine === 'broadcasts') {
      const envoi = this.envois.find((e) => e.id === a);
      if (!envoi) return this.refus(404, 'not_found');
      if (b === 'send') {
        if (envoi.status !== 'draft') return this.refus(422, 'validation_error', 'already sent');
        this.faireParti(envoi.id);
        return this.ok({ id: envoi.id });
      }
      if (methode === 'DELETE') {
        if (envoi.status !== 'draft') return this.refus(403, 'validation_error');
        this.envois = this.envois.filter((e) => e !== envoi);
        return this.ok({ id: envoi.id, deleted: true });
      }
      return this.ok({ object: 'broadcast', ...envoi });
    }
    throw new Error(`demande non prévue : ${methode} ${chemin}`);
  }

  private async importer(formulaire: FormData): Promise<Response> {
    const carte = JSON.parse(String(formulaire.get('column_map'))) as { email: string; properties: Record<string, { column: string }> };
    const segments = JSON.parse(String(formulaire.get('segments'))) as { id: string }[];
    const [entete, ...lignes] = (await (formulaire.get('file') as Blob).text()).split('\n').map((l) =>
      l.split(',').map((v) => v.replace(/^"|"$/g, '').replace(/""/g, '"')));
    const colonne = (nom: string) => entete!.indexOf(nom);
    for (const ligne of lignes) {
      const email = ligne[colonne(carte.email)]!;
      if (this.refusees.has(email)) continue;
      let contact = this.contacts.find((x) => x.email === email);
      if (!contact) {
        if (this.contacts.length >= CONTACTS_MAX) return this.refus(403, 'validation_error', 'contact limit reached');
        contact = this.poserContact(email, null);
      }
      for (const s of segments) contact.segments.add(s.id);
      for (const [cle, { column }] of Object.entries(carte.properties)) contact.proprietes[cle] = ligne[colonne(column)]!;
    }
    const id = this.id();
    this.imports.set(id, this.regardsAvantFin);
    return this.ok({ object: 'contact_import', id });
  }
}
