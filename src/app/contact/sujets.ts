/**
 * Les sujets du formulaire de contact, code puis libellé : la liste du
 * formulaire (ContactForm.tsx) et l'objet du mail reçu par la rédaction
 * (api/contact) lisent ce même tableau. Avant le 24/12/2026, chacun avait le
 * sien, et le mail disait « Partenariat / Publicité » quand le formulaire
 * proposait « Partenariat ou publicité ».
 */
export const SUJETS_DU_CONTACT = [
  { code: 'general', libelle: 'Question générale' },
  { code: 'partenariat', libelle: 'Partenariat ou publicité' },
  { code: 'redaction', libelle: 'Proposition d’article' },
  { code: 'technique', libelle: 'Support technique' },
  { code: 'abonnement', libelle: 'Accès NFI+' },
] as const;

/** Le libellé d'un code de sujet ; un sujet inconnu reste tel qu'il a été envoyé. */
export function libelleDuSujet(code: string): string {
  return SUJETS_DU_CONTACT.find((s) => s.code === code)?.libelle ?? code;
}
