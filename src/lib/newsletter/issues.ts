import { createServiceClient } from '@/lib/supabase';
import type { NewsletterIssue } from '@/emails/types';
import { premierDuMois } from '@/lib/typographie-fr';
import { estUnLundi } from '@/emails/brief/jour';
import { briefVide } from '@/emails/brief/types';

export type NewsletterAudience = 'premium' | 'all' | 'free';
export type NewsletterStatus = 'draft' | 'scheduled' | 'sending' | 'sent' | 'cancelled';

export interface NewsletterIssueRow {
  id: string;
  number: number;
  slug: string;
  subject: string;
  preheader: string | null;
  audience: NewsletterAudience;
  content: NewsletterIssue;
  status: NewsletterStatus;
  scheduled_at: string | null;
  sent_at: string | null;
  recipients_count: number;
  delivered_count: number;
  opened_count: number;
  clicked_count: number;
  bounced_count: number;
  unsubscribed_count: number;
  /** Les deux envois du numéro chez Resend, notés avant leur départ (migration 00047). */
  envoi_premium_id: string | null;
  envoi_free_id: string | null;
  /** Début de l'envoi en cours. Vide avec status = sending : envoi interrompu, à reprendre. */
  envoi_debut_at: string | null;
  /** Pourquoi le dernier essai d'envoi a échoué. */
  envoi_erreur: string | null;
  created_at: string;
  updated_at: string;
}

const SUJET_PAR_DEFAUT = 'Nouveau numéro';

function nextMondayLabel(): string {
  const d = new Date();
  const day = d.getDay(); // 0=Sun, 1=Mon, ... 6=Sat
  const diff = day === 1 ? 7 : (8 - day) % 7 || 7; // jours jusqu'au prochain lundi (jamais aujourd'hui)
  d.setDate(d.getDate() + diff);
  return premierDuMois(d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
}

function nextNextMondayShort(): string {
  const d = new Date();
  const day = d.getDay();
  const diff = day === 1 ? 14 : ((8 - day) % 7 || 7) + 7;
  d.setDate(d.getDate() + diff);
  return premierDuMois(d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })) + ' · 7h GMT';
}

export function emptyContent(slug: string, number: number): NewsletterIssue {
  return {
    number,
    slug,
    subject: '',
    preheader: '',
    issueDateLabel: nextMondayLabel().replace(/^./, (c) => c.toUpperCase()),
    readTimeMinutes: 5,
    editionType: 'standard',
    intro: { heading: '', paragraph: '', summary: [] },
    market: { rows: [], autoSync: true },
    headlines: [],
    nextIssueLabel: nextNextMondayShort().replace(/^./, (c) => c.toUpperCase()),
    // Depuis le 14/12/2026, un nouveau numéro est un Relevé NFI (nommé Brief NFI jusqu'au 19/12).
    brief: briefVide(),
  };
}

/**
 * Slug auto-généré court à partir du numéro et du sujet.
 * Convention : `001-or-brvm`, lowercase, sans accent.
 */
export function autoSlug(number: number, subject: string): string {
  const padded = String(number).padStart(3, '0');
  const tail = subject
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .split('-')
    .filter(Boolean)
    .slice(0, 4)
    .join('-');
  return tail ? `${padded}-${tail}` : padded;
}

