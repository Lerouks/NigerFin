import type { LegalSection } from '@/lib/legal-sections';
import { LegalIntroBlock } from '@/components/LegalIntroBlock';
import { classeJustifie, texteJustifie } from '@/components/TexteJustifie';
import { ReglageJustifie } from '@/components/ReglageJustifie';
// Titres des sections : apostrophe typographique et insécable avant « ? », comme
// le texte (« Qu'est-ce qu'un cookie ? » s'affichait avec des apostrophes droites).
import { typographier } from '@/lib/typographie';
import { empreinte, titre } from '@/lib/justifie/regles';
import { HabillagePreLancement } from '@/components/coming-soon/HabillagePreLancement';
import { paragrapheFr, premierDuMois } from '@/lib/typographie-fr';

/**
 * « Dernière mise à jour : 1er décembre 2026 », datée à l'heure de Niamey. Le
 * serveur tourne en UTC : sans fuseau, une section enregistrée entre minuit et
 * 1 h à Niamey affichait la veille, et le 1er du mois devenait le dernier jour
 * du mois précédent (constat du 23/12/2026). Insécable avant le deux-points et
 * fin soudée : si la ligne passe à la ligne, la date n'y reste jamais seule.
 */
export function mentionMiseAJour(date: Date): string {
  const jour = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Niamey' });
  return paragrapheFr(`Dernière mise à jour : ${premierDuMois(jour)}`);
}

interface FallbackSection {
  heading: string;
  text: string;
}

interface DynamicLegalPageProps {
  title: string;
  introParagraphs?: string[];
  initialSections?: LegalSection[];
  fallbackSections?: FallbackSection[];
  /**
   * Sections fixes, écrites dans le code, affichées après les autres même quand
   * le texte de la page vient de la base (l'admin ne les édite pas) : par
   * exemple un crédit photo avec ses liens.
   */
  annexe?: React.ReactNode;
}

export function DynamicLegalPage({ title, introParagraphs, initialSections, fallbackSections, annexe }: DynamicLegalPageProps) {
  const sections = initialSections && initialSections.length > 0 ? initialSections : null;
  const useFallback = !sections && fallbackSections && fallbackSections.length > 0;

  const bodyClass = `${classeJustifie} text-gray-600 text-[15px] leading-[1.8] whitespace-pre-line`;

  // Tout changement du texte remonte le régleur : React ne retouche jamais des
  // nœuds de texte que ses soudures ont déplacés.
  const cleTexte = empreinte(
    JSON.stringify([introParagraphs, (sections ?? fallbackSections ?? []).map((s) => [s.heading, s.text])]),
  );

  const lastUpdated = sections && sections.length > 0
    ? (() => {
        try {
          const timestamps = sections.map((s) => new Date(s.updated_at).getTime()).filter((t) => !isNaN(t));
          return timestamps.length > 0 ? new Date(Math.max(...timestamps)) : null;
        } catch { return null; }
      })()
    : null;

  return (
    <HabillagePreLancement>
      <div className="min-h-screen bg-background">
        {/* Fond clair, sans degrade decoratif : le noir est reserve aux chiffres. */}
        <section className="bg-background border-b border-black/8 py-14 md:py-16">
          <div className="@container max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* 26 px sous 360 px : « Conditions / générales d’utilisation » y tient en deux lignes, jamais un mot seul dessous. */}
            {/* Sur téléphone et iPad en hauteur, titres au centre (le propriétaire, 07/12/2026) ; le texte reste justifié. */}
            {/* Sous 300 px de colonne (texte agrandi sur téléphone), la taille suit la colonne : le plus long
                groupe soudé, « générales d’utilisation », mesure 10,8 fois la taille du texte (11/12/2026). */}
            <h1 className="text-center lg:text-left text-[length:min(26px,calc(100cqi/10.9))] min-[360px]:text-3xl md:text-4xl font-bold tracking-tight text-[#111]">
              {titre(typographier(title), { derniers: true })}
            </h1>
          </div>
        </section>

        <section className="py-16 md:py-20">
          {/* Sur téléphone, 29 px du bord de l'écran au texte (12 + 1 + 16), comme les grands sites
              (Stripe 32, New York Times 31) : 37 px serraient le texte (le propriétaire, 12/12/2026). */}
          <div className="max-w-3xl mx-auto px-3 sm:px-6 lg:px-8">
            <ReglageJustifie key={cleTexte} className="bg-white rounded-xl p-4 sm:p-7 md:p-10 border border-black/6">
              {introParagraphs && introParagraphs.length > 0 && (
                <LegalIntroBlock paragraphs={introParagraphs} />
              )}
              {sections ? (
                <div className="space-y-10 max-w-prose">
                  {sections.map((section) => (
                    <div key={section.id}>
                      <h2 className="text-center lg:text-left text-lg min-[360px]:text-xl font-bold mb-3" data-titre="">
                        {titre(typographier(section.heading))}
                      </h2>
                      <div className={bodyClass} data-justifie="">{texteJustifie(section.text)}</div>
                    </div>
                  ))}
                </div>
              ) : useFallback && fallbackSections ? (
                <div className="space-y-10 max-w-prose">
                  {fallbackSections.map((section, index) => (
                    <div key={index}>
                      <h2 className="text-center lg:text-left text-lg min-[360px]:text-xl font-bold mb-3" data-titre="">
                        {titre(typographier(section.heading))}
                      </h2>
                      <div className={bodyClass} data-justifie="">{texteJustifie(section.text)}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-center py-12">Contenu en cours de mise à jour.</p>
              )}

              {annexe && <div className="mt-10 space-y-10 max-w-prose">{annexe}</div>}

              {lastUpdated && (
                <div className="mt-8 text-center">
                  <p className="text-[12px] text-gray-500">{mentionMiseAJour(lastUpdated)}</p>
                </div>
              )}
            </ReglageJustifie>
          </div>
        </section>
      </div>
    </HabillagePreLancement>
  );
}
