/**
 * Expéditeur de tous les mails de NFI REPORT : une vraie boîte, la même que sur
 * le site, les factures et les pages légales. Une réponse d'un lecteur arrive
 * donc toujours quelque part (avant le 30/11/2026, les mails partaient de
 * noreply@, une adresse sans boîte).
 *
 * Les mails de connexion, envoyés par Supabase, utilisent la même adresse :
 * elle est réglée dans la configuration auth du projet (smtp_admin_email et
 * smtp_sender_name), à changer en même temps que ce fichier.
 */
export const ADRESSE_CONTACT = 'contact@nfireport.com';
export const NOM_EXPEDITEUR = 'NFI REPORT';
export const EXPEDITEUR = `${NOM_EXPEDITEUR} <${ADRESSE_CONTACT}>`;
