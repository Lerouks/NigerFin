import type { Metadata } from 'next';
import Link from 'next/link';
import { souder } from '@/lib/soudure-lignes';
import { CarteDuree } from '@/components/nfi-plus/CarteDuree';
import { DeuxTons, ECRAN_DU_TELEPHONE, Phrases, Questions } from '@/components/nfi-plus/elements';
import { EcranDuSite, Iphone } from '@/components/nfi-plus/Iphone';
import { DejaMembre } from '@/components/nfi-plus/EtatDuLecteur';
import { DUREES, OUVRE, PRIX_UN_MOIS, prixFr } from '@/components/nfi-plus/offre';
import { metadonneesDePage } from '@/lib/metadonnees';

export const revalidate = 3600;

export const metadata: Metadata = metadonneesDePage({
  // Sans « | NFI REPORT » : avec, le titre dépassait 60 signes et Google le
  // coupait (titreOnglet n'ajoute la marque que si elle tient). Google affiche
  // déjà le nom du site au-dessus du titre.
  titre: 'NFI+ : articles, newsletter, simulateurs et leçons',
  // La newsletter par son nom, comme dans les accès de la page (offre.ts).
  description: `Les articles réservés, le Relevé NFI en entier, les simulateurs avancés et les leçons réservées de NFI REPORT. Dès ${prixFr(PRIX_UN_MOIS)} pour un mois.`,
  chemin: '/plus',
  titrePartage: 'NFI+ : la connaissance, votre meilleur capital',
});

const TARIFS = '/plus/tarifs';

/**
 * La case de chaque accès dans la grille du téléphone : sur deux colonnes
 * (tablette) comme sur trois (ordinateur), les deux accès d'une même rangée
 * partent de la même ligne, même quand l'un a une ligne de texte de plus. Avant
 * le 23/12/2026, chaque colonne était centrée à part : 13 px d'écart entre les
 * titres sur iPad et à 1280 px. Sur téléphone, une seule colonne, dans l'ordre.
 */
const PLACE_DES_ACCES = [
  'sm:col-start-1 sm:row-start-2',
  'sm:col-start-1 sm:row-start-3',
  'sm:col-start-2 sm:row-start-2 lg:col-start-3',
  'sm:col-start-2 sm:row-start-3 lg:col-start-3',
];

/** Un accès de NFI+, autour du téléphone : centré sur tous les écrans. */
function Acces({ titre, texte, className = '' }: { titre: string; texte: string; className?: string }) {
  return (
    <div className={className}>
      <h2 className="text-[19px] font-semibold text-white sm:text-[21px]">{titre}</h2>
      <p className="mx-auto mt-2 max-w-[22rem] text-[15px] leading-[1.65] text-white/60 sm:text-[16px]">
        <Phrases texte={texte} />
      </p>
    </div>
  );
}

/**
 * La page NFI+, version V3 « tout en noir » choisie par le propriétaire le 07/12/2026 (à la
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
          {/* La phrase « Pour les jeunes qui veulent savoir, agir et investir » redisait le manifeste plus bas (26/12/2026). */}
          <Phrases texte="Analyses, newsletter, simulateurs et leçons sur l’économie ouest-africaine : tout est dans NFI+." />
        </p>
        <Link href={TARIFS} className="mt-10 inline-flex h-14 items-center rounded-full bg-white px-10 text-[16px] font-semibold text-[#111] transition-colors hover:bg-white/90">
          Rejoindre NFI+
        </Link>
        <p className="mt-4 text-[14px] text-white/50">{souder(`Dès ${prixFr(PRIX_UN_MOIS)} pour un mois`)}</p>
        <DejaMembre suite="/plus" className="mt-2" />

        {/* Le téléphone au centre ; les quatre accès autour sur ordinateur, dessous ailleurs.
            Sur ordinateur, les deux rangées d'accès se tiennent au milieu de la hauteur du
            téléphone : les rangées vides du haut et du bas prennent le reste. */}
        <div className="mx-auto mt-16 grid max-w-6xl gap-12 sm:mt-20 sm:grid-cols-2 sm:gap-x-10 lg:grid-cols-[1fr_auto_1fr] lg:grid-rows-[1fr_auto_auto_1fr] lg:gap-x-14">
          <div className="flex justify-center sm:col-span-2 sm:row-start-1 lg:col-span-1 lg:col-start-2 lg:row-span-4">
            {/* Sous 320 px (texte agrandi), le téléphone prend la largeur de sa colonne. */}
            <Iphone className="w-[280px] max-[319px]:w-full sm:w-[320px]">
              <EcranDuSite src={ECRAN_DU_TELEPHONE} alt="Un article réservé de NFI REPORT" sizes="(max-width: 640px) 280px, 320px" priority />
            </Iphone>
          </div>
          {OUVRE.map((o, i) => (
            <Acces key={o.titre} titre={o.titre} texte={o.texte} className={PLACE_DES_ACCES[i]} />
          ))}
        </div>
      </section>

      {/* Sur téléphone, la taille suit la largeur : « savoir, agir et investir. » (10,25 em,
          mesuré) tient sur une ligne jusqu'à 320 px, au lieu de laisser « et investir. » seul. */}
      <section className="@container bg-white px-5 py-24 text-center sm:py-32">
        <p className="text-[length:min(2rem,calc(100cqi/10.6))] font-bold leading-[1.08] tracking-[-0.02em] text-[#111] sm:text-[3.5rem] lg:text-[4.25rem]">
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
        <Link href={TARIFS} className="-mb-[11px] mt-[29px] inline-block py-3 text-[15px] font-semibold text-white underline underline-offset-4">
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

      {/* « Personne ne peut vous prendre » (14,7 em, mesuré) sur une ligne à toutes les
          largeurs, comme sur ordinateur : avant le 23/12/2026, « Personne » restait seul
          en tête sur téléphone et sur iPad. Ni « ne » ni « peut » ne finissent une ligne. */}
      <section className="@container border-y border-white/10 px-5 py-24 text-center sm:py-32">
        <p className="text-[length:min(1.75rem,calc(100cqi/15.2))] font-bold leading-[1.1] tracking-[-0.02em] text-white sm:text-[length:min(3.25rem,calc(100cqi/15.2))]">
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
