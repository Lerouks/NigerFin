import { resolvePrice, type BillingCycle } from '@/config/pricing';

/**
 * Prix serveur d'une durée : celui de src/config/pricing.ts, seule source des
 * prix depuis le 07/12/2026 (offre NFI+ : 5 000, 13 500 et 50 000 FCFA, TVA
 * comprise). Les prix modifiables depuis l'admin (table dynamic_pricing) ne
 * sont plus lus : un prix se change dans le code, relu et testé, puis mis en
 * ligne, jamais d'un clic. La table reste en base, intacte.
 *
 * À utiliser partout où un prix est ENCAISSÉ ou VALIDÉ, pour que le prix
 * affiché, le prix débité, le prix certifié et le contrôle anti-fraude soient
 * toujours le même nombre. Reste asynchrone pour ne pas changer ses appelants.
 */
export async function getServerPrice(cycle: BillingCycle): Promise<number> {
  return resolvePrice(cycle);
}
