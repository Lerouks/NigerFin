import { souderPronomsEtAdverbes, typographieFr } from '@/lib/typographie-fr';

/** Le nom du média ne se coupe jamais en fin de ligne (« NFI / Report »). */
const NOM_DU_MEDIA = /\bNFI Report\b/g;

/** Texte passé au régleur des lignes (même méthode que les titres de l'accueil). */
export function regle(texte: string): { __html: string } {
  return {
    __html: souderPronomsEtAdverbes(typographieFr(texte)).replace(NOM_DU_MEDIA, 'NFI\u00a0Report').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
  };
}

/** Plusieurs phrases, chacune sur sa ligne (span.phrase en bloc, vu par le régleur). */
export function phrasesReglees(phrases: string[]): { __html: string } {
  return { __html: phrases.map((p) => `<span class="phrase block">${regle(p).__html}</span>`).join('') };
}

/** Courriels, adresses web et numéros de téléphone : jamais coupés en fin de ligne. */
const COURRIEL_OU_SITE = /((?:https?:\/\/)?[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?:https?:\/\/)?(?:www\.)?[\w-]+(?:\.[\w-]+)*\.(?:com|ne|org|net|fr|int|gov)(?:\/[^\s,;)<]*)?)/g;
const TELEPHONE = /\+\d{3}(?:[ \u00a0\u202f]\d{2}){4}/g;

/** Texte suivi d'une page (Publicité) : réglé comme une phrase, adresses et numéros d'un seul tenant. */
export function regleTexte(texte: string): { __html: string } {
  const html = regle(texte).__html
    // Espaces insécables dans le numéro : le régleur coupe aux espaces ordinaires,
    // même dans un span insécable (« +227 » seul en fin de ligne, vu le 02/12/2026).
    .replace(TELEPHONE, (m) => `<span class="whitespace-nowrap">${m.replace(/[ \u202f]/g, '\u00a0')}</span>`)
    .replace(COURRIEL_OU_SITE, (m) => `<span class="whitespace-nowrap">${m}</span>`);
  return { __html: html };
}

/**
 * HTML court écrit dans le code (<strong>, <a>) : typographie française et
 * soudures sur le texte seul, balises gardées telles quelles, pour le régleur.
 */
export function regleHtml(html: string): { __html: string } {
  return {
    __html: html
      .split(/(<[^>]+>)/)
      .map((m) => (m.startsWith('<') ? m : souderPronomsEtAdverbes(typographieFr(m)).replace(NOM_DU_MEDIA, 'NFI\u00a0Report').replace(/&/g, '&amp;')))
      .join(''),
  };
}
