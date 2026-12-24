import { DESCRIPTION_MAX, descriptionSeo, texteMeta } from '@/lib/metadonnees';
import { secteurFr } from '@/lib/typographie-fr';

/** Le secteur placé après un deux-points : initiale en minuscule, sauf un sigle (« BTP »). */
function secteurApresDeuxPoints(secteur: string): string {
  const fr = secteurFr(secteur);
  return /^[A-ZÀ-ÖØ-Þ0-9]{2,}(?=\s|$)/.test(fr) ? fr : fr.charAt(0).toLocaleLowerCase('fr') + fr.slice(1);
}

/**
 * Titre d'une fiche entreprise : « BAGRI : banque et finance ». Deux-points à
 * la française comme les autres pages (« Niger : chiffres clés… »), jamais de
 * tiret, et le secteur en minuscule après le deux-points. Sans secteur, le nom
 * seul.
 */
export function titreDeFiche(nom: string, secteur: string | null | undefined): string {
  const s = (secteur ?? '').trim();
  return s ? `${nom.trim()}\u00a0: ${secteurApresDeuxPoints(s)}` : nom.trim();
}

export interface FichePourDescription {
  name: string;
  full_name?: string | null;
  description?: string | null;
}

/**
 * Description d'une fiche pour Google et les aperçus de partage. Le nom
 * complet passe devant la présentation seulement s'il apporte quelque chose
 * (« Société Nigérienne de Banque (SONIBANK). »), jamais quand il est le nom
 * lui-même ou le contient déjà (« Niger Telecoms (ex-SONITEL) (Niger
 * Telecoms). », vu le 23/12/2026). Des phrases entières, jamais coupées par
 * « … » : si le nom complet ne tient pas avec la présentation, il est laissé.
 */
export function descriptionDeFiche(fiche: FichePourDescription): string {
  const nom = fiche.name.trim();
  const complet = (fiche.full_name ?? '').trim();
  const corps = descriptionSeo(fiche.description);
  const nouveau = complet !== '' && !complet.toLowerCase().includes(nom.toLowerCase());
  const entete = nouveau ? texteMeta(`${complet} (${nom}).`) : '';
  if (!entete) return corps;
  if (!corps) return entete;
  const ensemble = `${entete} ${corps}`;
  return ensemble.length <= DESCRIPTION_MAX ? ensemble : corps;
}
