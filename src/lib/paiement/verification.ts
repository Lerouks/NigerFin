import { getIPayChargeAmount } from '@/config/pricing';
import { isIPayFailed, isIPaySucceeded, verifyIPayPayment } from '@/lib/ipaymoney';

/**
 * Ce qu'iPay dit d'un paiement, interrogé avec la clé secrète. Sert à l'admin
 * (« Interroger iPay ») et à la tâche de nuit, qui reprennent un paiement dont
 * le retour d'iPay n'est jamais arrivé ou n'a pas abouti. L'accès ne s'ouvre
 * que sur « paye » : iPay confirme le paiement, pour cette demande-là (sa
 * référence NFI), et pour le montant attendu au moins.
 */
export type VerdictIpay =
  | { etat: 'paye' }
  | { etat: 'echec'; statut: string }
  | { etat: 'en_attente'; statut: string | null }
  | { etat: 'injoignable' }
  | { etat: 'autre_paiement' }
  | { etat: 'montant_insuffisant'; recu: number | null; attendu: number };

export async function interrogerIpay(
  reference: string,
  demande: { transaction_number: string; amount: number },
): Promise<VerdictIpay> {
  const verifie = await verifyIPayPayment(reference);
  if (!verifie) return { etat: 'injoignable' };
  if (isIPayFailed(verifie.status)) return { etat: 'echec', statut: verifie.status ?? 'failed' };
  if (!isIPaySucceeded(verifie.status)) return { etat: 'en_attente', statut: verifie.status ?? null };
  if (verifie.external_reference !== demande.transaction_number) return { etat: 'autre_paiement' };
  const attendu = getIPayChargeAmount(demande.amount);
  if (typeof verifie.amount !== 'number' || !Number.isFinite(verifie.amount) || verifie.amount < attendu) {
    return { etat: 'montant_insuffisant', recu: typeof verifie.amount === 'number' ? verifie.amount : null, attendu };
  }
  return { etat: 'paye' };
}
