import { NextResponse } from 'next/server';

/**
 * POST /api/payment/submit : l'ancienne déclaration d'un transfert Nita ou
 * Amana, validée ensuite à la main. Fermée le 07/12/2026 : NFI+ se paie
 * seulement par iPay, dont le paiement est confirmé par iPay lui-même avant
 * d'ouvrir l'accès, puis certifié sur e-SECeF. 410 dit au navigateur que
 * l'adresse ne reviendra pas.
 */
export function POST() {
  return NextResponse.json(
    { error: 'Ce moyen de paiement n’est plus proposé. Payez par Mobile Money ou par carte depuis la page de paiement.' },
    { status: 410 },
  );
}
