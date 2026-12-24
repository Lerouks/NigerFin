import * as Sentry from '@sentry/nextjs';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SITE_URL } from '@/lib/config';
import { sendTransactionalEmail } from '@/lib/email';
import { invoiceEmail } from '@/lib/email-templates';
import { applyOverridesTo } from '@/lib/emails/overrides';
import { dureeFormule } from '@/lib/emails/textes';
import { nomDuLecteur } from '@/lib/paiement/activation';
import { lireToutesLesLignes } from '@/lib/pagination';
import { NFI_GROUP_ISSUER, type InvoiceCustomer, type InvoiceLineItem } from '@/types/invoice';

/**
 * Les factures certifiées de NFI+ (décision du propriétaire du 07/12/2026).
 *
 * Le site ne fabrique aucune facture. Pour chaque vente, l'équipe fait la
 * facture sur e-SECeF (la plateforme de la DGI), télécharge le PDF certifié et
 * le dépose dans l'admin, sur la ligne du paiement. Le site le range dans le
 * compartiment privé « factures », l'attache au compte du lecteur et le lui
 * envoie par mail, PDF joint. Si le mail échoue, la tâche de nuit le renvoie.
 */

const COMPARTIMENT = 'factures';

/** 4 Mo : sous la limite de 4,5 Mo d’une requête sur Vercel (le compartiment en accepte 5). */
export const TAILLE_MAX_PDF = 4 * 1024 * 1024;

/** Un PDF commence toujours par « %PDF- ». */
export function estUnPdf(octets: Uint8Array): boolean {
  return octets.length > 5 && octets[0] === 0x25 && octets[1] === 0x50 && octets[2] === 0x44 && octets[3] === 0x46 && octets[4] === 0x2d;
}

/** Un dépôt refusé, avec la phrase à montrer à l'admin. */
export class DepotRefuse extends Error {
  constructor(message: string, readonly statut = 409) {
    super(message);
    this.name = 'DepotRefuse';
  }
}

interface PaiementACertifier {
  id: string;
  user_id: string | null;
  billing_cycle: string;
  amount: number;
  transaction_number: string;
  reference_ipay: string | null;
  payment_method: string;
  status: string;
  verified_at: string | null;
  subscription_expires_at: string | null;
}

interface ProfilFacture {
  email: string | null;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  civility: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
}

// Un seul nom, sans barre ni point : il ne peut pas désigner un autre dossier.
const SEGMENT_SUR = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Le chemin du PDF : le premier dossier est le compte, comme le veut la règle du compartiment.
 * Le compte est un uuid et la référence vient du serveur (NFI- et 16 signes hexadécimaux) :
 * tout autre format est refusé, pour qu'aucun nom de fichier ne sorte du dossier du compte.
 */
export function cheminFactureCertifiee(userId: string, reference: string): string {
  if (!SEGMENT_SUR.test(userId) || !SEGMENT_SUR.test(reference)) {
    throw new DepotRefuse('La référence de ce paiement n’a pas un format valide : la facture ne peut pas être rangée.');
  }
  return `${userId}/${reference}.pdf`;
}

/**
 * Range le PDF certifié d'un paiement validé et l'envoie au lecteur. Avec
 * remplacer, un PDF déjà déposé (mauvais fichier) est remplacé et renvoyé.
 */
