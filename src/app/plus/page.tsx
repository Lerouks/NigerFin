import type { Metadata } from 'next';
import Link from 'next/link';
import { souder } from '@/lib/soudure-lignes';
import { CarteDuree } from '@/components/nfi-plus/CarteDuree';
import { DeuxTons, Iphone, Phrases, Questions } from '@/components/nfi-plus/elements';
import { DejaMembre } from '@/components/nfi-plus/EtatDuLecteur';
import { DUREES, OUVRE, PRIX_UN_MOIS, prixFr } from '@/components/nfi-plus/offre';
import { IMAGE_DE_PARTAGE } from '@/lib/config';

export const revalidate = 3600;

export const metadata: Metadata = {
  // Sans « | NFI REPORT » : avec, le titre dépassait 60 signes et Google le
  // coupait. Google affiche déjà le nom du site au-dessus du titre.
  title: { absolute: 'NFI+\u00a0: articles, newsletter, simulateurs et leçons' },
  description:
    'Les articles réservés, la newsletter en entier, les simulateurs avancés et les leçons réservées de NFI REPORT. Dès 5 000 FCFA pour un mois.',
  alternates: { canonical: '/plus' },
  openGraph: {
    title: 'NFI+ : la connaissance, votre meilleur capital',
    description:
      'Les articles réservés, la newsletter en entier, les simulateurs avancés et les leçons réservées de NFI REPORT. Dès 5 000 FCFA pour un mois.',
    type: 'website',
    url: '/plus',
    images: [IMAGE_DE_PARTAGE],
  },
};

const TARIFS = '/plus/tarifs';

/** Un accès de NFI+, autour du téléphone : centré sur tous les écrans. */
function Acces({ titre, texte }: { titre: string; texte: string }) {
  return (
    <div>
      <h2 className="text-[19px] font-semibold text-white sm:text-[21px]">{titre}</h2>
      <p className="mx-auto mt-2 max-w-[22rem] text-[15px] leading-[1.65] text-white/60 sm:text-[16px]">
        <Phrases texte={texte} />
      </p>
    </div>
  );
}

/**
 * La page NFI+, version V3 « tout en noir » choisie par Raouf le 07/12/2026 (à la
 * place de la V2) : toute la page sur fond noir, le téléphone au centre et les
 * quatre accès autour, le manifeste en blanc pour rompre, les trois durées avec
 * l'année en blanc, les questions, puis l'appel final. Tout est centré.
 */
export default function PagePlus() {
  return (
    <main className="bg-[#111]">
      <section className="px-5 pb-24 pt-14 text-center sm:pt-20">
        <h1 className="mx-auto max-w-6xl text-[clamp(1.375rem,6.6vw,2.75rem)] font-bold leading-[1.05] tracking-[-0.025em] text-white sm:text-[3.75rem] lg:text-[5rem]">
          <DeuxTons haut="La connaissance," bas="votre meilleur capital." sombre />
        </h1>
        <p className="mx-auto mt-7 max-w-2xl text-[17px] leading-[1.7] text-white/65 sm:text-[20px]">
          <Phrases texte="Pour les jeunes qui veulent savoir, agir et investir en Afrique de l’Ouest. Analyses, newsletter, simulateurs et leçons : tout est dans NFI+." />
        </p>
        <Link href={TARIFS} className="mt-10 inline-flex h-14 items-center rounded-full bg-white px-10 text-[16px] font-semibold text-[#111] transition-colors hover:bg-white/90">
          Rejoindre NFI+
        </Link>
        <p className="mt-4 text-[14px] text-white/50">{souder(`Dès ${prixFr(PRIX_UN_MOIS)} pour un mois`)}</p>
        <DejaMembre suite="/plus" className="mt-2" />

        {/* Le téléphone au centre ; les quatre accès autour sur ordinateur, dessous ailleurs. */}
        <div className="mx-auto mt-16 grid max-w-6xl items-center gap-12 sm:mt-20 sm:grid-cols-2 sm:gap-x-10 lg:grid-cols-[1fr_auto_1fr] lg:gap-14">
          <div className="order-2 space-y-12 lg:order-1">
            {OUVRE.slice(0, 2).map((o) => (
              <Acces key={o.titre} titre={o.titre} texte={o.texte} />
            ))}
          </div>
          <div className="order-1 flex justify-center sm:col-span-2 lg:order-2 lg:col-span-1">
            <Iphone src="/premium/article-nfi-plus.webp" alt="Un article réservé de NFI REPORT" priority />
          </div>
          <div className="order-3 space-y-12">
            {OUVRE.slice(2).map((o) => (
              <Acces key={o.titre} titre={o.titre} texte={o.texte} />
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white px-5 py-24 text-center sm:py-32">
        <p className="text-[2rem] font-bold leading-[1.08] tracking-[-0.02em] text-[#111] sm:text-[3.5rem] lg:text-[4.25rem]">
          <DeuxTons haut="Pour les jeunes :" bas="savoir, agir et investir." />
        </p>
      </section>

      <section className="px-5 py-20 text-center sm:py-28">
        <h2 className="text-[clamp(1.5rem,8.2vw,1.875rem)] font-bold leading-[1.12] tracking-[-0.015em] text-white sm:text-[2.75rem]">
          <DeuxTons haut="Choisissez le rythme" bas="qui vous convient." sombre />
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-[16px] leading-[1.65] text-white/60">
          <Phrases texte="Vous payez une seule fois. Rien n’est prélevé ensuite." />
        </p>
        <div className="mx-auto mt-14 grid max-w-5xl gap-5 md:grid-cols-3 md:items-stretch">
          {DUREES.map((d) => (
            <CarteDuree key={d.cycle} d={d} />
          ))}
        </div>
        <Link href={TARIFS} className="mt-10 inline-block py-px text-[15px] font-semibold text-white underline underline-offset-4">
          Comparer avec le compte gratuit
        </Link>
      </section>

      <section className="border-t border-white/10 px-5 py-20 text-center sm:py-28">
        <h2 className="text-[clamp(1.5rem,8.2vw,1.875rem)] font-bold leading-[1.12] tracking-[-0.015em] text-white sm:text-[2.75rem]">
          <DeuxTons haut="Vos questions," bas="nos réponses." sombre />
        </h2>
        <div className="mt-10">
          <Questions />
        </div>
      </section>

      <section className="border-y border-white/10 px-5 py-24 text-center sm:py-32">
        <p className="text-[clamp(1.5rem,8vw,1.75rem)] font-bold leading-[1.1] tracking-[-0.02em] text-white sm:text-[3.25rem]">
          <DeuxTons haut="Personne ne peut vous prendre" bas="votre connaissance." sombre />
        </p>
        <Link href={TARIFS} className="mt-11 inline-flex h-14 items-center rounded-full bg-white px-10 text-[16px] font-semibold text-[#111] transition-colors hover:bg-white/90">
          Rejoindre NFI+
        </Link>
        <p className="mt-5 text-[14px] text-white/50">{souder(`Dès ${prixFr(PRIX_UN_MOIS)} pour un mois`)}</p>
      </section>
    </main>
  );
}
