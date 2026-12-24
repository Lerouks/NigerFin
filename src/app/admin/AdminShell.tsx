'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import * as Sentry from '@sentry/nextjs';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { LayoutDashboard, Newspaper, Users, Wallet, Server, Search, ArrowLeft } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

// Perf H-3 : cmdk (~80 KB) n'est utile qu'au Cmd+K. Lazy-load => bundle initial
// admin plus leger. ssr: false car le composant ne s'affiche qu'au shortcut user.
const CommandPalette = dynamic(
  () => import('./CommandPalette').then((m) => m.CommandPalette),
  { ssr: false },
);

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  match: (pathname: string) => boolean;
}

/** `chemin` est l'une des sections, ou l'une de leurs sous-pages (« /admin/site » ne couvre pas « /admin/sites »). */
function dansUneSection(chemin: string, ...sections: string[]): boolean {
  return sections.some((s) => chemin === s || chemin.startsWith(`${s}/`));
}

// Chaque onglet s'allume aussi sur les pages où mène son hub : le Relevé NFI
// (/admin/newsletter) s'ouvre depuis Contenu, le statut des sources de
// données (/admin/api-status) depuis Site. Avant le 23/12/2026, aucun onglet
// n'était actif sur ces pages.
const NAV: NavItem[] = [
  { href: '/admin',          label: 'Cockpit',  icon: LayoutDashboard, match: (p) => p === '/admin' },
  { href: '/admin/contenu',  label: 'Contenu',  icon: Newspaper,       match: (p) => dansUneSection(p, '/admin/contenu', '/admin/newsletter') },
  { href: '/admin/audience', label: 'Audience', icon: Users,           match: (p) => dansUneSection(p, '/admin/audience') },
  { href: '/admin/argent',   label: 'Argent',   icon: Wallet,          match: (p) => dansUneSection(p, '/admin/argent') },
  { href: '/admin/site',     label: 'Site',     icon: Server,          match: (p) => dansUneSection(p, '/admin/site', '/admin/api-status') },
];

/** L'onglet allumé pour une adresse de l'admin, ou null si aucun ne la couvre. */
export function ongletActif(chemin: string): string | null {
  return NAV.find((item) => item.match(chemin))?.href ?? null;
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '/admin';
  const [paletteOpen, setPaletteOpen] = useState(false);
  useServiceWorkerRegistration();
  useCommandPaletteShortcut(setPaletteOpen);

  return (
    // « cockpit » : la classe à laquelle globals.css accroche les règles
    // propres à l'admin (taille des champs sur écran tactile).
    <div className="cockpit min-h-screen bg-background text-foreground">
      <AdminSidebar pathname={pathname} onOpenPalette={() => setPaletteOpen(true)} />
      <div className="lg:pl-64">
        <main className="pb-24 lg:pb-12">{children}</main>
      </div>
      <AdminBottomNav pathname={pathname} />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}

function useCommandPaletteShortcut(setOpen: (next: boolean | ((prev: boolean) => boolean)) => void) {
  // Cmd+K (macOS) / Ctrl+K (Win/Linux) toggle le palette de commandes. Pas de
  // raccourci sur mobile (les clients touch n'ont pas de clavier). Le handler
  // est volontairement permissif : il n'interfere pas avec les inputs natifs
  // car cmdk ne capture les fleches qu'a l'interieur de sa boite.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      const isK = e.key === 'k' || e.key === 'K';
      if (!isK) return;
      if (!(e.metaKey || e.ctrlKey)) return;
      e.preventDefault();
      setOpen((prev) => !prev);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);
}

function useServiceWorkerRegistration() {
  // Enregistre le service worker du Cockpit pour activer la PWA installable +
  // les push notifications. Portée limitée à /admin : le site public n'est
  // jamais contrôlé par lui. Le SW (public/sw.js) ne garde aucune page de
  // l'admin sur l'appareil et affiche les notifications push reçues.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) return;
    const onLoad = () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/admin' })
        .catch((err) => {
          Sentry.captureException(err, { tags: { context: 'cockpit-sw-register' } });
        });
    };
    if (document.readyState === 'complete') onLoad();
    else window.addEventListener('load', onLoad, { once: true });
    return () => window.removeEventListener('load', onLoad);
  }, []);
}

