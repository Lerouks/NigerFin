import { createServiceClient } from '@/lib/supabase';

export interface LegalSection {
  id: string;
  heading: string;
  text: string;
  display_order: number;
  updated_at: string;
}

/**
 * Les sections d'une page légale ou d'À propos, lues en base côté serveur.
 *
 * Sans base configurée (build de contrôle, sans clé de service), rend [] sans
 * aucune requête : la page affiche alors son texte de secours. Une lecture en
 * échec lève son erreur au lieu de rendre [] : Next.js garde la dernière
 * version de la page et réessaie à la requête suivante. Rendue vide, une
 * panne passagère affichait pendant 24 h le texte de secours écrit dans le
 * code à la place du texte en base (constat du 23/12/2026).
 */
export async function fetchLegalSections(slug: string): Promise<LegalSection[]> {
  const service = createServiceClient();
  if (!service) return [];

  const { data, error } = await service
    .from('legal_sections')
    .select('id, heading, text, display_order, updated_at')
    .eq('page_slug', slug)
    .order('display_order', { ascending: true });

  if (error) {
    throw new Error(`legal_sections : lecture de « ${slug} » impossible (${error.message})`, { cause: error });
  }
  return (data ?? []) as LegalSection[];
}
