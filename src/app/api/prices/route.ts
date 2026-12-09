import { NextResponse } from 'next/server';
import { BILLING_OPTIONS } from '@/config/pricing';

// Endpoint public : les prix affichés, ceux de src/config/pricing.ts (même
// source que getServerPrice, qui fixe le prix débité). Les prix modifiables
// depuis l'admin ne sont plus lus depuis le 07/12/2026.
export function GET() {
  const priceMap = Object.fromEntries(BILLING_OPTIONS.map((o) => [`premium_${o.cycle}`, o.price]));
  return NextResponse.json(priceMap, {
    headers: { 'Cache-Control': 's-maxage=300, stale-while-revalidate=600' },
  });
}
