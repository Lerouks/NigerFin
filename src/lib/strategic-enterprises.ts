import { unstable_cache } from 'next/cache';
import { createServiceClient } from '@/lib/supabase';
import type { Database } from '@/types/supabase.generated';

/**
 * Tag d'invalidation pour le Data Cache Next.js sur les entreprises strategiques.
 * Les routes admin (POST/PUT/DELETE sur /api/admin/strategic-enterprises) doivent
 * appeler revalidateTag(STRATEGIC_ENTERPRISES_CACHE_TAG) apres mutation.
 */
export const STRATEGIC_ENTERPRISES_CACHE_TAG = 'strategic-enterprises';

// ─── Types ──────────────────────────────────────────────────────────────────

export type StrategicEnterprise = Database['public']['Tables']['strategic_enterprises']['Row'];

// ─── Fetchers ────────────────────────────────────────────────────────────────

/**
 * Renvoie toutes les entreprises strategiques visibles, triees par display_order.
 * Sert la page Niger (carte et mur de logos) depuis que l'Atlas /entreprises y a
 * été fondu (24/11/2026), et les autres entreprises de chaque fiche.
 * Cached via unstable_cache avec tag pour invalidation depuis admin. Sans base
 * configurée (build de contrôle, sans clé de service), rend [] sans requête.
 */
export const getStrategicEnterprises = unstable_cache(
  async (): Promise<StrategicEnterprise[]> => {
    const client = createServiceClient();
    if (!client) return [];

    const { data, error } = await client
      .from('strategic_enterprises')
      .select('*')
      .eq('is_visible', true)
      .order('display_order')
      .order('name');

    // Une lecture en échec lève son erreur : unstable_cache ne la garde pas,
    // et la page Niger comme les fiches entreprises gardent leur dernière
    // version. Rendue vide, une panne passagère retirait pendant une heure les
    // repères de la carte et le mur des entreprises (constat du 23/12/2026).
    if (error) {
      throw new Error(`strategic_enterprises : lecture impossible (${error.message})`, { cause: error });
    }
    return data ?? [];
  },
  ['strategic-enterprises-all-2026-11-24g'],
  { tags: [STRATEGIC_ENTERPRISES_CACHE_TAG], revalidate: 3600 }
);
