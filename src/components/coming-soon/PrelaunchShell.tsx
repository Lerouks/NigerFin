import Link from 'next/link';

/**
 * Habillage des pages restées ouvertes pendant le pré-lancement (pages
 * légales, connexion, désabonnement) pour un visiteur qui n'est pas admin.
 *
 * Avant, ces pages portaient le menu complet du site : depuis le lien
 * « Politique de confidentialité » de la page d'attente, un visiteur se
 * retrouvait « dans le site », avec les rubriques, la recherche et son
 * compte. Ici, il ne voit que la marque, le texte demandé et le retour à la
 * page d'attente, comme sur celle-ci.
 */
export function PrelaunchShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh w-full flex-col bg-background text-[#111111]">
      {/* Sur téléphone et sur iPad tenu en hauteur, la marque et le retour sont au
          centre, comme sur la page d'attente et dans l'en-tête du site (Le propriétaire,
          07/12/2026 ; l'iPad en hauteur « comme le téléphone », 03/12/2026). */}
      <header className="px-6 pt-8 text-center sm:px-10 lg:px-16 lg:pt-10 lg:text-left">
        <Link href="/" className="inline-block" aria-label="NFI REPORT, retour à l’accueil">
          <p className="font-[family-name:var(--font-playfair)] text-[22px] font-bold tracking-[0.01em]">NFI&nbsp;REPORT</p>
        </Link>
      </header>
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <footer className="px-6 pb-8 pt-10 text-center sm:px-10 lg:px-16 lg:text-left">
        <Link
          href="/"
          className="text-[14px] font-semibold text-[#111111] underline decoration-[#111111]/30 underline-offset-4 hover:decoration-[#111111]"
        >
          Retour à l’accueil
        </Link>
      </footer>
    </div>
  );
}
