import type { Metadata } from 'next';
import { FournisseurGoogle } from '@/components/auth/FournisseurGoogle';

// Section sensible : calculée à chaque visite, jamais gardée en cache, avec la
// politique de sécurité à nonce (src/lib/politique-securite.js). Une page en
// cache n'aurait pas le nonce sur ses scripts et ne fonctionnerait plus.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Créer un compte',
  description: 'Inscrivez-vous gratuitement sur NFI Report pour suivre l\'actualité économique et financière du Niger et de l\'Afrique.',
  robots: { index: false },
};

export default function InscriptionLayout({ children }: { children: React.ReactNode }) {
  // Le H1 visible vit dans page.tsx (Compte existant / Verifiez votre email /
  // Creer un compte selon l'etat). Le layout ne doit PAS dupliquer un H1
  // sr-only, sinon WCAG signale "2 H1 par page" (audit QA 2026-05-27).
  return <FournisseurGoogle>{children}</FournisseurGoogle>;
}
