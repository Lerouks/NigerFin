import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { logAuditEvent } from '@/lib/audit';
import { DepotRefuse, TAILLE_MAX_PDF, deposerFactureCertifiee, listerVentesACertifier } from '@/lib/factures/certifiee';
import { isValidUUID } from '@/lib/validation';
import { serverError } from '@/lib/api-error';

/**
 * Les factures certifiées e-SECeF, côté admin.
 *
 * GET : les ventes validées qui attendent leur facture certifiée, avec ce
 * qu'il faut recopier dans e-SECeF (client, article, montants, référence).
 * POST : le dépôt du PDF certifié d'une vente (formulaire : demandeId,
 * fichier, et remplacer=1 pour changer un PDF déjà déposé). Le site le range
 * dans le compte du lecteur et le lui envoie par mail, PDF joint.
 */
export async function GET() {
  try {
    const auth = await requireAdmin();
    if ('error' in auth) return auth.error;
    const ventes = await listerVentesACertifier(auth.serviceClient);
    return NextResponse.json({ ventes }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (err) {
    return serverError(err, 'factures-certifiees-liste');
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ('error' in auth) return auth.error;
    const { user, serviceClient } = auth;

    let formulaire: FormData;
    try {
      formulaire = await request.formData();
    } catch {
      return NextResponse.json({ error: 'Envoi illisible. Choisissez le PDF à nouveau.' }, { status: 400 });
    }

    const demandeId = String(formulaire.get('demandeId') ?? '');
    if (!isValidUUID(demandeId)) {
      return NextResponse.json({ error: 'Paiement inconnu. Rechargez la page, puis recommencez.' }, { status: 400 });
    }
    const fichier = formulaire.get('fichier');
    if (!(fichier instanceof File) || fichier.size === 0) {
      return NextResponse.json({ error: 'Choisissez le PDF certifié téléchargé d’e-SECeF.' }, { status: 400 });
    }
    if (fichier.size > TAILLE_MAX_PDF) {
      return NextResponse.json({ error: 'Le PDF dépasse 4\u00a0Mo.' }, { status: 413 });
    }
    const remplacer = formulaire.get('remplacer') === '1';

    const pdf = Buffer.from(await fichier.arrayBuffer());
    const depot = await deposerFactureCertifiee(serviceClient, { demandeId, pdf, remplacer });

    await logAuditEvent(user.id, depot.remplacee ? 'facture_certifiee_remplacee' : 'facture_certifiee_deposee', 'payment', demandeId, {
      reference: depot.reference,
      facture_id: depot.factureId,
      mail_envoye: depot.mailEnvoye,
    });

    return NextResponse.json({ success: true, mailEnvoye: depot.mailEnvoye, remplacee: depot.remplacee });
  } catch (err) {
    if (err instanceof DepotRefuse) {
      return NextResponse.json({ error: err.message }, { status: err.statut });
    }
    return serverError(err, 'factures-certifiees-depot');
  }
}