function AdminSidebar({
  pathname,
  onOpenPalette,
}: {
  pathname: string;
  onOpenPalette: () => void;
}) {
  const mac = useEstUnMac();
  return (
    <aside
      aria-label="Navigation administration"
      className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col bg-white border-r border-black/6 z-30"
    >
      <div className="px-6 pt-8 pb-6">
        <p className="font-serif italic text-[20px] leading-none text-foreground">NFI Cockpit</p>
        <p className="text-[11px] tracking-widest uppercase text-foreground/45 mt-2 font-medium">
          Administration
        </p>
      </div>

      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={onOpenPalette}
          aria-label="Ouvrir la recherche du Cockpit (Cmd + K)"
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] text-foreground/55 bg-black/3 hover:bg-black/5 hover:text-foreground transition"
        >
          <Search className="w-[16px] h-[16px]" aria-hidden="true" />
          <span className="flex-1 text-left font-medium">Rechercher</span>
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded-sm bg-white text-foreground/55 border border-black/6">
            <span aria-hidden="true">{mac ? '⌘' : 'Ctrl'}</span>
            <span className="sr-only">{mac ? 'Commande plus ' : 'Contrôle plus '}</span>
            K
          </kbd>
        </button>
      </div>

      <nav className="flex-1 px-3 py-2 space-y-1" role="navigation">
        {NAV.map(({ href, label, icon: Icon, match }) => {
          const isActive = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              prefetch
              aria-current={isActive ? 'page' : undefined}
              className={[
                'flex items-center gap-3 px-3 py-2.5 rounded-xl text-[14px] font-medium transition',
                isActive
                  ? 'bg-linear-to-br from-[#8a8e95]/12 to-[#ff8c42]/8 text-foreground border border-[#8a8e95]/30'
                  : 'text-foreground/60 hover:bg-black/3 hover:text-foreground',
              ].join(' ')}
            >
              <Icon className={`w-[18px] h-[18px] ${isActive ? 'text-[#8a8e95]' : ''}`} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="px-6 pb-8 pt-4 border-t border-black/6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[12px] text-foreground/45 hover:text-foreground/80 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Retour au site
        </Link>
      </div>
    </aside>
  );
}

function AdminBottomNav({ pathname }: { pathname: string }) {
  return (
    <nav
      aria-label="Navigation administration mobile"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-black/6 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 max-w-[640px] mx-auto">
        {NAV.map(({ href, label, icon: Icon, match }) => {
          const isActive = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              prefetch
              aria-current={isActive ? 'page' : undefined}
              className={[
                'flex flex-col items-center gap-0.5 py-2.5 transition',
                isActive ? 'text-[#8a8e95]' : 'text-foreground/45',
              ].join(' ')}
            >
              <Icon className="w-[22px] h-[22px]" aria-hidden="true" />
              <span className={['text-[11px] tracking-tight', isActive ? 'font-semibold' : 'font-medium'].join(' ')}>
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

// La plateforme n'existe que dans le navigateur. La lire pendant le rendu
// donnait « Ctrl » côté serveur et « ⌘ » sur un Mac : React voyait deux textes
// différents à l'hydratation (erreur #418, relevée en production le 2026-11-03).
// useSyncExternalStore rend la valeur du serveur pendant l'hydratation, puis
// celle du navigateur juste après, sans erreur. La plateforme ne change pas :
// il n'y a rien à écouter.
function ecouterRien(): () => void {
  return () => {};
}

function estUnMac(): boolean {
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ??
    navigator.platform ??
    '';
  return /mac|iphone|ipad/i.test(platform);
}

function useEstUnMac(): boolean {
  return useSyncExternalStore(ecouterRien, estUnMac, () => false);
}
