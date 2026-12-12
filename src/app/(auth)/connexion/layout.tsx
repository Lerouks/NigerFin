import type { Metadata } from 'next';
import { HabillagePreLancement } from '@/components/coming-soon/HabillagePreLancement';
import { FournisseurGoogle } from '@/components/auth/FournisseurGoogle';

// Section sensible : calculée à chaque visite, jamais gardée en cache, avec la
// politique de sécurité à nonce (src/lib/politique-securite.js). Une page en
// cache n'aurait pas le nonce sur ses scripts et ne fonctionnerait plus.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Connexion',
  description: 'Connectez-vous à votre compte NFI Report pour accéder aux analyses économiques, articles NFI+ et simulateurs financiers.',
  robots: { index: false },
};

export default function ConnexionLayout({ children }: { children: React.ReactNode }) {
  // Le H1 visible vit dans page.tsx (variantes Connexion / Mot de passe oublie /
  // Email envoye selon l'etat du formulaire). Le layout ne doit PAS dupliquer
  // un H1 sr-only, sinon WCAG signale "2 H1 par page" (audit QA 2026-05-27).
  return (
    <HabillagePreLancement>
      <FournisseurGoogle>{children}</FournisseurGoogle>
    </HabillagePreLancement>
  );
}
