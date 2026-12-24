/**
 * Shared pagination utilities for API routes.
 */

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/** Numéro de page lu dans l'adresse : 1 par défaut, jamais moins de 1 (« abc », 0 et -1 donnent 1). */
export function numeroDePage(valeur: string | null): number {
  return Math.max(1, parseInt(valeur || '1', 10) || 1);
}

/**
 * Une page au-delà de la fin : quand le total est demandé, la base la refuse
 * (HTTP 416, code PGRST103, vérifié le 25/11/2026). C'est une page vide, pas
 * une panne : la route doit répondre une liste vide, pas une erreur 500.
 */
export function estPageAuDela(erreur: { code?: string } | null | undefined): boolean {
  return erreur?.code === 'PGRST103';
}

/** Parse page/limit from URL search params with safe defaults */
export function parsePagination(searchParams: URLSearchParams): PaginationParams {
  const page = numeroDePage(searchParams.get('page'));
  const rawLimit = parseInt(searchParams.get('limit') || String(DEFAULT_LIMIT), 10) || DEFAULT_LIMIT;
  const limit = Math.min(Math.max(1, rawLimit), MAX_LIMIT);
  const offset = (page - 1) * limit;

  return { page, limit, offset };
}

/** Build a paginated response envelope */
export function paginatedResponse<T>(data: T[], total: number, params: PaginationParams): PaginatedResponse<T> {
  const totalPages = Math.ceil(total / params.limit);
  return {
    data,
    pagination: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages,
      hasMore: params.page < totalPages,
    },
  };
}

/**
 * L'API de Supabase rend au plus 1 000 lignes par lecture, sans le dire : une
 * lecture plus longue s'arrête à la millième ligne et l'écran qui la compte
 * se trompe en silence (constat du 23/12/2026 sur les statistiques).
 */
export const LIGNES_PAR_LECTURE = 1000;

/** Nombre de pages lues en même temps quand le total est connu d'avance. */
const LECTURES_EN_PARALLELE = 4;

type Lecture<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

/**
 * Lit toutes les lignes d'une requête, page après page, jusqu'à la dernière.
 * `page(debut, fin)` rend la requête bornée par `.range(debut, fin)` ; elle doit
 * avoir un ordre stable (une colonne unique en dernier), sinon une ligne peut
 * passer d'une page à l'autre. Quand le nombre de lignes est connu (un count
 * fait juste avant, avec les mêmes filtres), les pages sont lues quatre par
 * quatre ; une dernière page pleine fait lire la suite, au cas où des lignes
 * sont arrivées entre-temps. Une erreur arrête la lecture et elle est rendue,
 * jamais une liste partielle présentée comme complète.
 */
export async function lireToutesLesLignes<T>(
  page: (debut: number, fin: number) => Lecture<T>,
  options: { total?: number | null; taille?: number } = {},
): Promise<{ data: T[]; error: unknown }> {
  const taille = options.taille ?? LIGNES_PAR_LECTURE;
  const lignes: T[] = [];
  let debut = 0;

  const total = options.total;
  if (typeof total === 'number' && Number.isFinite(total) && total > taille) {
    const pages = Math.ceil(total / taille);
    for (let premiere = 0; premiere < pages; premiere += LECTURES_EN_PARALLELE) {
      const lot = Array.from({ length: Math.min(LECTURES_EN_PARALLELE, pages - premiere) }, (_, i) => {
        const d = (premiere + i) * taille;
        return page(d, d + taille - 1);
      });
      const reponses = await Promise.all(lot);
      for (const { data, error } of reponses) {
        if (error) return { data: lignes, error };
        const recues = data ?? [];
        lignes.push(...recues);
        if (recues.length < taille) return { data: lignes, error: null };
      }
    }
    debut = pages * taille;
  }

  for (; ; debut += taille) {
    const { data, error } = await page(debut, debut + taille - 1);
    if (error) return { data: lignes, error };
    const recues = data ?? [];
    lignes.push(...recues);
    if (recues.length < taille) return { data: lignes, error: null };
  }
}

/**
 * Ajoute une page de résultats à ceux déjà affichés, sans doublon : une ligne
 * arrivée entre deux lectures décale les pages, et la dernière ligne d'une page
 * revient en tête de la suivante.
 */
export function ajouterSansDoublon<T extends { id: string }>(affichees: readonly T[], suite: readonly T[]): T[] {
  const vues = new Set(affichees.map((ligne) => ligne.id));
  return [...affichees, ...suite.filter((ligne) => !vues.has(ligne.id))];
}

/**
 * Les pages à demander pour afficher la suite d'une liste. Une ligne retirée
 * de l'écran (paiement rejeté, compte supprimé) quitte aussi la liste du
 * serveur : toutes les lignes suivantes remontent d'un rang, et la première
 * de la page suivante passerait dans la page déjà lue sans jamais s'afficher.
 * La page déjà lue est donc relue avec la suivante (les doublons sont écartés
 * par ajouterSansDoublon). Au-delà d'une page de retraits, la liste se relit
 * depuis le début : rend null.
 */
export function pagesDeLaSuite(pageLue: number, retirees: number, parPage: number): number[] | null {
  if (retirees <= 0) return [pageLue + 1];
  if (retirees >= parPage) return null;
  return [pageLue, pageLue + 1];
}

/**
 * Ce que change, dans une liste filtrée par rôle, le rôle d'un compte qui
 * passe de `ancien` à `nouveau`. Un compte qui quitte le filtre (un lecteur
 * passé NFI+ dans la liste des lecteurs) quitte aussi la liste du serveur,
 * comme un compte supprimé : le total baisse et les comptes suivants remontent
 * d'un rang (une ligne retirée, voir pagesDeLaSuite). Un compte qui y revient
 * remonte le total ; il est déjà à l'écran, rien n'est sauté. Sans filtre, ou
 * sans changement de rôle, rien ne change.
 */
export function effetDuChangementDeRole(
  filtre: string,
  ancien: string | null | undefined,
  nouveau: string | null | undefined,
): { total: number; retirees: number } {
  if (!filtre || !ancien || !nouveau || ancien === nouveau) return { total: 0, retirees: 0 };
  if (ancien === filtre) return { total: -1, retirees: 1 };
  if (nouveau === filtre) return { total: 1, retirees: 0 };
  return { total: 0, retirees: 0 };
}

/** « Afficher les 50 suivants », « Afficher les 7 suivants », « Afficher le suivant » ; null s'il n'y a plus rien. */
export function libelleDeLaSuite(total: number, affichees: number, parPage: number): string | null {
  const restantes = Math.min(parPage, total - affichees);
  if (restantes <= 0) return null;
  return restantes === 1 ? 'Afficher le suivant' : `Afficher les ${restantes} suivants`;
}
