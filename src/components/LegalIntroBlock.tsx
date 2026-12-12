import { classeJustifie, texteJustifie } from '@/components/TexteJustifie';

interface LegalIntroBlockProps {
  paragraphs: string[];
}

/**
 * Bloc d'intro SEO server-rendered au-dessus du contenu DB des pages légales.
 * Garantit un volume de texte indexable même si la DB renvoie peu de sections.
 */
export function LegalIntroBlock({ paragraphs }: LegalIntroBlockProps) {
  return (
    <div className="space-y-5 text-[15px] leading-[1.8] text-gray-600 mb-8 pb-8 sm:mb-12 sm:pb-12 border-b border-black/4">
      {/* La classe sur chaque paragraphe : la règle de base « p { text-wrap: pretty } » l'emporterait sur celle du parent,
          et pretty déplace les coupures que le régleur prévoit (vu dans Safari le 08/12/2026). */}
      {paragraphs.map((p) => (
        <p key={p.slice(0, 32)} className={classeJustifie} data-justifie="">
          {texteJustifie(p)}
        </p>
      ))}
    </div>
  );
}
