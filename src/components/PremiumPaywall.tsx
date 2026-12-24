'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { souder } from '@/lib/soudure-lignes';
import { typographieFr } from '@/lib/typographie-fr';
import { Coche, DeuxTons, ECRAN_DU_TELEPHONE, Iphone, Phrases } from '@/components/nfi-plus/elements';
import { OUVRE, PRIX_UN_MOIS, prixFr } from '@/components/nfi-plus/offre';

/** Le fond sur lequel le mur est posé : la carte blanche d'un article, le gris d'une leçon ou d'un simulateur. */
type Fond = 'blanc' | 'gris';

// Dégradés vers la couleur du fond à opacité nulle : « transparent » passe par
// le gris dans Safari (bande grise vue sur l'ancien mur, 07/12/2026).
const FONDU: Record<Fond, string> = {
  blanc: 'bg-[linear-gradient(to_top,#fff,rgb(255_255_255/0))]',
  gris: 'bg-[linear-gradient(to_top,#fafafa,rgb(250_250_250/0))]',
};

// « est réservé » ne se coupe pas : sur deux lignes, le verbe ne reste jamais
// seul en bout de la première (« Ce simulateur est / réservé… », Android 360).
// Phrases (souder) fait de la fin un seul morceau insécable, « est réservée aux
// membres NFI+. » : jamais « membres NFI+. » seul en dernière ligne. Dans une
// leçon, lecon.module.css le laisse insécable (corrigé le 23/12/2026).
const MESSAGE = {
  article: 'La suite de cet article est\u00a0réservée aux membres NFI+.',
  lecon: 'La suite de cette leçon est\u00a0réservée aux membres NFI+.',
  simulateur: 'Ce simulateur est\u00a0réservé aux membres NFI+.',
};

/**
 * Le mur des contenus réservés, version M2 « poussé plus loin » choisie par
 * le propriétaire le 07/12/2026 : la signature en deux tons, le message, le bouton avant
 * le téléphone (visible sans défiler), puis un article réservé à l'écran et ce
 * qu'ouvre NFI+. Depuis le 10/12/2026 (accord du propriétaire), il ferme aussi les
 * trois simulateurs avancés, à la place de l'ancien encadré « Premium ».
 *
 * Depuis le 01/12/2026 (décision du propriétaire), un compte gratuit n'ouvre plus de
 * contenu réservé : le mur propose NFI+, et la connexion à qui est déjà membre.
 * Après la connexion, il revient sur la page qu'il lisait.
 */
export function PremiumPaywall({
  contenu = 'article',
  fond = 'blanc',
  fondu = true,
  suite,
}: {
  contenu?: keyof typeof MESSAGE;
  fond?: Fond;
  /** Fondu sur le texte qui précède le mur ; la leçon a déjà le sien. */
  fondu?: boolean;
  /** Où revenir après la connexion ; la page lue par défaut. */
  suite?: string;
}) {
  const { isSignedIn } = useAuth();
  const page = usePathname();
  const retour = encodeURIComponent(suite ?? page ?? '/');

  return (
    <div className="relative">
      {fondu && <div className={`pointer-events-none absolute inset-x-0 -top-32 h-32 ${FONDU[fond]}`} aria-hidden="true" />}

      <div className="@container flex flex-col items-center px-2 pb-14 pt-8 text-center">
        <p className="text-[length:min(1.625rem,calc(100cqi/10.4))] font-bold leading-[1.12] tracking-[-0.02em] text-[#111] sm:text-[length:min(2.25rem,calc(100cqi/10.4))]">
          <DeuxTons haut="La connaissance," bas="votre meilleur capital." />
        </p>
        <p className="mx-auto mt-4 max-w-md text-[16px] leading-[1.65] text-gray-600 sm:text-[17px]">
          <Phrases texte={MESSAGE[contenu]} />
        </p>
        <Link
          href="/plus/tarifs"
          className="mt-7 flex h-14 w-full max-w-sm items-center justify-center rounded-full bg-[#111] text-[16px] font-semibold text-white transition-colors hover:bg-black"
        >
          Rejoindre NFI+
        </Link>
        <p className="mt-3 text-[14px] text-gray-500">{souder(`Dès ${prixFr(PRIX_UN_MOIS)} pour un mois`)}</p>
        <p className="mt-2 text-[14px] text-gray-500">
          {isSignedIn ? (
            <Link href="/compte" className="font-semibold text-[#111] underline underline-offset-4">
              Mon compte
            </Link>
          ) : (
            <>
              {typographieFr('Déjà membre ?')}{' '}
              <Link href={`/connexion?next=${retour}`} className="font-semibold text-[#111] underline underline-offset-4">
                Se connecter
              </Link>
            </>
          )}
        </p>

        {/* Le téléphone et la liste forment un seul bloc, centré comme tout ce qui
            précède : deux colonnes à la taille de leur contenu (avant le 23/12/2026, la
            liste prenait le reste de la largeur et le bloc penchait à gauche). */}
        <div className="mt-12 grid w-full max-w-2xl items-center gap-10 sm:grid-cols-[auto_auto] sm:justify-center sm:gap-12">
          {/* Le haut du téléphone seulement, qui sort du fond. Pour un simulateur, le mur
              occupe le haut de la page : son image y est la plus grande et se charge en
              priorité ; sous un article ou une leçon, elle arrive plus bas et attend. */}
          <div className="relative mx-auto h-[300px] w-[200px] overflow-hidden">
            <Iphone src={ECRAN_DU_TELEPHONE} alt="Un article réservé de NFI REPORT" petit priority={contenu === 'simulateur'} />
            <div className={`pointer-events-none absolute inset-x-0 bottom-0 h-24 ${FONDU[fond]}`} aria-hidden="true" />
          </div>
          <ul className="space-y-5 text-center sm:text-left">
            {OUVRE.map((o) => (
              <li key={o.titre} className="flex items-center justify-center gap-2.5 text-[16px] font-semibold text-[#111] sm:justify-start">
                <Coche className="text-[#111]" />
                {o.titre}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
