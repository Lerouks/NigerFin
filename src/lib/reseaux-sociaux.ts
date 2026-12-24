/**
 * Adresses publiques des profils NFI REPORT : une seule liste pour le pied du
 * site, les mails et les données structurées (23/12/2026). Elles ne portent
 * aucun paramètre de partage (igsh, si, _t, mibextid), qui rattachait chaque
 * lien au téléphone qui l'avait copié. La Page Facebook n'a pas de nom
 * d'utilisateur : son adresse passe par son identifiant, car
 * facebook.com/nfireport ne mène à aucune page.
 */
export const RESEAUX_SOCIAUX = {
  facebook: 'https://www.facebook.com/profile.php?id=61574991872756',
  instagram: 'https://www.instagram.com/nfireport/',
  youtube: 'https://www.youtube.com/@nfireport',
  tiktok: 'https://www.tiktok.com/@nfireport',
} as const;

/** Les trois réseaux du pied des mails de la newsletter. */
export const RESEAUX_DES_MAILS = {
  instagram: RESEAUX_SOCIAUX.instagram,
  facebook: RESEAUX_SOCIAUX.facebook,
  tiktok: RESEAUX_SOCIAUX.tiktok,
};
