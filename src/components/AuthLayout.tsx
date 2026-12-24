/**
 * Gabarit de Connexion, Inscription et Nouveau mot de passe : le formulaire
 * seul, au centre, sur ordinateur comme sur téléphone. Le panneau noir de
 * gauche (quadrillage, halos, icônes, promesse de données en temps réel) est
 * retiré, choix du propriétaire du 03/12/2026.
 */
export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[85vh] flex bg-background">
      <div className="flex-1 min-w-0 flex items-center justify-center px-4 py-12">
        <div className="w-full min-w-0 max-w-lg">
          {children}
        </div>
      </div>
    </div>
  );
}
