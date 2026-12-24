import type { SupabaseClient } from '@supabase/supabase-js';
import { montantRecu } from '@/config/pricing';
import { lireToutesLesLignes } from '@/lib/pagination';

/**
 * Les mesures communes des écrans de l'admin (Cockpit, Argent, Audience,
 * Statistiques), pour qu'un même mot désigne partout le même chiffre.
 *
 * - « Aujourd'hui » et « ce mois » se comptent sur le calendrier de Niamey.
 *   Le serveur tourne à l'heure UTC : sans ce calcul, entre minuit et une heure
 *   à Niamey, « aujourd'hui » comptait encore la veille (constat du 23/12/2026).
 * - L'encaissé d'une période est ce que NFI reçoit des paiements validés, frais
 *   d'iPay déduits, à la date de validation. Les Statistiques comptaient le prix
 *   payé, le Cockpit ce qui est reçu : deux « revenus du mois » différents.
 */

const UNE_HEURE = 60 * 60 * 1000;

/** Africa/Niamey : UTC+1 toute l'année, sans heure d'été. */
const DECALAGE_NIAMEY = UNE_HEURE;

/** L'année, le mois (de 0 à 11) et le jour du calendrier de Niamey à cet instant. */
export function calendrierNiamey(instant: Date): { annee: number; mois: number; jour: number } {
  const decale = new Date(instant.getTime() + DECALAGE_NIAMEY);
  return { annee: decale.getUTCFullYear(), mois: decale.getUTCMonth(), jour: decale.getUTCDate() };
}

/** Minuit à Niamey, ce jour-là. Date.UTC reporte les débordements : le jour 0 est la veille du 1er. */
export function minuitNiamey(annee: number, mois: number, jour: number): Date {
  return new Date(Date.UTC(annee, mois, jour) - DECALAGE_NIAMEY);
}

const deux = (n: number) => String(n).padStart(2, '0');

/** « 2026-12-23 » : le jour qu'il est à Niamey à cet instant. */
export function cleJourNiamey(instant: Date): string {
  const { annee, mois, jour } = calendrierNiamey(instant);
  return `${annee}-${deux(mois + 1)}-${deux(jour)}`;
}

/** « 2026-12 » : le mois qu'il est à Niamey à cet instant. */
export function cleMoisNiamey(instant: Date): string {
  const { annee, mois } = calendrierNiamey(instant);
  return `${annee}-${deux(mois + 1)}`;
}

/** Les débuts du jour, de la veille, du mois et du mois précédent, à Niamey. */
export function periodesNiamey(maintenant: Date): {
  debutJour: Date;
  debutHier: Date;
  debutMois: Date;
  debutMoisPrecedent: Date;
} {
  const { annee, mois, jour } = calendrierNiamey(maintenant);
  return {
    debutJour: minuitNiamey(annee, mois, jour),
    debutHier: minuitNiamey(annee, mois, jour - 1),
    debutMois: minuitNiamey(annee, mois, 1),
    debutMoisPrecedent: minuitNiamey(annee, mois - 1, 1),
  };
}

export interface Periode {
  /** « 2026-12-23 » pour un jour, « 2026-12 » pour un mois. */
  cle: string;
  debut: Date;
  /** Le début de la période suivante : la période va de debut (compris) à fin (exclu). */
  fin: Date;
}

/** Les n derniers jours de Niamey, du plus ancien à aujourd'hui compris. */
export function derniersJoursNiamey(maintenant: Date, n: number): Periode[] {
  const { annee, mois, jour } = calendrierNiamey(maintenant);
  return Array.from({ length: n }, (_, i) => {
    const decalage = i - (n - 1);
    const debut = minuitNiamey(annee, mois, jour + decalage);
    return { cle: cleJourNiamey(debut), debut, fin: minuitNiamey(annee, mois, jour + decalage + 1) };
  });
}

/** Les n derniers mois de Niamey, du plus ancien au mois en cours compris, avec leur libellé « déc. 26 ». */
export function derniersMoisNiamey(maintenant: Date, n: number): (Periode & { libelle: string })[] {
  const { annee, mois } = calendrierNiamey(maintenant);
  return Array.from({ length: n }, (_, i) => {
    const m = mois + i - (n - 1);
    const debut = minuitNiamey(annee, m, 1);
    // Le 15 du mois, lu en UTC : aucun fuseau ne peut le faire changer de mois.
    const libelle = new Date(Date.UTC(annee, m, 15)).toLocaleDateString('fr-FR', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    });
    return { cle: cleMoisNiamey(debut), debut, fin: minuitNiamey(annee, m + 1, 1), libelle };
  });
}

/**
 * Évolution en pour cent d'une période à la précédente, arrondie à l'unité.
 * Null quand la précédente vaut zéro : depuis zéro, une évolution n'a pas de
 * sens, et l'ancien « +100 % » était un chiffre inventé.
 */
export function evolution(actuel: number, precedent: number): number | null {
  if (!(precedent > 0)) return null;
  return Math.round(((actuel - precedent) / precedent) * 100);
}

export interface PaiementVerifie {
  user_id: string | null;
  amount: number | null;
  billing_cycle: string | null;
  payment_method: string | null;
  created_at: string;
  verified_at: string | null;
  subscription_expires_at: string | null;
}

/** Tous les paiements validés, lus par pages : ni plafond de 1 000 lignes ni coupure silencieuse. */
export async function lirePaiementsVerifies(
  service: SupabaseClient,
): Promise<{ data: PaiementVerifie[]; error: unknown }> {
  const { count, error } = await service
    .from('payment_requests')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'verified');
  if (error) return { data: [], error };
  return lireToutesLesLignes<PaiementVerifie>(
    (debut, fin) =>
      service
        .from('payment_requests')
        .select('user_id, amount, billing_cycle, payment_method, created_at, verified_at, subscription_expires_at')
        .eq('status', 'verified')
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(debut, fin),
    { total: count },
  );
}

/** Le moment où un paiement validé compte comme encaissé : sa validation, à défaut sa création. */
export function dateEncaissement(paiement: Pick<PaiementVerifie, 'verified_at' | 'created_at'>): Date {
  return new Date(paiement.verified_at ?? paiement.created_at);
}

/** L'encaissé entre debut (compris) et fin (exclue) : ce que NFI reçoit, frais d'iPay déduits. */
export function encaisseEntre(paiements: readonly PaiementVerifie[], debut: Date, fin: Date): number {
  let somme = 0;
  for (const p of paiements) {
    const t = dateEncaissement(p).getTime();
    if (t >= debut.getTime() && t < fin.getTime()) somme += montantRecu(p);
  }
  return somme;
}

/** L'encaissé de chaque mois de Niamey, rangé par clé « 2026-12 ». */
export function encaisseParMois(paiements: readonly PaiementVerifie[]): Record<string, number> {
  const parMois: Record<string, number> = {};
  for (const p of paiements) {
    const cle = cleMoisNiamey(dateEncaissement(p));
    parMois[cle] = (parMois[cle] ?? 0) + montantRecu(p);
  }
  return parMois;
}

/**
 * « Encaissé ce mois » : la seule définition du revenu du mois, la même au
 * Cockpit, dans Argent et dans les Statistiques.
 */
export function encaisseDuMois(paiements: readonly PaiementVerifie[], instantDuMois: Date): number {
  return encaisseParMois(paiements)[cleMoisNiamey(instantDuMois)] ?? 0;
}
