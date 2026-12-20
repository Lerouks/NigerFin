import { Resend } from 'resend';

/**
 * Appels à Resend pour l'envoi du Relevé NFI : une cadence sous la limite du
 * compte (10 demandes par seconde, mails du site compris), des reprises quand
 * elles sont sans danger, et des erreurs qui se voient.
 *
 * La bibliothèque de Resend ne lève JAMAIS d'erreur : elle la rend dans
 * `error`, à côté de `data`. L'ancien envoi ne la regardait pas, et un numéro
 * refusé par Resend passait pour envoyé (défaut trouvé le 20/12/2026). Tout
 * passe donc par `appeler`, qui lève.
 */

/** Écart minimal entre deux demandes : moins de 5 par seconde, la moitié de la limite. */
const ECART_MS = 220;
/** Une demande sans réponse au bout de ce délai est abandonnée (la bibliothèque n'en fixe aucun). */
const DELAI_MS = 20_000;
const ESSAIS_CADENCE = 6;
const ESSAIS_PANNE = 3;

export class ErreurResend extends Error {
  constructor(
    readonly operation: string,
    /** Statut HTTP, ou null quand aucune réponse n'est revenue. */
    readonly statut: number | null,
    readonly code: string,
    detail: string,
  ) {
    super(`Resend, ${operation} : ${code}${statut ? ` (${statut})` : ''}. ${sansAdresse(detail)}`.trim());
    this.name = 'ErreurResend';
  }

  /** Aucune réponse claire : la demande a pu aboutir quand même. */
  get incertaine(): boolean {
    return this.statut === null || this.statut >= 500;
  }
}

/** Les messages de Resend peuvent citer l'adresse d'un abonné : elle ne part ni au journal ni chez Sentry. */
function sansAdresse(texte: string): string {
  return texte.replace(/[^\s@<>"'`(),;]+@[^\s@<>"'`(),;]+/g, '[adresse]');
}

interface Reponse<T> {
  data: T | null;
  error: { message?: string; name?: string; statusCode?: number | null } | null;
  headers?: Record<string, string> | null;
}

export interface Horloge {
  maintenant(): number;
  attendre(ms: number): Promise<void>;
}

const HORLOGE: Horloge = {
  maintenant: () => Date.now(),
  attendre: (ms) => new Promise((r) => setTimeout(r, ms)),
};

export class ApiResend {
  private prochain = 0;

  constructor(
    readonly resend: Resend,
    readonly horloge: Horloge = HORLOGE,
  ) {}

  /**
   * Une demande à Resend, ou une ErreurResend.
   *
   * Un refus pour cadence trop rapide se reprend toujours : Resend n'a rien
   * fait. Une panne (aucune réponse, erreur 5xx) ne se reprend que si refaire
   * la demande est sans effet, ce qui n'est pas le cas d'un départ d'envoi
   * (`sansReprise`).
   */
  async appeler<T>(
    operation: string,
    demande: (resend: Resend, options: { signal: AbortSignal }) => Promise<Reponse<T>>,
    { sansReprise = false }: { sansReprise?: boolean } = {},
  ): Promise<T> {
    for (let cadence = 1, panne = 1; ; ) {
      const attente = this.prochain - this.horloge.maintenant();
      if (attente > 0) await this.horloge.attendre(attente);
      this.prochain = this.horloge.maintenant() + ECART_MS;

      const { data, error, headers } = await demande(this.resend, { signal: AbortSignal.timeout(DELAI_MS) });
      if (!error && data !== null) return data;

      const statut = typeof error?.statusCode === 'number' ? error.statusCode : null;
      const erreur = new ErreurResend(operation, statut, error?.name ?? 'reponse_vide', error?.message ?? '');

      if (erreur.code === 'rate_limit_exceeded' && cadence < ESSAIS_CADENCE) {
        const secondes = Number(headers?.['retry-after']);
        await this.horloge.attendre(Number.isFinite(secondes) && secondes > 0 ? Math.min(secondes, 30) * 1000 : cadence * 1000);
        cadence++;
        continue;
      }
      if (erreur.incertaine && !sansReprise && panne < ESSAIS_PANNE) {
        await this.horloge.attendre(panne * 1000);
        panne++;
        continue;
      }
      throw erreur;
    }
  }

  /** Toutes les pages d'une liste (100 lignes au plus par page chez Resend). */
  async lister<T extends { id: string }>(
    operation: string,
    page: (resend: Resend, pagination: { limit: number; after?: string }, options: { signal: AbortSignal }) => Promise<Reponse<{ data: T[]; has_more: boolean }>>,
  ): Promise<T[]> {
    const tout: T[] = [];
    for (let apres: string | undefined; ; ) {
      const lot = await this.appeler(operation, (resend, options) =>
        page(resend, apres ? { limit: 100, after: apres } : { limit: 100 }, options));
      tout.push(...lot.data);
      const dernier = lot.data.at(-1);
      if (!lot.has_more || !dernier) return tout;
      apres = dernier.id;
    }
  }
}

/** L'accès à Resend, ou null quand la clé n'est pas réglée sur ce serveur. */
export function apiResend(): ApiResend | null {
  const cle = process.env.RESEND_API_KEY;
  return cle ? new ApiResend(new Resend(cle)) : null;
}
