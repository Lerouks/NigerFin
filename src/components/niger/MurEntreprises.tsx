import Image from 'next/image';
import Link from 'next/link';
import { typographieFr } from '@/lib/typographie-fr';

export interface EntrepriseDuMur {
  nom: string;
  slug: string;
  secteur: string;
  ville: string;
  annee: number | null;
  ligne: string | null;
  logo: string | null;
}

/** Nombre de cartes de la dernière rangée où tombe la carte `index` (0 si elle n'y est pas ou si la rangée est pleine). */
function rangeeIncomplete(index: number, nombre: number, colonnes: number): number {
  const reste = nombre % colonnes;
  return reste > 0 && index >= nombre - reste ? reste : 0;
}

/**
 * Forme d'une carte du mur. Le mur ne finit jamais sur une case vide, sur
 * aucun écran : la grille a douze colonnes dès 640 px, une carte en prend six
 * (deux par rangée), quatre sur tablette (trois par rangée) et trois sur
 * ordinateur (quatre par rangée), et les cartes de la dernière rangée se
 * partagent toute la largeur.
 *
 * - Seule sur sa rangée (7 entreprises : de 640 à 767 px et sur tablette),
 *   elle passe en largeur : le logo à gauche, exactement de la largeur d'une
 *   colonne du dessus, le texte à droite, aligné sur le texte de la colonne
 *   voisine. Largeur du logo = une colonne, moins un pixel de bordure :
 *   (largeur de la carte - (colonnes - 1) × écart) / colonnes - 1 px, la
 *   carte mesurant 100 % + ses deux bordures. Écart : 14 px dès 640 px.
 *   Retrait du texte = écart + bordure + marge habituelle (18 px).
 * - À deux ou trois sur la dernière rangée (7 entreprises sur ordinateur :
 *   quatre puis trois, 23/12/2026), elles restent en hauteur, plus larges ;
 *   leur logo garde exactement la largeur de celui d'une carte du dessus
 *   (72 % de sa zone), recalculée sur leur zone à elles : sur ordinateur,
 *   54 % - 13 px à trois, 36 % - 26 px à deux ; sur tablette, 48 % - 17 px
 *   à deux.
 *
 * Sur téléphone, une seule colonne : toutes restent en hauteur. Les noms de
 * classes sont écrits en entier pour que Tailwind les voie.
 */
function formeDeCarte(index: number, nombre: number) {
  const deuxColonnes = rangeeIncomplete(index, nombre, 2);
  const tablette = rangeeIncomplete(index, nombre, 3);
  const ordinateur = rangeeIncomplete(index, nombre, 4);

  const ligne = [
    deuxColonnes === 1 ? 'sm:col-span-12' : 'sm:col-span-6',
    tablette === 1 ? 'md:col-span-12' : tablette === 2 ? 'md:col-span-6' : 'md:col-span-4',
    ordinateur === 1 ? 'lg:col-span-12' : ordinateur === 2 ? 'lg:col-span-6' : ordinateur === 3 ? 'lg:col-span-4' : 'lg:col-span-3',
  ];
  const carte = [
    'flex-col',
    deuxColonnes === 1 ? 'sm:flex-row' : '',
    tablette === 1 ? 'md:flex-row' : 'md:flex-col',
    ordinateur === 1 ? 'lg:flex-row' : 'lg:flex-col',
  ];
  const logo = [
    'h-[104px] border-b',
    deuxColonnes === 1
      ? 'sm:h-auto sm:min-h-[150px] sm:w-[calc(50%_-_7px)] sm:shrink-0 sm:border-b-0 sm:border-r'
      : 'sm:h-[150px]',
    tablette === 1
      ? 'md:h-auto md:min-h-[150px] md:w-[calc((100%_-_26px)/3_-_1px)] md:shrink-0 md:border-b-0 md:border-r'
      : 'md:h-[150px] md:w-auto md:border-b md:border-r-0',
    ordinateur === 1
      ? 'lg:h-auto lg:min-h-[150px] lg:w-[calc(25%_-_11px)] lg:shrink-0 lg:border-b-0 lg:border-r'
      : 'lg:h-[150px] lg:w-auto lg:border-b lg:border-r-0',
  ];
  const boite = [
    'relative block h-[54px] w-[78%] sm:h-[78px] sm:w-[72%]',
    tablette === 2 ? 'md:w-[calc(48%_-_17px)]' : '',
    ordinateur === 2
      ? 'lg:w-[calc(36%_-_26px)]'
      : ordinateur === 3
        ? 'lg:w-[calc(54%_-_13px)]'
        : tablette === 2
          ? 'lg:w-[72%]'
          : '',
  ];
  const texte = [
    'pl-3.5',
    deuxColonnes === 1 ? 'sm:pl-[33px]' : 'sm:pl-[18px]',
    tablette === 1 ? 'md:pl-[33px]' : 'md:pl-[18px]',
    ordinateur === 1 ? 'lg:pl-[33px]' : 'lg:pl-[18px]',
  ];
  const classes = (liste: string[]) => liste.filter(Boolean).join(' ');
  return { ligne: classes(ligne), carte: classes(carte), logo: classes(logo), boite: classes(boite), texte: classes(texte) };
}

