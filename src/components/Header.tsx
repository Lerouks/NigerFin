'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { Menu, Search, X, ChevronRight, ChevronDown, UserRound } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import { changerApercu } from '@/lib/apercu';
import { SearchOverlay } from './SearchOverlay';
import { NAV_GROUPS, SIMULATEURS_MENU, estRubriqueActive, type NavigationEntry } from '@/lib/navigation';

// Pour l'administration seule, quand elle voit le site comme un lecteur : jamais chargée pour les autres.
const BarreApercu = dynamic(() => import('./apercu/BarreApercu').then((m) => m.BarreApercu), { ssr: false });

/**
 * Le Header exposait une prop `navigation` qu'AUCUN appelant ne passait : un
 * grep sur tout src ne trouvait aucun `navigation=`, et le seul point de montage
 * (MainLayoutShell) rendait `<Header />` sans argument. Cette prop morte laissait
 * croire a une navigation configurable qui n'existait pas. Le Header lit
 * desormais directement la source unique de verite.
 *
 * Plus aucune liste déroulante dans la barre des rubriques. Celle d'Apprendre a
 * été retirée le 26/11/2026 (Le propriétaire : « même quand on survole l'onglet Apprendre
 * il y a trop de trucs »), celle des Simulateurs le 30/11/2026 (Le propriétaire : « j'aime
 * pas quand on survole l'onglet simulateur », choix « Rien, comme les autres ») :
 * au survol, chaque rubrique se souligne, et un clic (un seul toucher sur iPad)
 * mène à sa page, qui présente tout. Sur téléphone et tablette en portrait, la
 * liste des six simulateurs se déplie toujours dans le menu.
 */
type CleSousMenu = 'outils';

function estSousMenu(cle: string): cle is CleSousMenu {
  return cle === 'outils';
}

/**
 * Le menu qui s'ouvre au clic sur « Mon compte » reprend le style des fiches
 * de la page Mon compte (04/12/2026) : bord gris fin, coins de 6 px, texte
 * noir #111 et gris #5f636b, lignes de 44 px à toucher. Il remplace un modèle
 * tout fait (gris génériques, grosse ombre, zoom, nom en 12 px et adresse en
 * 11 px, « Se déconnecter » en rouge). C'est une simple liste de liens qui
 * s'ouvre et se ferme, pas un menu d'application : Tab la parcourt, Échap la
 * ferme et rend la main au bouton.
 */
