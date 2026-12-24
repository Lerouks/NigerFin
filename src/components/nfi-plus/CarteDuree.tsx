import { souder } from '@/lib/soudure-lignes';
import { prixFr, type Duree } from './offre';

/**
 * Une durée de NFI+ en carte, version V3 « tout en noir » choisie par le propriétaire le
 * 07/12/2026 : sur le fond noir, l'année en blanc et en tête sur téléphone, les
 * autres durées en noir. Le bouton ouvre la page de paiement par une navigation
 * complète, pour qu'elle reçoive son propre nonce CSP, propre à sa requête.
 *
 * Sur tablette tenue en hauteur (768 à 1023 px), les trois cartes sont étroites :
 * marges et petites lignes resserrées, pour que « Vous économisez 10 000 FCFA »
 * tienne sur une ligne (le montant tombait seul à la ligne sur iPad, 07/12/2026).
 */
export function CarteDuree({ d }: { d: Duree }) {
  const an = d.cycle === 'yearly';
  return (
    <div
      className={`@container flex flex-col items-center rounded-2xl px-7 pb-8 pt-7 text-center md:px-4 lg:px-7 ${
        an ? 'order-first bg-white text-[#111] md:order-none' : 'border border-white/12 bg-white/[0.04] text-white'
      }`}
    >
      <p className={`text-[13px] font-semibold ${an ? 'text-gray-500' : 'hidden md:invisible md:block'}`}>Le plus avantageux</p>
      <p className="mt-3 text-[17px] font-semibold">{d.libelle}</p>
      <p className="mt-3 text-[clamp(1.75rem,15cqw,2.75rem)] font-bold leading-none tracking-[-0.02em]">{prixFr(d.prix)}</p>
      {/* Le prix ramené au mois, sauf pour un mois : il y redirait le prix (23/12/2026).
          Sa place reste gardée côte à côte, pour que les boutons s'alignent. */}
      <p
        className={`mt-4 text-[14px] md:text-[13px] lg:text-[14px] ${an ? 'text-gray-500' : 'text-white/60'} ${d.mois > 1 ? '' : 'hidden md:invisible md:block'}`}
      >
        {souder(`Soit ${prixFr(d.mensuel)} par mois`)}
      </p>
      <p className={`mt-1 text-[14px] font-semibold md:text-[13px] lg:text-[14px] ${d.economie ? '' : 'hidden md:invisible md:block'}`}>
        {souder(`Vous économisez ${prixFr(d.economie)}`)}
      </p>
      <a
        href={`/paiement?cycle=${d.cycle}`}
        className={`mt-7 flex h-12 w-full items-center justify-center rounded-full text-[15px] font-semibold transition-colors ${
          an ? 'bg-[#111] text-white hover:bg-black' : 'border border-white/70 text-white hover:bg-white hover:text-[#111]'
        }`}
      >
        Choisir {d.libelle}
      </a>
    </div>
  );
}