/**
 * Le mur de logos de la page Niger (maquette B, 24/11/2026) : un grand logo,
 * ce que fait l'entreprise en une ligne, son secteur, sa ville et son année.
 * Chaque carte mène à la fiche. Une colonne sur téléphone, deux de 640 à
 * 767 px, trois sur tablette, quatre sur ordinateur.
 *
 * Une seule colonne sous 640 px depuis le 05/12/2026 (« oui » du propriétaire sur la
 * planche avant et après) : à deux colonnes, les phrases des cartes se
 * coupaient (« L'électricité » puis « du pays », « Électricité · » puis
 * « Niamey ») et la date passait sous la ville.
 */
export function MurEntreprises({ entreprises }: { entreprises: EntrepriseDuMur[] }) {
  return (
    <ul className="mt-7 grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:gap-3.5">
      {entreprises.map((e, i) => {
        const forme = formeDeCarte(i, entreprises.length);
        return (
          <li key={e.slug} className={forme.ligne}>
            <Link
              href={`/entreprises/${e.slug}`}
              className={`flex h-full ${forme.carte} overflow-hidden rounded-[14px] border border-black/[0.07] bg-white transition-[border-color,transform] duration-150 hover:-translate-y-0.5 hover:border-black/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111]`}
            >
              <span
                className={`flex items-center justify-center border-black/[0.06] px-4 sm:px-7 ${forme.logo}`}
              >
                {e.logo ? (
                  <span className={forme.boite}>
                    <Image
                      src={e.logo}
                      alt={`Logo ${e.nom}`}
                      fill
                      sizes="(max-width: 639px) 70vw, 260px"
                      className="object-contain"
                    />
                  </span>
                ) : (
                  <span aria-hidden="true" className="text-[22px] font-bold text-gray-300">
                    {e.nom}
                  </span>
                )}
              </span>
              <span
                className={`flex min-w-0 flex-1 flex-col gap-1 pb-3.5 pr-3.5 pt-3 sm:pb-[18px] sm:pr-[18px] sm:pt-4 ${forme.texte}`}
              >
                <span className="text-[15px] font-bold leading-tight tracking-[-0.01em] sm:text-[16px]">{e.nom}</span>
                {e.ligne ? (
                  <span className="text-[13px] leading-snug text-gray-700 sm:text-[14px]">
                    {/* Ligne courte dans une carte étroite : seuls les petits mots sont
                        soudés, sinon la ligne entière déborde sur téléphone. */}
                    {typographieFr(e.ligne)}
                  </span>
                ) : null}
                {/* Au moins 12 px entre la ville et l'année ; sans la place, l'année passe
                    dessous (« Électricité · Niamey depuis 1968 » se touchaient presque dans
                    une carte étroite sur iPad, 23/12/2026). */}
                <span className="mt-auto flex flex-wrap justify-between gap-x-3 gap-y-0.5 pt-3 text-[12px] text-gray-500 sm:text-[12.5px]">
                  <span>
                    {/* Le point reste collé au secteur : une ligne ne commence jamais par « · ». */}
                    <span className="whitespace-nowrap">
                      {e.secteur}
                      {e.secteur && e.ville ? ' ·' : null}
                    </span>
                    {e.ville ? (
                      <>
                        {' '}
                        <b className="font-semibold text-[#111]">{e.ville}</b>
                      </>
                    ) : null}
                  </span>
                  {e.annee ? <span>depuis {e.annee}</span> : null}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
