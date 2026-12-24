'use client';

import { useState } from 'react';
import { signalerErreur } from '@/lib/sentry-navigateur';
import { Download, Lock, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { souder } from '@/lib/soudure-lignes';
import type { PdfExportOptions } from '@/hooks/usePdfExport';
import { usePdfExport } from '@/hooks/usePdfExport';

/** Extrait le slug du simulateur depuis l'URL courante (ex : /simulateurs/emprunt -> emprunt). */
function extractToolSlug(pathname: string | null): string {
  if (!pathname) return 'simulateur';
  const match = pathname.match(/\/simulateurs\/([^/?#]+)/);
  return match?.[1] ?? 'simulateur';
}

interface PdfDownloadButtonProps {
  /**
   * Contenu du PDF. Une fonction est appelée au clic seulement : la lettre et
   * l'échéancier ne sont pas recalculés à chaque mouvement de la molette.
   */
  options: PdfExportOptions | (() => PdfExportOptions);
  hasResults: boolean;
}

export function PdfDownloadButton({ options, hasResults }: PdfDownloadButtonProps) {
  const { isSignedIn, userRole } = useAuth();
  const { generate } = usePdfExport();
  const pathname = usePathname();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isPremium = isSignedIn && (userRole === 'premium' || userRole === 'admin');
  const toolSlug = extractToolSlug(pathname);

  if (!hasResults) return null;

  const handleDownload = async () => {
    if (!isPremium) return;
    setLoading(true);
    setError(null);

    try {
      const o = typeof options === 'function' ? options() : options;
      // Vérification de l'accès NFI+, référence stable du PDF, copie en base
      const res = await fetch('/api/tools/pdf-create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toolSlug,
          title: o.title,
          eyebrow: o.eyebrow,
          params: o.params,
          results: o.results,
          table: o.table ? { head: o.table.head, body: o.table.body } : undefined,
          recommendations: o.recommendations,
        }),
      });
      if (res.status === 401) {
        setError('Veuillez vous connecter.');
        return;
      }
      if (res.status === 403) {
        setError('Le PDF est réservé aux membres NFI+.');
        return;
      }
      if (!res.ok) {
        setError('Erreur de génération.');
        return;
      }

      const payload = (await res.json()) as {
        ok: boolean;
        reference?: string;
        recipientCivility?: 'M.' | 'Mme' | null;
        recipientName?: string;
      };

      await generate({
        ...o,
        slug: toolSlug,
        reference: payload.reference,
        recipientCivility: payload.recipientCivility ?? null,
        recipientName: payload.recipientName ?? '',
      });
    } catch (err) {
      signalerErreur(err, { tags: { context: 'pdf-download' } });
      const msg = err instanceof Error ? err.message : 'Erreur inconnue';
      setError(`Erreur génération PDF, ${msg.slice(0, 80)}`);
    } finally {
      setLoading(false);
    }
  };

  // Le message s'affichait seulement au survol de la souris : invisible sur
  // téléphone. Il est désormais écrit sous le bouton, sur tous les écrans,
  // avec le lien du mur NFI+ (accord du propriétaire du 10/12/2026).
  if (!isPremium) {
    return (
      <div className="w-full">
        <button
          disabled
          className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-gray-100 text-gray-500 cursor-not-allowed text-[14px] border border-black/4"
        >
          <Lock className="w-4 h-4" />
          Télécharger en PDF
        </button>
        <p className="mt-2 text-center text-[13px] leading-normal text-gray-500">
          {souder('Le PDF est réservé aux membres NFI+.')}
        </p>
        <div className="text-center">
          <Link
            href="/plus/tarifs"
            className="inline-flex min-h-[44px] items-center text-[13px] font-semibold text-[#111] underline underline-offset-4"
          >
            Rejoindre NFI+
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <button
        onClick={handleDownload}
        disabled={loading}
        className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#111] text-white hover:bg-[#333] transition-colors text-[14px] disabled:opacity-60"
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Download className="w-4 h-4" />
        )}
        {loading ? 'Génération du PDF…' : 'Télécharger en PDF'}
      </button>
      {error && (
        <p className="text-red-500 text-[12px] mt-2 text-center">{error}</p>
      )}
    </div>
  );
}