export async function deposerFactureCertifiee(
  service: SupabaseClient,
  { demandeId, pdf, remplacer = false }: { demandeId: string; pdf: Buffer; remplacer?: boolean },
): Promise<{ factureId: string; reference: string; mailEnvoye: boolean; remplacee: boolean }> {
  if (pdf.length > TAILLE_MAX_PDF) throw new DepotRefuse('Le PDF dépasse 4 Mo.', 413);
  if (!estUnPdf(pdf)) throw new DepotRefuse('Ce fichier n’est pas un PDF.', 415);

  const { data: paiement, error } = await service
    .from('payment_requests')
    .select('id, user_id, billing_cycle, amount, transaction_number, reference_ipay, payment_method, status, verified_at, subscription_expires_at')
    .eq('id', demandeId)
    .maybeSingle<PaiementACertifier>();
  if (error) throw error;
  if (!paiement) throw new DepotRefuse('Paiement introuvable.', 404);
  if (paiement.status !== 'verified') throw new DepotRefuse('Ce paiement n’est pas validé : il n’y a rien à certifier.');
  if (!paiement.user_id) throw new DepotRefuse('Le compte de ce paiement a été supprimé : la facture ne peut être rangée dans aucun compte.');

  const { data: existante, error: erreurExistante } = await service
    .from('invoices')
    .select('id, pdf_path')
    .eq('payment_request_id', paiement.id)
    .maybeSingle<{ id: string; pdf_path: string | null }>();
  if (erreurExistante) throw erreurExistante;
  if (existante && !remplacer) throw new DepotRefuse('Une facture certifiée est déjà déposée pour ce paiement.');

  const { data: profil, error: erreurProfil } = await service
    .from('user_profiles')
    .select('email, full_name, first_name, last_name, civility, phone, address, city, country')
    .eq('id', paiement.user_id)
    .maybeSingle<ProfilFacture>();
  if (erreurProfil) throw erreurProfil;
  if (!profil?.email) throw new DepotRefuse('Le compte de ce paiement n’a pas d’adresse mail.');

  const chemin = cheminFactureCertifiee(paiement.user_id, paiement.transaction_number);
  const { error: erreurDepot } = await service.storage.from(COMPARTIMENT).upload(chemin, pdf, {
    contentType: 'application/pdf',
    upsert: true,
  });
  if (erreurDepot) throw erreurDepot;

  let factureId: string;
  if (existante) {
    const { error: erreurMaj } = await service
      .from('invoices')
      .update({ pdf_path: chemin, email_sent_at: null })
      .eq('id', existante.id);
    if (erreurMaj) throw erreurMaj;
    factureId = existante.id;
  } else {
    const formule = `NFI+, ${dureeFormule(paiement.billing_cycle)}`;
    const client: InvoiceCustomer = {
      name: nomDuLecteur(profil) || profil.email,
      email: profil.email,
      ...(profil.phone ? { phone: profil.phone } : {}),
      ...(profil.address ? { address: profil.address } : {}),
      ...(profil.city ? { city: profil.city } : {}),
      ...(profil.country ? { country: profil.country } : {}),
    };
    const lignes: InvoiceLineItem[] = [
      { description: formule, qty: 1, unitPriceXof: paiement.amount, totalXof: paiement.amount },
    ];
    const { data: inseree, error: erreurInsertion } = await service
      .from('invoices')
      .insert({
        invoice_number: paiement.transaction_number,
        user_id: paiement.user_id,
        payment_request_id: paiement.id,
        amount_xof: paiement.amount,
        currency: 'XOF',
        status: 'paid',
        description: formule,
        line_items: lignes as unknown as Record<string, unknown>[],
        customer: client as unknown as Record<string, unknown>,
        issuer: NFI_GROUP_ISSUER as unknown as Record<string, unknown>,
        payment_reference: paiement.reference_ipay ?? paiement.transaction_number,
        payment_method: paiement.payment_method,
        billing_cycle: paiement.billing_cycle,
        period_start: paiement.verified_at,
        period_end: paiement.subscription_expires_at,
        paid_at: paiement.verified_at,
        pdf_path: chemin,
      })
      .select('id')
      .single<{ id: string }>();
    if (erreurInsertion) {
      // Deux dépôts au même instant : l'index unique a gardé le premier.
      if ((erreurInsertion as { code?: string }).code === '23505') {
        throw new DepotRefuse('Une facture certifiée vient d’être déposée pour ce paiement.');
      }
      throw erreurInsertion;
    }
    factureId = inseree.id;
  }

  const mailEnvoye = await envoyerMailFactureCertifiee(service, factureId, pdf);
  return { factureId, reference: paiement.transaction_number, mailEnvoye, remplacee: Boolean(existante) };
}

/**
 * Envoie au lecteur le mail qui porte sa facture certifiée, PDF joint, puis
 * note l'envoi. Ne lève jamais : renvoie true si le mail est parti. Sans le
 * PDF en mémoire (tâche de nuit), il est relu dans le compartiment.
 */
export async function envoyerMailFactureCertifiee(service: SupabaseClient, factureId: string, pdf?: Buffer): Promise<boolean> {
  try {
    const { data: facture, error } = await service
      .from('invoices')
      .select('id, user_id, invoice_number, amount_xof, billing_cycle, paid_at, pdf_path, email_sent_at')
      .eq('id', factureId)
      .maybeSingle<{
        id: string;
        user_id: string | null;
        invoice_number: string;
        amount_xof: number;
        billing_cycle: string | null;
        paid_at: string | null;
        pdf_path: string | null;
        email_sent_at: string | null;
      }>();
    if (error) throw error;
    if (!facture?.user_id || !facture.pdf_path) return false;

    const { data: profil, error: erreurProfil } = await service
      .from('user_profiles')
      .select('email, full_name, first_name, last_name')
      .eq('id', facture.user_id)
      .maybeSingle<{ email: string | null; full_name: string | null; first_name: string | null; last_name: string | null }>();
    if (erreurProfil) throw erreurProfil;
    if (!profil?.email) return false;

    let octets = pdf;
    if (!octets) {
      const { data: fichier, error: erreurLecture } = await service.storage.from(COMPARTIMENT).download(facture.pdf_path);
      if (erreurLecture || !fichier) throw erreurLecture ?? new Error('PDF introuvable dans le compartiment');
      octets = Buffer.from(await fichier.arrayBuffer());
    }

    const mail = await applyOverridesTo(
      'invoice',
      invoiceEmail({
        customerName: nomDuLecteur(profil),
        amountXof: Number(facture.amount_xof),
        paidAt: facture.paid_at ?? new Date().toISOString(),
        billingCycle: facture.billing_cycle ?? 'monthly',
        reference: facture.invoice_number,
        downloadUrl: `${SITE_URL}/api/invoices/${facture.id}/download`,
      }),
    );
    const envoi = await sendTransactionalEmail({
      to: profil.email,
      ...mail,
      emailType: 'invoice',
      userId: facture.user_id,
      attachments: [{ filename: `facture-certifiee-${facture.invoice_number}.pdf`, content: octets, contentType: 'application/pdf' }],
    });
    if (!envoi) return false;

    const { error: erreurMarque } = await service
      .from('invoices')
      .update({ email_sent_at: new Date().toISOString() })
      .eq('id', facture.id);
    if (erreurMarque) Sentry.captureException(erreurMarque, { tags: { context: 'facture-certifiee-marque' }, extra: { factureId } });
    return true;
  } catch (err) {
    Sentry.captureException(err, { tags: { context: 'facture-certifiee-mail' }, extra: { factureId } });
    return false;
  }
}

