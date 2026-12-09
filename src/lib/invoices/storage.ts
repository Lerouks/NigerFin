import { createServiceClient } from '@/lib/supabase';

const BUCKET = 'factures';

/**
 * Lit une facture certifiée (PDF e-SECeF déposé par l'équipe, voir
 * src/lib/factures/certifiee.ts) dans le compartiment privé « factures ».
 * Rôle de service seulement (route /api/invoices/[id]/download).
 */
export async function downloadInvoicePdf(path: string): Promise<Buffer> {
  const supabase = createServiceClient();
  if (!supabase) throw new Error('Supabase service client unavailable');

  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error) throw error;
  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
