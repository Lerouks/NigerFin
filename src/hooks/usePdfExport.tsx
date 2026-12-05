'use client';

import { useCallback } from 'react';
import type { LettrePdf, TableauPdf } from '@/components/pdf/lettre';
import { premierDuMois } from '@/lib/typographie-fr';

/**
 * Export PDF des simulateurs, avec import dynamique de @react-pdf/renderer.
 *
 * Pourquoi l'import dynamique : @react-pdf/renderer et ToolPdfDocument pèsent
 * environ 400 à 500 Ko compressés, inutiles tant que l'abonné ne clique pas
 * « Télécharger en PDF ». Ils arrivent dans un morceau à part, au clic.
 *
 * Le document (maquette B « La lettre », 01/12/2026) charge ses polices et le
 * QR code du simulateur depuis le site lui-même (public/fonts/pdf, public/pdf/qr).
 */

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/** « 1er décembre 2026 à 14 h 10 », à l'heure du lecteur. */
function dateDuDocument(): string {
  const maintenant = new Date();
  const jour = premierDuMois(maintenant.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }));
  const minutes = String(maintenant.getMinutes()).padStart(2, '0');
  return `${jour} à ${maintenant.getHours()} h ${minutes}`;
}

function isoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export interface PdfExportOptions {
  title: string;
  eyebrow?: string;
  params: { label: string; value: string }[];
  results: { label: string; value: string }[];
  /** Tableau de la page 2 ; seuls `head` et `body` partent au serveur avec la demande de référence. */
  table?: TableauPdf;
  recommendations?: string[];
  /** Phrase, chiffres, graphique et points à retenir de la page 1 (src/components/pdf/lettre.ts). */
  lettre?: LettrePdf;
  /** Simulateur d'origine, lu dans l'adresse par PdfDownloadButton. */
  slug?: string;
  /** Civilité du client Premium (M. ou Mme), donnée par /api/tools/pdf-create. */
  recipientCivility?: 'M.' | 'Mme' | null;
  /** Nom de famille du client Premium. */
  recipientName?: string;
  /** Référence stable NFI-AAAA-NNNN (compteur par utilisateur). */
  reference?: string;
}

export function usePdfExport() {
  const generate = useCallback(async (opts: PdfExportOptions) => {
    const [{ pdf }, { ToolPdfDocument, registerPdfFonts, TITRES_PDF }] = await Promise.all([
      import('@react-pdf/renderer'),
      import('@/components/pdf/ToolPdfDocument'),
    ]);

    const origine = window.location.origin;
    registerPdfFonts(origine);

    const data = {
      title: opts.title,
      eyebrow: opts.eyebrow,
      params: opts.params,
      results: opts.results,
      table: opts.table,
      recommendations: opts.recommendations,
      generatedAt: dateDuDocument(),
      recipientCivility: opts.recipientCivility ?? null,
      recipientName: opts.recipientName ?? '',
      reference: opts.reference,
      slug: opts.slug,
      lettre: opts.lettre,
      qr: opts.slug ? `${origine}/pdf/qr/${opts.slug}.png` : undefined,
    };

    const blob = await pdf(<ToolPdfDocument data={data} />).toBlob();
    const url = URL.createObjectURL(blob);

    const titre = (opts.slug && TITRES_PDF[opts.slug]) || opts.title;
    const lien = document.createElement('a');
    lien.href = url;
    lien.download = `nfireport-${slugify(titre)}-${isoDate()}.pdf`;
    document.body.appendChild(lien);
    lien.click();
    document.body.removeChild(lien);

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  return { generate };
}
