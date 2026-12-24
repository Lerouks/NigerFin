import type { Metadata } from 'next';
import { NOM_DU_SITE } from '@/lib/config';
import { FournisseurGoogle } from '@/components/auth/FournisseurGoogle';
import { ogDeBase } from '@/lib/metadonnees';

// Section sensible : calculée à chaque visite, jamais gardée en cache, avec la
// politique de sécurité à nonce (src/lib/politique-securite.js). Une page en
// cache n'aurait pas le nonce sur ses scripts et ne fonctionnerait plus.
export const dynamic = 'force-dynamic';

// Un titre en simple texte dans un layout coupe le modèle « … | NFI REPORT »
// pour ses pages (« Bienvenue » s'affichait seul) : on le redonne ici.
export const metadata: Metadata = {
  title: { absolute: `Créer un compte | ${NOM_DU_SITE}`, template: `%s | ${NOM_DU_SITE}` },
  description: `Inscrivez-vous gratuitement sur ${NOM_DU_SITE} pour suivre l’actualité économique et financière du Niger, comme celle de l’Afrique.`,
  robots: { index: false },
  // Le titre de partage sans la marque, comme sur toutes les pages : og:site_name
  // la porte déjà (23/12/2026). Les pages filles donnent le leur.
  openGraph: { ...ogDeBase('/inscription'), title: 'Créer un compte' },
};

export default function InscriptionLayout({ children }: { children: React.ReactNode }) {
  // Le H1 visible vit dans page.tsx (Compte existant / Verifiez votre email /
  // Creer un compte selon l'etat). Le layout ne doit PAS dupliquer un H1
  // sr-only, sinon WCAG signale "2 H1 par page" (audit QA 2026-05-27).
  return <FournisseurGoogle>{children}</FournisseurGoogle>;
}
