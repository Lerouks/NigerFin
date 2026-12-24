import { Soudure } from '@/components/Soudure';
import { paragrapheFr } from '@/lib/typographie-fr';

interface CategoryHeroProps {
  title: string;
  description: string;
  /**
   * Phrase en 14 px sous 340 px de large. Pour une fin soudée qui dépasserait
   * sinon la ligne d'un téléphone de 320 px (288 px utiles) : celle de Finance,
   * « banques, crédit, épargne, investissement. », mesure 296 px en 15 px
   * (03/12/2026).
   */
  descriptionSerree?: boolean;
}

/**
 * En-tete editorial d'une rubrique.
 *
 * Refondu sur FOND CLAIR : le noir est reserve aux chiffres, or ce hero etait un
 * grand bloc noir (bg-[#0d0d0d]) present en tete de six rubriques, avec trois
 * tics visuels cumules qui sont tous bannis :
 *   - un filigrane de grille (hero-grid-pattern),
 *   - un filet en degrade or (divider decoratif),
 *   - un halo flou (blur-3xl).
 * L'eyebrow « Rubrique » / « Découvrir » a aussi ete retire : dire au lecteur
 * qu'une rubrique est une rubrique n'apporte rien. Reste l'essentiel, un titre
 * et une phrase, poses par un simple filet bas de 1 px.
 */
export function CategoryHero({ title, description, descriptionSerree = false }: CategoryHeroProps) {
  return (
    <section className="bg-background border-b border-black/8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight leading-tight text-[#111] wrap-break-word">
          {title}
        </h1>
        {/* La phrase tient sur une ligne sur ordinateur : à 672 px (max-w-2xl),
            celle d'Apprendre passait à la ligne. Le propriétaire, 05/12/2026 : « non meme
            ligne pq tu sautes une ligne ». */}
        <p
          className={`text-gray-600 ${descriptionSerree ? 'text-[14px] min-[340px]:text-[15px]' : 'text-[15px]'} md:text-[16px] mt-3 max-w-4xl leading-relaxed`}
        >
          <Soudure texte={paragrapheFr(description)} />
        </p>
      </div>
    </section>
  );
}
