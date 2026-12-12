import { HabillagePreLancement } from '@/components/coming-soon/HabillagePreLancement';

// Section sensible : calculée à chaque visite, jamais gardée en cache, avec la
// politique de sécurité à nonce (src/lib/politique-securite.js). Une page en
// cache n'aurait pas le nonce sur ses scripts et ne fonctionnerait plus.
export const dynamic = 'force-dynamic';

export default function DesabonnementLayout({ children }: { children: React.ReactNode }) {
  return <HabillagePreLancement>{children}</HabillagePreLancement>;
}