export async function createDraft(input: {
  audience?: NewsletterAudience;
  subject?: string;
}): Promise<NewsletterIssueRow> {
  const supabase = createServiceClient();
  if (!supabase) throw new Error('Supabase service client unavailable');

  const subject = input.subject?.trim() || SUJET_PAR_DEFAUT;

  // Predict next number to seed slug + content. Final number assigned by DB trigger.
  const { data: maxRow } = await supabase
    .from('newsletter_issues')
    .select('number')
    .order('number', { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextNumber = (maxRow?.number ?? 0) + 1;
  const slug = autoSlug(nextNumber, subject);
  const content = emptyContent(slug, nextNumber);

  const { data, error } = await supabase
    .from('newsletter_issues')
    .insert({
      slug,
      subject,
      audience: input.audience ?? 'all',
      content: content as unknown as Record<string, unknown>,
      status: 'draft',
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`Failed to create draft: ${error?.message ?? 'unknown'}`);
  }

  return rowToTyped(data);
}

export async function getIssue(id: string): Promise<NewsletterIssueRow | null> {
  const supabase = createServiceClient();
  if (!supabase) throw new Error('Supabase service client unavailable');

  const { data, error } = await supabase
    .from('newsletter_issues')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error(`Failed to fetch issue: ${error.message}`);
  if (!data) return null;
  return rowToTyped(data);
}

export interface UpdateIssueInput {
  subject?: string;
  preheader?: string | null;
  audience?: NewsletterAudience;
  content?: NewsletterIssue;
  status?: NewsletterStatus;
  scheduled_at?: string | null;
  slug?: string;
}

/** Le numéro est parti, ou en train de partir : seul l'envoi change encore son statut. */
export class NumeroParti extends Error {
  constructor() {
    super('Ce numéro est déjà parti, ou en train de partir. Rechargez la page.');
    this.name = 'NumeroParti';
  }
}

export async function updateIssue(
  id: string,
  input: UpdateIssueInput,
): Promise<NewsletterIssueRow> {
  const supabase = createServiceClient();
  if (!supabase) throw new Error('Supabase service client unavailable');

  const patch: Record<string, unknown> = {};
  if (input.subject !== undefined) patch.subject = input.subject;
  if (input.preheader !== undefined) patch.preheader = input.preheader;
  if (input.audience !== undefined) patch.audience = input.audience;
  if (input.content !== undefined) patch.content = input.content;
  if (input.status !== undefined) patch.status = input.status;
  if (input.scheduled_at !== undefined) patch.scheduled_at = input.scheduled_at;
  if (input.slug !== undefined) patch.slug = input.slug;

  // Un numéro parti, ou en train de partir, ne se modifie plus : remis en
  // brouillon, il partirait deux fois (20/12/2026) ; retouché pendant l'envoi,
  // il ne serait plus celui que les lecteurs ont reçu (23/12/2026). La
  // condition est dans la même demande que l'écriture : un envoi qui démarre
  // au même moment ne passe pas entre les deux.
  const { data, error } = await supabase
    .from('newsletter_issues')
    .update(patch)
    .eq('id', id)
    .in('status', ['draft', 'scheduled', 'cancelled'])
    .select('*')
    .maybeSingle();

  if (error) throw new Error(`Failed to update issue: ${error.message}`);
  if (!data) {
    const { data: existe, error: lecture } = await supabase.from('newsletter_issues').select('id').eq('id', id).maybeSingle();
    if (lecture) throw new Error(`Failed to update issue: ${lecture.message}`);
    throw existe ? new NumeroParti() : new Error('Failed to update issue: not found');
  }
  return rowToTyped(data);
}

/** Ce qui manque à un numéro pour partir, ou null. Un envoi ne se rattrape pas. */
export function ceQuiManque(issue: Pick<NewsletterIssueRow, 'subject' | 'content'>): string | null {
  const objet = issue.subject.trim();
  if (!objet || objet === SUJET_PAR_DEFAUT) return 'l’objet du mail';
  const { brief } = issue.content;
  if (!brief) return null;
  // Le numéro du lundi s'ouvre sur la citation (choix du propriétaire du 01/01/2027).
  if (estUnLundi(issue.content.issueDateLabel ?? '') && !brief.citation.texte.trim()) return 'la citation du lundi';
  if (!brief.info.titre.trim()) return 'le titre de l’info de la semaine';
  return null;
}

// La suppression d'un numéro passe par la corbeille (mettreALaCorbeille dans
// la route DELETE) : il n'y a volontairement pas de deleteIssue ici, qui
// effacerait sans copie.

export async function listIssues(filter?: {
  status?: NewsletterStatus | NewsletterStatus[];
  limit?: number;
}): Promise<NewsletterIssueRow[]> {
  const supabase = createServiceClient();
  if (!supabase) throw new Error('Supabase service client unavailable');

  let q = supabase.from('newsletter_issues').select('*').order('number', { ascending: false });
  if (filter?.status) {
    if (Array.isArray(filter.status)) q = q.in('status', filter.status);
    else q = q.eq('status', filter.status);
  }
  if (filter?.limit) q = q.limit(filter.limit);

  const { data, error } = await q;
  if (error) throw new Error(`Failed to list issues: ${error.message}`);
  return (data ?? []).map(rowToTyped);
}

interface RawRow {
  id: string;
  number: number;
  slug: string;
  subject: string;
  preheader: string | null;
  audience: string;
  content: unknown;
  status: string;
  scheduled_at: string | null;
  sent_at: string | null;
  recipients_count: number;
  delivered_count: number;
  opened_count: number;
  clicked_count: number;
  bounced_count: number;
  unsubscribed_count: number;
  envoi_premium_id: string | null;
  envoi_free_id: string | null;
  envoi_debut_at: string | null;
  envoi_erreur: string | null;
  created_at: string;
  updated_at: string;
}

function rowToTyped(row: RawRow): NewsletterIssueRow {
  return {
    ...row,
    audience: row.audience as NewsletterAudience,
    status: row.status as NewsletterStatus,
    content: row.content as NewsletterIssue,
  };
}