/** Une vente validée qui attend sa facture certifiée, avec tout ce qu'il faut recopier dans e-SECeF. */
export interface VenteACertifier {
  demandeId: string;
  reference: string;
  payeLe: string | null;
  article: string;
  montantTtc: number;
  montantHt: number;
  tva: number;
  client: {
    nom: string;
    email: string | null;
    telephone: string | null;
    adresse: string | null;
  };
}

/** TVA de 19 % comprise dans un prix TTC (CGI 2026, art. 336), arrondie au franc. */
export function tvaComprise(ttc: number): { ht: number; tva: number } {
  const tva = Math.round((ttc * 19) / 119);
  return { ht: ttc - tva, tva };
}

/** Identifiants envoyés par lecture dans un filtre « in » : 100 tiennent dans une adresse de 4 Ko. */
const IDS_PAR_LECTURE = 100;

/**
 * Les ventes validées sans facture certifiée, de la plus ancienne à la plus
 * récente : la liste « À certifier » en haut des paiements de l'admin.
 *
 * Toutes les ventes validées et toutes les factures déposées sont lues, page
 * par page. La première version ne lisait que les 500 ventes les plus
 * anciennes : passé 500 ventes certifiées, une nouvelle vente n'entrait plus
 * dans la file, sans aucun message (constat du 23/12/2026).
 */
export async function listerVentesACertifier(service: SupabaseClient): Promise<VenteACertifier[]> {
  const [paiementsRes, facturesRes] = await Promise.all([
    lireToutesLesLignes<{
      id: string;
      user_id: string | null;
      billing_cycle: string;
      amount: number;
      transaction_number: string;
      verified_at: string | null;
    }>((debut, fin) =>
      service
        .from('payment_requests')
        .select('id, user_id, billing_cycle, amount, transaction_number, verified_at')
        .eq('status', 'verified')
        .order('verified_at', { ascending: true })
        .order('id', { ascending: true })
        .range(debut, fin),
    ),
    lireToutesLesLignes<{ payment_request_id: string }>((debut, fin) =>
      service
        .from('invoices')
        .select('payment_request_id')
        .not('payment_request_id', 'is', null)
        .order('id', { ascending: true })
        .range(debut, fin),
    ),
  ]);
  if (paiementsRes.error) throw paiementsRes.error;
  if (facturesRes.error) throw facturesRes.error;

  const certifies = new Set(facturesRes.data.map((f) => f.payment_request_id));
  const restants = paiementsRes.data.filter((p) => !certifies.has(p.id));
  if (!restants.length) return [];

  const comptes = [...new Set(restants.map((p) => p.user_id).filter((u): u is string => Boolean(u)))];
  const lots: string[][] = [];
  for (let i = 0; i < comptes.length; i += IDS_PAR_LECTURE) lots.push(comptes.slice(i, i + IDS_PAR_LECTURE));
  const lectures = await Promise.all(
    lots.map((lot) =>
      service
        .from('user_profiles')
        .select('id, email, full_name, first_name, last_name, civility, phone, address, city, country')
        .in('id', lot),
    ),
  );
  const erreurProfils = lectures.find((r) => r.error)?.error;
  if (erreurProfils) throw erreurProfils;
  const profils = lectures.flatMap((r) => r.data ?? []);
  const parCompte = new Map(profils.map((p) => [p.id as string, p as ProfilFacture & { id: string }]));

  return restants.map((p) => {
    const profil = p.user_id ? parCompte.get(p.user_id as string) : undefined;
    const civilite = profil?.civility?.trim();
    const nom = nomDuLecteur(profil);
    const adresse = [profil?.address, profil?.city, profil?.country].map((x) => x?.trim()).filter(Boolean).join(', ');
    const { ht, tva } = tvaComprise(p.amount as number);
    return {
      demandeId: p.id as string,
      reference: p.transaction_number as string,
      payeLe: (p.verified_at as string | null) ?? null,
      article: `NFI+, ${dureeFormule(p.billing_cycle as string)}`,
      montantTtc: p.amount as number,
      montantHt: ht,
      tva,
      client: {
        nom: nom ? (civilite ? `${civilite} ${nom}` : nom) : '',
        email: profil?.email ?? null,
        telephone: profil?.phone ?? null,
        adresse: adresse || null,
      },
    };
  });
}
