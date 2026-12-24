/**
 * Le contenu d'un numéro du Relevé NFI, la newsletter du lundi. Le propriétaire l'a renommée le 19/12/2026
 * (« Le Brief » est déjà le nom d'une newsletter de Jeune Afrique) ; le code garde le mot brief.
 *
 * Design validé par le propriétaire le 14/12/2026 (« Je valide »), « la quintessence des trois » :
 * ce que Morning Brew, Finimize et Aktionnaire font de mieux, sur la une retravaillée.
 * Rangé dans `content.brief` de la table newsletter_issues ; un numéro qui l'a est rendu
 * par src/emails/brief/rendu.ts, les anciens numéros gardent l'ancien gabarit.
 *
 * Choix du propriétaire du 19/12/2026, sur les maquettes du 17/12 : après l'info de la semaine,
 * trois rubriques de brèves chaque semaine (le Niger, puis l'Afrique de l'Ouest, puis le
 * monde), six cases de marchés avec l'or et le pétrole, une photo par rubrique, et le crédit
 * gravé en bas à droite de la photo.
 *
 * Tous les textes sont du texte simple : le rendu se charge de la typographie
 * (insécables, fins de ligne, une phrase par ligne) et de l'échappement HTML.
 */

/** Une image du numéro : adresse publique (bucket newsletter-assets), description et crédit. */
export interface BriefPhoto {
  url: string;
  /** Ce que montre l'image, lu quand la messagerie bloque les images. */
  alt: string;
  /** « Photo : DGI », « Image : RTN ». Vide si la source n'est pas connue. */
  credit?: string;
  /**
   * La même photo, le crédit gravé en bas à droite (choix du 19/12/2026) : l'admin la
   * fabrique seul dès qu'un crédit est tapé. Sans elle, le crédit s'écrit sous la photo.
   */
  urlCreditGrave?: string;
}

/** La rubrique d'une brève. Dans le mail : le Niger, puis l'Afrique de l'Ouest, puis le monde. */
export type ZoneBreve = 'niger' | 'afrique' | 'monde';

/** Les rubriques dans l'ordre du mail, du plus proche au plus lointain (choix du 19/12/2026). */
export const ZONES: readonly ZoneBreve[] = ['niger', 'afrique', 'monde'];

/** Une brève : sa rubrique, un titre, deux ou trois phrases ; la première de sa rubrique a la photo. */
export interface BriefBreve {
  /** Absente dans un brouillon d'avant le 19/12/2026 : la brève va alors dans « En bref », en fin de liste. */
  zone?: ZoneBreve;
  photo?: BriefPhoto;
  titre: string;
  texte: string;
}

/** Une case des marchés : le chiffre de clôture du vendredi et sa variation sur une semaine. */
export interface BriefTuile {
  /** Ce que mesure le chiffre : « BRVM Composite ». */
  nom: string;
  /** La précision dessous : « Bourse d’Abidjan », « action, en FCFA ». */
  sous: string;
  /** Le chiffre tel qu'il s'affiche, écrit à la française : « 483,06 ». */
  valeur: string;
  /** Variation sur une semaine, en pour cent. null quand on ne la connaît pas : pas de pastille. */
  variation: number | null;
}

export interface BriefContenu {
  version: 1;

  /** La citation du lundi : la même phrase, le même texte et le même portrait que le post du jour. */
  citation: {
    texte: string;
    auteur: string;
    /** Le texte du post, sous la citation. */
    commentaire: string;
    /** Le portrait en noir et blanc, fondu dans le noir de la une. */
    portrait?: BriefPhoto;
  };

  /** Les deux phrases d'accueil sous « Bonjour. ». */
  bonjour: string;

  /** « Au programme » : trois titres, ceux du numéro complet. */
  programme: string[];

  marches: {
    tuiles: BriefTuile[];
    /** Quelques phrases courtes qui disent ce que les chiffres veulent dire. */
    resume: string;
    /** Date des clôtures et sources, en petit. */
    note: string;
  };

  /** L'info de la semaine, traitée en profondeur avec ses intertitres. */
  info: {
    photo?: BriefPhoto;
    titre: string;
    /** « Les faits », « Ce que ça change », « À retenir ». */
    parties: Array<{ intertitre: string; texte: string }>;
  };

  /**
   * Les brèves des trois rubriques, deux ou trois chacune. Seule la première brève d'une
   * rubrique montre sa photo : une photo par rubrique.
   */
  breves: BriefBreve[];

  /** « Ce qui arrive cette semaine ». */
  agenda: Array<{
    /** Le chiffre du jour, en noir : « 16 et 17 ». */
    jours: string;
    /** Le mois, en gris : « décembre ». */
    mois: string;
    titre: string;
    texte: string;
  }>;

  /** « Le mot de la semaine » : un mot ou un concept, expliqué simplement. */
  mot?: {
    mot: string;
    definition: string;
    /** Le lien avec l'actualité de la semaine. */
    actualite?: string;
  };
}

/** Un numéro vide, prêt à remplir dans l'éditeur de l'admin. */
export function briefVide(): BriefContenu {
  return {
    version: 1,
    citation: { texte: '', auteur: '', commentaire: '' },
    bonjour: '',
    programme: ['', '', ''],
    marches: {
      tuiles: [
        { nom: 'BRVM Composite', sous: 'Bourse d’Abidjan', valeur: '', variation: null },
        { nom: 'BOA Niger', sous: 'action, en FCFA', valeur: '', variation: null },
        { nom: 'S&P 500', sous: 'Wall Street', valeur: '', variation: null },
        { nom: 'Dollar', sous: 'en FCFA', valeur: '', variation: null },
        { nom: 'Or', sous: 'le gramme, en FCFA', valeur: '', variation: null },
        { nom: 'Pétrole', sous: 'le baril, en dollars', valeur: '', variation: null },
      ],
      resume: '',
      note: '',
    },
    info: {
      titre: '',
      parties: [
        { intertitre: 'Les faits', texte: '' },
        { intertitre: 'Ce que ça change', texte: '' },
        { intertitre: 'À retenir', texte: '' },
      ],
    },
    breves: [],
    agenda: [],
  };
}
