'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { Menu, Search, X, ChevronRight, ChevronDown, LogOut, UserRound } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import { SearchOverlay } from './SearchOverlay';
import { NAV_GROUPS, SIMULATEURS_MENU, estRubriqueActive, type NavigationEntry } from '@/lib/navigation';

/**
 * Le Header exposait une prop `navigation` qu'AUCUN appelant ne passait : un
 * grep sur tout src ne trouvait aucun `navigation=`, et le seul point de montage
 * (MainLayoutShell) rendait `<Header />` sans argument. Cette prop morte laissait
 * croire a une navigation configurable qui n'existait pas. Le Header lit
 * desormais directement la source unique de verite.
 *
 * Plus aucune liste déroulante dans la barre des rubriques. Celle d'Apprendre a
 * été retirée le 26/11/2026 (Raouf : « même quand on survole l'onglet Apprendre
 * il y a trop de trucs »), celle des Simulateurs le 30/11/2026 (Raouf : « j'aime
 * pas quand on survole l'onglet simulateur », choix « Rien, comme les autres ») :
 * au survol, chaque rubrique se souligne, et un clic (un seul toucher sur iPad)
 * mène à sa page, qui présente tout. Sur téléphone et tablette en portrait, la
 * liste des six simulateurs se déplie toujours dans le menu.
 */
type CleSousMenu = 'outils';

function estSousMenu(cle: string): cle is CleSousMenu {
  return cle === 'outils';
}

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [sousMenuMobile, setSousMenuMobile] = useState<CleSousMenu | null>(null);
  const { isSignedIn, isLoading: isAuthLoading, user, userRole, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Une nouvelle page replie la liste du menu du téléphone.
  useEffect(() => {
    setSousMenuMobile(null);
  }, [pathname]);

  const handleSignOut = async () => {
    await signOut();
    setUserMenuOpen(false);
    router.refresh();
  };

  const lienRubrique = (entry: NavigationEntry, isActive: boolean) => (
    <Link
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
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-black/6">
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

            <Link href="/" className="flex items-center lg:static absolute left-1/2 -translate-x-1/2 lg:translate-x-0 max-w-[calc(100%-160px)] lg:max-w-none" aria-label="NFI Report, accueil">
              <span className="font-[family-name:var(--font-playfair)] text-[18px] min-[360px]:text-[20px] sm:text-[22px] md:text-[26px] tracking-[0.01em] font-bold truncate">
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
                    onClick={() => setUserMenuOpen(!userMenuOpen)}
                    className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] min-[360px]:min-w-0 text-[14px] text-[#111] hover:text-black/60 transition-colors whitespace-nowrap"
                    aria-label="Mon compte"
                    aria-haspopup="menu"
                    aria-expanded={userMenuOpen}
                  >
                    {/* Sous 360 px, le texte touchait le logo : une icône le remplace. */}
                    <UserRound className="w-5 h-5 min-[360px]:hidden" aria-hidden="true" />
                    <span className="hidden min-[360px]:inline">Mon compte</span>
                  </button>
                ) : (
                  <Link
                    href="/connexion"
                    className="hidden sm:inline-flex items-center min-h-[44px] px-2 -mx-2 text-[14px] text-[#111] hover:text-black/60 transition-colors whitespace-nowrap"
                  >
                    Se connecter
                  </Link>
                )}
                {userMenuOpen && isSignedIn && (
                  <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-lg shadow-lg border border-black/6 py-1 z-50 animate-scale-in origin-top-right" role="menu">
                    <div className="px-4 py-2 border-b border-black/4">
                      <p className="text-[12px] font-medium truncate">{user?.user_metadata?.full_name || user?.email?.split('@')[0]}</p>
                      <p className="text-[11px] text-gray-500 truncate">{user?.email}</p>
                    </div>
                    <Link
                      href="/compte"
                      className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                      onClick={() => setUserMenuOpen(false)}
                      role="menuitem"
                    >
                      Mon compte
                    </Link>
                    {userRole === 'admin' && (
                      <Link
                        href="/admin"
                        className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        onClick={() => setUserMenuOpen(false)}
                        role="menuitem"
                      >
                        Administration
                      </Link>
                    )}
                    <button
                      onClick={handleSignOut}
                      className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors"
                      role="menuitem"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Se déconnecter
                    </button>
                  </div>
                )}
              </div>

              {/* Bouton S'abonner : partout, sauf sous 360 px, où il toucherait le
                  logo ; il reste alors en tête du menu, ligne « S'abonner ». */}
              {!isAuthLoading && !isSignedIn && (
                <Link
                  href="/premium"
                  className="hidden min-[360px]:inline-flex items-center justify-center min-h-[44px] px-4 sm:px-5 bg-[#111] text-white text-[13px] sm:text-[14px] font-medium rounded-[4px] hover:bg-black transition-colors whitespace-nowrap border border-[#111]"
                >
                  S&apos;abonner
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
          aria-label="Rubriques"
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
                                href={lien.href}
                                onClick={() => setMobileMenuOpen(false)}
                                tabIndex={mobileMenuOpen ? 0 : -1}
                                className="flex items-center justify-between gap-3 min-h-[44px] px-3 text-[15px] text-gray-700 hover:bg-black/3 rounded-lg transition-colors"
                              >
                                <span>{lien.label}</span>
                                {lien.premium && (
                                  <span className="text-[11px] font-semibold text-gold shrink-0">Premium</span>
                                )}
                              </Link>
                            </li>
                          ))}
                          <li>
                            <Link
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
                className="sm:hidden flex items-center justify-between w-full py-2.5 px-3 text-[15px] text-gray-700 hover:bg-black/3 rounded-lg transition-colors text-left"
                tabIndex={mobileMenuOpen ? 0 : -1}
              >
                <span className="flex items-center gap-2"><Search className="w-4 h-4" /> Rechercher</span>
                <ChevronRight className="w-4 h-4 text-gray-300" />
              </button>
              {!isAuthLoading && !isSignedIn && (
                <Link
                  href="/connexion"
                  className="sm:hidden flex items-center justify-between py-2.5 px-3 text-[15px] text-gray-700 hover:bg-black/3 rounded-lg transition-colors"
                  onClick={() => setMobileMenuOpen(false)}
                  tabIndex={mobileMenuOpen ? 0 : -1}
                >
                  Se connecter
                  <ChevronRight className="w-4 h-4 text-gray-300" />
                </Link>
              )}
              {!isAuthLoading && !isSignedIn && (
                <Link
                  href="/premium"
                  className="flex items-center justify-between py-2.5 px-3 text-[15px] font-semibold text-foreground bg-gold/15 hover:bg-gold/25 rounded-lg transition-colors"
                  onClick={() => setMobileMenuOpen(false)}
                  tabIndex={mobileMenuOpen ? 0 : -1}
                >
                  S&apos;abonner
                  <ChevronRight className="w-4 h-4 text-foreground/50" />
                </Link>
              )}
              {!isAuthLoading && isSignedIn && (
                <Link
                  href="/compte"
                  className="flex items-center justify-between py-2.5 px-3 text-[15px] text-gray-700 hover:bg-black/3 rounded-lg transition-colors"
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
