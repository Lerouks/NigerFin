import type { Metadata } from 'next';
import Link from 'next/link';
import { CarteDuree } from '@/components/nfi-plus/CarteDuree';
import { Coche, DeuxTons, MoyensDePaiement, Phrases, Questions } from '@/components/nfi-plus/elements';
import { BandeauMembre } from '@/components/nfi-plus/EtatDuLecteur';
import { DUREES, PHRASE_DES_MOYENS, PHRASE_DES_PRIX, PRIX_UN_MOIS, prixFr } from '@/components/nfi-plus/offre';
import { metadonneesDePage } from '@/lib/metadonnees';

export const revalidate = 3600;

export const metadata: Metadata = metadonneesDePage({
  titre: 'Tarifs NFI+',
  // Sous 160 signes, pour que Google ne coupe pas la fin (23/12/2026) ; les
  // prix sont lus dans l'offre, jamais recopiés.
  description: `${PHRASE_DES_PRIX} Vous payez une seule fois : rien n’est prélevé ensuite.`,
  chemin: '/plus/tarifs',
  descriptionPartage: `Dès ${prixFr(PRIX_UN_MOIS)} pour un mois. ${PHRASE_DES_MOYENS} Rien n’est prélevé ensuite.`,
  // L'image de partage est celle de opengraph-image.tsx, à côté.
  image: false,
});

/**
 * Ce qui est ouvert, au compte gratuit et à NFI+ ; la newsletter par son nom (19/12/2026).
 * Le PDF d'un résultat est réservé à NFI+, même dans un simulateur gratuit : la ligne
 * le dit depuis le 28/12/2026 (décision du propriétaire).
 */
const LIGNES: { quoi: string; gratuit: string | boolean; plus: string | boolean }[] = [
  { quoi: 'Articles gratuits', gratuit: true, plus: true },
  { quoi: 'Simulateurs gratuits', gratuit: true, plus: true },
  { quoi: 'Le\u00a0Relevé\u00a0NFI', gratuit: 'Le début', plus: 'En entier' },
  { quoi: 'Articles réservés', gratuit: false, plus: true },
  { quoi: 'Simulateurs avancés', gratuit: false, plus: true },
  { quoi: 'PDF des simulateurs', gratuit: false, plus: true },
  { quoi: 'Leçons réservées', gratuit: false, plus: true },
];

/**
 * Trois colonnes, resserrées sur les petits téléphones : chaque intitulé tient sur
 * une ligne (« Simulateurs avancés » se coupait sur l'iPhone SE, 07/12/2026).
 */
const COLONNES =
  'grid grid-cols-[1fr_3.25rem_3.25rem] items-center gap-1.5 px-3 py-4 min-[360px]:grid-cols-[1fr_3.75rem_3.75rem] min-[400px]:grid-cols-[1fr_4.5rem_4.5rem] min-[400px]:gap-2 min-[400px]:px-4 sm:grid-cols-[1fr_8rem_8rem] sm:px-5';

function Case({ v }: { v: string | boolean }) {
  if (v === true)
    return (
      <>
        <Coche className="mx-auto text-white" />
        <span className="sr-only">Oui</span>
      </>
    );
  if (v === false)
    return (
      <>
        <span className="mx-auto block h-px w-3 bg-white/30" aria-hidden="true" />
        <span className="sr-only">Non</span>
      </>
    );
  return <span className="text-[12px] font-medium leading-tight text-white sm:text-[14px]">{v}</span>;
}

/**
 * Les tarifs de NFI+, version V3 « tout en noir » choisie par le propriétaire le 07/12/2026
 * (à la place de la V2) : les durées, puis le compte gratuit et NFI+ côte à côte,
 * puis les questions, sur le même fond noir que la page NFI+.
 */
export default function TarifsPlus() {
  return (
    <main className="bg-[#111]">
      <BandeauMembre />
      <div className="mx-auto max-w-5xl px-5 pt-8 text-center">
        <Link href="/plus" className="-my-3 inline-block py-3 text-[14px] text-white/55 underline underline-offset-4">
          Tout savoir sur NFI+
        </Link>
      </div>

      <section className="px-5 pb-20 pt-10 text-center sm:pt-14">
        <h1 className="text-[clamp(1.75rem,8.8vw,2.25rem)] font-bold leading-[1.06] tracking-[-0.025em] text-white sm:text-[3.5rem]">
          <DeuxTons haut="Choisissez le rythme" bas="qui vous convient." sombre />
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-[17px] leading-[1.7] text-white/60">
          <Phrases texte="Vous payez une seule fois. Rien n’est prélevé ensuite." />
        </p>
        <div className="mx-auto mt-14 grid max-w-5xl gap-5 md:grid-cols-3 md:items-stretch">
          {DUREES.map((d) => (
            <CarteDuree key={d.cycle} d={d} />
          ))}
        </div>
        <MoyensDePaiement className="mt-10" sombre />
      </section>

      <section className="border-t border-white/10 px-5 py-20 text-center sm:py-24">
        <h2 className="text-[clamp(1.5rem,8vw,1.75rem)] font-bold leading-[1.12] tracking-[-0.015em] text-white sm:text-[2.5rem]">
          <DeuxTons haut="Gratuit ou NFI+," bas="ce qui change." sombre />
        </h2>
        <div className="mx-auto mt-12 max-w-2xl overflow-hidden rounded-2xl border border-white/12 bg-white/[0.03] text-left">
          <div className={`${COLONNES} bg-white/[0.06] text-[13px] font-semibold text-white/60 sm:text-[14px]`}>
            <span>Ce qui est ouvert</span>
            <span className="text-center">Gratuit</span>
            <span className="text-center text-white">NFI+</span>
          </div>
          {LIGNES.map((l) => (
            <div key={l.quoi} className={`${COLONNES} border-t border-white/8`}>
              <span className="text-[13px] text-white min-[360px]:text-[14px] min-[400px]:text-[15px]">{l.quoi}</span>
              <span className="text-center">
                <Case v={l.gratuit} />
              </span>
              <span className="text-center">
                <Case v={l.plus} />
              </span>
            </div>
          ))}
        </div>
        <p className="mx-auto mt-6 max-w-xl text-[15px] leading-[1.65] text-white/60">
          <Phrases texte={`Le compte gratuit ne coûte rien. NFI+ commence à ${prixFr(PRIX_UN_MOIS)} pour un mois.`} />
        </p>
      </section>

      <section className="border-y border-white/10 px-5 py-20 text-center sm:py-24">
        <h2 className="text-[clamp(1.5rem,8vw,1.75rem)] font-bold leading-[1.12] tracking-[-0.015em] text-white sm:text-[2.5rem]">
          <DeuxTons haut="Une question ?" bas="On lève les doutes." sombre />
        </h2>
        <div className="mt-10">
          <Questions />
        </div>
      </section>
    </main>
  );
}
