/**
 * Les thèmes regroupés le 26/11/2026 (choix du propriétaire : « 5 thèmes », Immobilier
 * retiré) : l'ancienne adresse d'un thème mène au thème qui l'a repris. Une
 * chaîne vide renvoie à la page Apprendre (thème retiré).
 *
 * next.config.js ne peut pas lire ce fichier (CommonJS) : chaque ancien thème
 * y demande sa propre redirection, de /education/<ancien thème> vers la même
 * adresse qu'ici, placée avant la règle générique « /education/:cours ». Sans
 * elle, l'ancienne adresse fait deux redirections de suite (constat L13).
 */
export const ANCIENS_COURS: Readonly<Record<string, string>> = {
  'economie-niger': 'economie-monnaie',
  'devises-change': 'economie-monnaie',
  'bourse-investissement': 'bourse-crypto',
  'crypto-blockchain': 'bourse-crypto',
  'budget-banque': 'budget-assurance',
  'assurance-prevoyance': 'budget-assurance',
  entrepreneuriat: 'entreprise-impots',
  'fiscalite-droit': 'entreprise-impots',
  immobilier: '',
};

/** L'adresse qui remplace celle d'un ancien thème ; null si ce n'en est pas un. */
export function adresseDuThemeRegroupe(slug: string): string | null {
  if (!Object.hasOwn(ANCIENS_COURS, slug)) return null;
  const nouveau = ANCIENS_COURS[slug];
  return nouveau ? `/apprendre/${nouveau}` : '/apprendre';
}
