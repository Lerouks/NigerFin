import type { CSSProperties } from 'react';
import Image from 'next/image';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { typographieFr } from '@/lib/typographie-fr';
import { regleCentre } from '@/components/page/texte-regle';

/** « qui fait avancer l'Afrique » : 11,24 em, « L'information économique » : 12,15 em (Inter 700, -0,025 em). */
const MORCEAUX = ['L’information économique', 'qui fait avancer l’Afrique'] as const;
const LARGEUR_EM = 12.4;

/**
 * Bandeau d'À propos : fond noir, logo NFI, titre et phrase au centre. Remis le
 * 03/12/2026 à la demande du propriétaire (« pq tu as enlever l'ancien truc avec le logo
 * nfi et tout dans qui sommes nous »), sans le trait doré, le quadrillage ni le
 * surtitre doré de l'ancien bandeau (zéro doré, zéro tic de site fait par l'IA).
 * Titre en deux morceaux qui ne se coupent jamais, taille bornée sous 640 px
 * comme dans EnTetePage : jamais deux ou trois mots seuls en dernière ligne.
 */
export function BandeauAPropos() {
  const borne = { '--titre-max': `calc((100vw - 2rem) / ${LARGEUR_EM})` } as CSSProperties;
  return (
    <section className="bg-[#0d0d0d] text-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 text-center" data-reglage-centre="">
        <Image
          src="/logo-about.png"
          alt="NFI REPORT"
          width={160}
          height={114}
          className="mx-auto mb-8 h-auto w-[120px] md:w-[160px]"
          priority
        />
        <p className="mb-3 text-[13px] leading-snug text-white/50">À propos</p>
        <h1
          style={borne}
          className="text-[length:min(1.875rem,var(--titre-max))] sm:text-4xl md:text-5xl font-bold tracking-tight leading-tight"
        >
          {MORCEAUX.map((m, i) => (
            <span key={m}>
              {i > 0 ? ' ' : null}
              <span className="whitespace-nowrap">{typographieFr(m)}</span>
            </span>
          ))}
        </h1>
        <ReglageLignes>
          <p
            className="mt-4 mx-auto max-w-xl text-[15px] md:text-[17px] leading-relaxed text-white/55"
            dangerouslySetInnerHTML={regleCentre('Nous expliquons en français l’économie et la finance du Niger.')}
          />
        </ReglageLignes>
      </div>
    </section>
  );
}
