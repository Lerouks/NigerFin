import type { Metadata, Viewport } from 'next';
import { exigerAdminPage } from '@/lib/admin-auth';
import { AdminShell } from './AdminShell';

// Section sensible : calculée à chaque visite, jamais gardée en cache, avec la
// politique de sécurité à nonce (src/lib/politique-securite.js). Une page en
// cache n'aurait pas le nonce sur ses scripts et ne fonctionnerait plus.
export const dynamic = 'force-dynamic';

// Metadata PWA scope /admin : permet l installation sur ecran d accueil iPhone
// + Android avec icone, splash screen et fenetre standalone.
export const metadata: Metadata = {
  title: { default: 'NFI Cockpit', template: '%s · NFI Cockpit' },
  description: 'Tableau de bord administrateur de NFI REPORT, pour piloter le média depuis le téléphone.',
  manifest: '/manifest.webmanifest',
  applicationName: 'NFI Cockpit',
  appleWebApp: {
    capable: true,
    title: 'NFI Cockpit',
    statusBarStyle: 'default',
    startupImage: ['/icons/apple-touch-icon.png'],
  },
  icons: {
    icon: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  robots: { index: false, follow: false },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#1a1a1a',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await exigerAdminPage();
  return <AdminShell>{children}</AdminShell>;
}