const ID_MENU_COMPTE = 'menu-du-compte';
const LIGNE_MENU_COMPTE =
  'flex min-h-[44px] w-full items-center px-4 text-left text-[15px] transition-colors hover:bg-black/[0.04] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#111] lg:min-h-[40px]';

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [sousMenuMobile, setSousMenuMobile] = useState<CleSousMenu | null>(null);
  const { isSignedIn, isLoading: isAuthLoading, user, profile, userRole, apercu, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  // « Se connecter » ramène à la page lue (un article, les tarifs), pas à l'accueil.
  const lienConnexion = pathname && pathname !== '/' && !/^\/(connexion|inscription|auth)(\/|$)/.test(pathname)
    ? `/connexion?next=${encodeURIComponent(pathname)}`
    : '/connexion';
  const userMenuRef = useRef<HTMLDivElement>(null);
  const userMenuButtonRef = useRef<HTMLButtonElement>(null);

  // Le nom du profil d'abord : c'est celui que le lecteur modifie dans Mon
  // compte. Celui de l'inscription (ou de Google) ne change jamais ensuite.
  const nomDuCompte =
    profile?.full_name?.trim() ||
    (typeof user?.user_metadata?.full_name === 'string' ? user.user_metadata.full_name.trim() : '') ||
    user?.email?.split('@')[0] ||
    '';

  useEffect(() => {
    // pointerdown plutôt que mousedown : le toucher d'un iPhone sur un simple
    // texte ou sur le fond de la page n'émet pas toujours de mousedown.
    const handleClickOutside = (e: PointerEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, []);

  // Échap ferme le menu du compte et rend la main à son bouton.
  useEffect(() => {
    if (!userMenuOpen) return;
    const fermerAvecEchap = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setUserMenuOpen(false);
      userMenuButtonRef.current?.focus();
    };
    document.addEventListener('keydown', fermerAvecEchap);
    return () => document.removeEventListener('keydown', fermerAvecEchap);
  }, [userMenuOpen]);

  // Une nouvelle page replie la liste du menu du téléphone et le menu du
  // compte (retour arrière du navigateur alors qu'il était ouvert).
  useEffect(() => {
    setSousMenuMobile(null);
    setUserMenuOpen(false);
  }, [pathname]);

  const handleSignOut = async () => {
    await signOut();
    setUserMenuOpen(false);
    router.refresh();
  };

  const lienRubrique = (entry: NavigationEntry, isActive: boolean) => (
    <Link
      prefetch={false}
      href={entry.path}
      className={`group flex flex-col justify-center border-b-2 px-3.5 transition-colors ${
        isActive
          ? 'border-foreground text-foreground'
          : 'border-transparent text-foreground/75 hover:text-foreground hover:border-black/20'
      }`}
      aria-current={isActive ? 'page' : undefined}
    >
      <span className="text-[14px] font-semibold leading-tight">{entry.label}</span>
      {entry.subtitle && (
        <span className="text-[11px] text-gray-500 leading-tight mt-0.5">{entry.subtitle}</span>
      )}
    </Link>
  );

  return (
    <>
      {/* Blanc plein : translucide, il virait au gris au-dessus d'un fond sombre et le titre passait au travers. */}
      <header className="sticky top-0 z-50 bg-white border-b border-black/6">
        {apercu && <BarreApercu />}
        {/* Main header */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16 relative">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden -ml-2 inline-flex items-center justify-center min-w-[44px] min-h-[44px] hover:bg-black/5 rounded-lg transition-colors"
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <Link prefetch={false} href="/" className="flex min-h-11 items-center lg:static absolute left-1/2 -translate-x-1/2 lg:translate-x-0 max-w-[calc(100%-104px)] lg:max-w-none" aria-label="NFI REPORT, accueil">
              <span className="font-[family-name:var(--font-playfair)] text-[16px] min-[260px]:text-[18px] min-[360px]:text-[20px] sm:text-[22px] md:text-[26px] tracking-[0.01em] font-bold truncate">
                NFI&nbsp;REPORT
              </span>
            </Link>

            <div className="flex items-center gap-3">
              {/* Auth section */}
              <div className="relative" ref={userMenuRef}>
                {isAuthLoading ? (
                  <span className="inline-block w-20 h-5" />
                ) : isSignedIn ? (
                  <button
                    ref={userMenuButtonRef}
                    type="button"
                    onClick={() => setUserMenuOpen(!userMenuOpen)}
                    className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] min-[360px]:min-w-0 text-[14px] text-[#111] hover:text-black/60 transition-colors whitespace-nowrap"
                    aria-label="Mon compte"
                    aria-expanded={userMenuOpen}
                    aria-controls={ID_MENU_COMPTE}
                  >
                    {/* Sous 360 px, le texte touchait le logo : une icône le remplace. */}
                    <UserRound className="w-5 h-5 min-[360px]:hidden" aria-hidden="true" />
                    <span className="hidden min-[360px]:inline">Mon compte</span>
                  </button>
                ) : (
                  <Link
                    prefetch={false}
                    href={lienConnexion}
                    className="hidden min-[700px]:inline-flex items-center min-h-[44px] px-2 -mx-2 text-[14px] text-[#111] hover:text-black/60 transition-colors whitespace-nowrap"
                  >
                    Se connecter
                  </Link>
                )}
                {userMenuOpen && isSignedIn && (
                  <div
                    id={ID_MENU_COMPTE}
                    className="absolute right-0 top-full z-50 mt-2 w-[248px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-md border border-[#e4e4e7] bg-white shadow-[0_18px_40px_rgba(0,0,0,0.08)] animate-[fadeIn_120ms_ease-out] motion-reduce:animate-none"
                  >
                    <div className="border-b border-[#ececee] px-4 py-3">
                      <p className="truncate text-[15px] font-medium text-[#111]">{nomDuCompte}</p>
                      <p className="mt-0.5 truncate text-[13px] text-[#5f636b]">{user?.email}</p>
                    </div>
                    <Link
                      prefetch={false}
                      href="/compte"
                      className={`${LIGNE_MENU_COMPTE} text-[#111]`}
                      onClick={() => setUserMenuOpen(false)}
                    >
                      Mon compte
                    </Link>
                    {userRole === 'admin' && (
                      <Link
                        prefetch={false}
                        href="/admin"
                        className={`${LIGNE_MENU_COMPTE} text-[#111]`}
                        onClick={() => setUserMenuOpen(false)}
                      >
                        Cockpit
                      </Link>
                    )}
                    {userRole === 'admin' && (
                      <button
                        type="button"
                        className={`${LIGNE_MENU_COMPTE} text-[#111]`}
                        onClick={() => {
                          setUserMenuOpen(false);
                          changerApercu('visiteur');
                        }}
                      >
                        Voir comme un visiteur
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className={`${LIGNE_MENU_COMPTE} border-t border-[#ececee] text-[#5f636b] hover:text-[#111]`}
                    >
                      Se déconnecter
                    </button>
                  </div>
                )}
              </div>

              {/* Bouton NFI+ : partout, sauf sous 360 px, où il toucherait le logo ; il reste
                  alors en tête du menu, ligne « Rejoindre NFI+ ». « Rejoindre » s'affiche de 440
                  à 699 px et dès 880 px : ailleurs, il toucherait le logo centré (360 à 439 px)
                  ou collerait « Se connecter » au logo (700 à 879 px, iPad Air compris), mesuré le 09/12/2026.
                  « Se connecter » n'entre dans l'en-tête qu'à 700 px : à 640 px, il touchait le logo. */}
              {!isAuthLoading && !isSignedIn && (
                <Link
                  prefetch={false}
                  href="/plus"
                  className="hidden min-[360px]:inline-flex items-center justify-center min-h-[44px] px-4 sm:px-5 bg-[#111] text-white text-[13px] sm:text-[14px] font-medium rounded-[4px] hover:bg-black transition-colors whitespace-nowrap border border-[#111]"
                >
                  <span className="hidden min-[440px]:inline min-[700px]:hidden min-[880px]:inline">Rejoindre&nbsp;</span>NFI+
                </Link>
              )}

              {/* Search icon */}
              <button
                onClick={() => setSearchOpen(true)}
                className="hidden sm:inline-flex items-center justify-center min-w-[44px] min-h-[44px] -mr-2 hover:opacity-60 transition-opacity"
                aria-label="Rechercher"
              >
                <Search className="w-[18px] h-[18px] text-[#111]" strokeWidth={2} />
              </button>
            </div>
          </div>
        </div>

        {/*
          Barre de rubriques sur fond CLAIR.

          Elle etait sur fond noir plein, qui est le marqueur numero un du theme
          de presse generique. Le noir est desormais reserve aux donnees : la
          seule surface noire permanente du site est le rail de donnees. Ici, un
          simple filet de 1 px suffit a poser la barre.

          Deux registres separes par un filet vertical : « comprendre » (le
          contexte) puis « agir » (les ressources). Les sous-titres permanents
          disent ce qu'on trouve dans chaque rubrique.
        */}
        <nav
          className="hidden lg:block bg-white border-t border-black/6"
          aria-label="Menu principal"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-stretch h-14">
              {NAV_GROUPS.map((groupe, indexGroupe) => (
                <div key={groupe.register} className="flex items-stretch">
                  {indexGroupe > 0 && (
                    <div className="self-center h-8 w-px bg-black/12 mx-4" aria-hidden="true" />
                  )}
                  {groupe.entries.map((entry) => (
                    <div key={entry.path} className="flex items-stretch">
                      {lienRubrique(entry, estRubriqueActive(entry, pathname))}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </nav>

        {/* Mobile menu */}
        <div
          className={`lg:hidden bg-white border-t border-black/5 transition-[max-height,opacity] duration-300 ease-out overscroll-contain ${
            mobileMenuOpen
              ? 'max-h-[calc(100dvh-4rem)] opacity-100 overflow-y-auto'
              : 'max-h-0 opacity-0 overflow-hidden'
          }`}
          aria-hidden={!mobileMenuOpen}
        >
          <nav className="px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-1" aria-label="Menu mobile">
            {NAV_GROUPS.map((groupe, indexGroupe) => (
              <div
                key={groupe.register}
                className={indexGroupe > 0 ? 'pt-2 mt-2 border-t border-black/6' : ''}
              >
                {groupe.entries.map((entry, i) => {
                  const intitule = (
                    <span className="flex flex-col">
                      <span className="text-[15px] text-gray-800 font-medium leading-tight">
                        {entry.label}
                      </span>
                      {entry.subtitle && (
                        <span className="text-[12px] text-gray-500 leading-tight mt-0.5">
                          {entry.subtitle}
                        </span>
                      )}
                    </span>
                  );
                  if (!estSousMenu(entry.key)) {
                    return (
                      <Link
                        prefetch={false}
                        key={entry.path}
                        href={entry.path}
                        className="flex items-center justify-between min-h-[44px] py-3 px-3 hover:bg-black/3 rounded-lg transition-colors"
                        onClick={() => setMobileMenuOpen(false)}
                        tabIndex={mobileMenuOpen ? 0 : -1}
                        style={{ animationDelay: mobileMenuOpen ? `${i * 50}ms` : '0ms' }}
                      >
                        {intitule}
                        <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
                      </Link>
                    );
                  }
                  const cle = entry.key;
                  const deplie = sousMenuMobile === cle;
                  const liens = SIMULATEURS_MENU;
                  return (
                    <div key={entry.path}>
                      <button
                        type="button"
                        onClick={() => setSousMenuMobile(deplie ? null : cle)}
                        aria-expanded={deplie}
                        aria-controls={`sous-menu-mobile-${cle}`}
                        className="flex w-full items-center justify-between min-h-[44px] py-3 px-3 hover:bg-black/3 rounded-lg transition-colors text-left"
                        tabIndex={mobileMenuOpen ? 0 : -1}
                      >
                        {intitule}
                        <ChevronDown
                          className={`w-4 h-4 text-gray-400 shrink-0 motion-safe:transition-transform motion-safe:duration-200 ${deplie ? 'rotate-180' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                      {deplie && (
                        <ul id={`sous-menu-mobile-${cle}`} className="pl-3 pb-1">
                          {liens.map((lien) => (
                            <li key={lien.href}>
                              <Link
                                prefetch={false}
                                href={lien.href}
                                onClick={() => setMobileMenuOpen(false)}
                                tabIndex={mobileMenuOpen ? 0 : -1}
                                className="flex items-center justify-between gap-3 min-h-[44px] px-3 text-[15px] text-gray-700 hover:bg-black/3 rounded-lg transition-colors"
                              >
                                <span>{lien.label}</span>
                                {lien.premium && (
                                  <span className="text-[11px] font-semibold text-gold shrink-0">NFI+</span>
                                )}
                              </Link>
                            </li>
                          ))}
                          <li>
                            <Link
                              prefetch={false}
                              href={entry.path}
                              onClick={() => setMobileMenuOpen(false)}
                              tabIndex={mobileMenuOpen ? 0 : -1}
                              className="flex items-center min-h-[44px] px-3 text-[15px] font-semibold text-foreground hover:bg-black/3 rounded-lg transition-colors"
                            >
                              Tous les simulateurs&nbsp;›
                            </Link>
                          </li>
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
            <div className="pt-2 mt-2 border-t border-black/5">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSearchOpen(true);
                }}
                className="sm:hidden flex items-center justify-between w-full min-h-11 py-2.5 px-3 text-[15px] text-gray-700 hover:bg-black/3 rounded-lg transition-colors text-left"
                tabIndex={mobileMenuOpen ? 0 : -1}
              >
                <span className="flex items-center gap-2"><Search className="w-4 h-4" /> Rechercher</span>
                <ChevronRight className="w-4 h-4 text-gray-300" />
              </button>
              {!isAuthLoading && !isSignedIn && (
                <Link
                  prefetch={false}
                  href={lienConnexion}
                  className="min-[700px]:hidden flex items-center justify-between min-h-11 py-2.5 px-3 text-[15px] text-gray-700 hover:bg-black/3 rounded-lg transition-colors"
                  onClick={() => setMobileMenuOpen(false)}
                  tabIndex={mobileMenuOpen ? 0 : -1}
                >
                  Se connecter
                  <ChevronRight className="w-4 h-4 text-gray-300" />
                </Link>
              )}
              {!isAuthLoading && !isSignedIn && (
                <Link
                  prefetch={false}
                  href="/plus"
                  className="flex items-center justify-between min-h-11 py-2.5 px-3 text-[15px] font-semibold text-foreground bg-gold/15 hover:bg-gold/25 rounded-lg transition-colors"
                  onClick={() => setMobileMenuOpen(false)}
                  tabIndex={mobileMenuOpen ? 0 : -1}
                >
                  Rejoindre NFI+
                  <ChevronRight className="w-4 h-4 text-foreground/50" />
                </Link>
              )}
              {!isAuthLoading && isSignedIn && (
                <Link
                  prefetch={false}
                  href="/compte"
                  className="flex items-center justify-between min-h-11 py-2.5 px-3 text-[15px] text-gray-700 hover:bg-black/3 rounded-lg transition-colors"
                  onClick={() => setMobileMenuOpen(false)}
                  tabIndex={mobileMenuOpen ? 0 : -1}
                >
                  Mon compte
                  <ChevronRight className="w-4 h-4 text-gray-300" />
                </Link>
              )}
            </div>
          </nav>
        </div>
      </header>

      <SearchOverlay isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
