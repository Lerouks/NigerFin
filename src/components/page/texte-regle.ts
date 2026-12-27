import { finSoudee, souderPronomsEtAdverbes, typographieDesPages } from '@/lib/typographie-fr';

/**
 * Les noms qui ne se coupent jamais en fin de ligne : le média (« NFI /
 * Report ») et ceux que nos pages citent (« l’Afrique / de l’Ouest » et
 * « Niger / Telecoms », vus le 07/12/2026). À appliquer après typographieDesPages.
 */
const NOMS = /\b(?:NFI[ \u00a0](?:Report|REPORT)|Afrique[ \u00a0]de[ \u00a0]l’Ouest|Niger[ \u00a0]Telecoms|Wall[ \u00a0]Street|Mobile[ \u00a0]Money)\b/g;
const souderNoms = (texte: string) => texte.replace(NOMS, (nom) => nom.replace(/ /g, '\u00a0'));

/**
 * Une référence (« n° 2017-28 », « 2025-2026 ») ne se coupe jamais, ni au
 * trait d'union ni après « n° ». Coupée, elle empêchait aussi le régleur de
 * mesurer sa phrase, rendue alors telle que le navigateur la coupe (page
 * Contact, 07/12/2026). Le vrai trait d'union reste : la référence se copie
 * et se cherche telle qu'elle s'écrit.
 */
const REFERENCE = /(?:n°[ \u00a0]?)?\d+(?:-\d+)+|n°[ \u00a0]?\d+/g;

function referencesEntieres(html: string): string {
  return html
    .split(/(<[^>]+>)/)
    .map((m) => (m.startsWith('<') ? m : m.replace(REFERENCE, (r) => `<span class="whitespace-nowrap">${r.replace(' ', '\u00a0')}</span>`)))
    .join('');
}

/** Texte passé au régleur des lignes (même méthode que les titres de l'accueil). */
export function regle(texte: string): { __html: string } {
  return {
    __html: referencesEntieres(
      souderNoms(souderPronomsEtAdverbes(typographieDesPages(texte))).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
    ),
  };
}

/**
 * Texte justifié (présentation des fiches d'entreprise) : ses fins de ligne
 * sont choisies d'un coup sur le rendu réel (src/lib/justifie/paragraphes.ts),
 * qui applique lui-même les règles de fin de ligne. Souder ici pronoms et
 * mots-outils ne ferait que creuser les blancs des lignes justifiées.
 */
export function regleJustifie(texte: string): { __html: string } {
  return {
    __html: referencesEntieres(souderNoms(typographieDesPages(texte)).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')),
  };
}

/**
 * Pronoms, déterminants et adjectifs placés devant le nom, qui ne finissent
 * jamais une ligne : ils vont avec le mot qui suit (« vous pouvez vous /
 * désinscrire », « et toutes / les pages », « d’un nouvel / article », vus le
 * 07/12/2026). « Dont » aussi, pronom relatif : « averti, dont / certaines
 * leçons » sur la page À propos, à 768 et 1 440 px (23/12/2026).
 */
const AVEC_LE_MOT_SUIVANT =
  /(^|[\s\u00a0])(vous|nous|votre|notre|chaque|contre|est|sont|tout|toute|tous|toutes|nouvel|nouvelle|nouveau|nouveaux|nouvelles|dont) (?=\S)/giu;

/** Soude chaque mot-outil au mot qui suit, même quand deux se suivent (« nous vous répondrons »). */
function souderOutils(texte: string): string {
  let avant = '';
  let apres = texte;
  while (apres !== avant) {
    avant = apres;
    apres = avant.replace(AVEC_LE_MOT_SUIVANT, '$1$2\u00a0');
  }
  return apres;
}

/**
 * Texte centré : réglé comme une phrase, avec deux soudures de plus. Au
 * centre, une ligne qui finit mal se voit tout de suite (règle du propriétaire pour
 * le texte centré : aucun mot-outil ni pronom en bout de ligne, une dernière
 * ligne d'au moins la moitié de la plus longue) : « vous », « nous »,
 * « votre », « notre », « chaque », « contre », « est », « sont », « tout » et
 * « nouvel » restent avec le mot qui suit, et les quatre derniers mots du paragraphe
 * (trente signes au plus) restent d'un seul tenant. Plus longue, cette fin
 * soudée imposait sa coupure au régleur (« NFI Report a été / lancé pour
 * combler ce manque. », vu le 07/12/2026). Le régleur fait le reste
 * (data-reglage-centre).
 */
export function regleCentre(texte: string): { __html: string } {
  const soude = souderOutils(souderNoms(souderPronomsEtAdverbes(typographieDesPages(texte))));
  return { __html: referencesEntieres(finSoudee(soude, 4, 30).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')) };
}

/**
 * Plusieurs phrases centrées, chacune à partir d'une nouvelle ligne : au
 * centre, jamais deux phrases sur une même ligne (règle du propriétaire).
 */
export function phrasesCentrees(phrases: readonly string[]): { __html: string } {
  return { __html: phrases.map((p) => `<span class="phrase block">${regleCentre(p).__html}</span>`).join('') };
}

/** Repère de coupure entre deux phrases (caractère absent de tout texte). */
const SEPARATEUR = '\u0000';

/**
 * Marque la fin de chaque phrase d'un texte sans balises : après « . », « ! »,
 * « ? » ou « … » (guillemet ou parenthèse fermante compris), devant une
 * majuscule. « M. » ne finit pas une phrase.
 */
function marquerPhrases(texte: string): string {
  return texte.replace(/([.!?\u2026][\u00bb\u201d")]?)\s+(?=[\u00ab\u201c"(]?\p{Lu})/gu, (m, fin: string, position: number) =>
    /(^|\s)\p{Lu}\.$/u.test(texte.slice(Math.max(0, position - 2), position + 1)) ? m : `${fin}${SEPARATEUR}`,
  );
}

/** Les phrases d'un texte. */
export function decouperPhrases(texte: string): string[] {
  return marquerPhrases(texte).split(SEPARATEUR).map((p) => p.trim()).filter(Boolean);
}

/** Les phrases d'un HTML court : coupé seulement hors des balises (<a>, <strong>). */
export function decouperPhrasesHtml(html: string): string[] {
  let profondeur = 0;
  return html
    .split(/(<[^>]+>)/)
    .map((m) => {
      if (!m.startsWith('<')) return profondeur > 0 ? m : marquerPhrases(m);
      if (m.startsWith('</')) profondeur -= 1;
      else if (!m.endsWith('/>') && !/^<(br|wbr|img)\b/i.test(m)) profondeur += 1;
      return m;
    })
    .join('')
    .split(SEPARATEUR)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * Texte centré de plusieurs phrases : chacune part d'une nouvelle ligne (au
 * centre, jamais deux phrases sur une même ligne), chacune réglée au centre.
 */
export function texteCentre(texte: string): { __html: string } {
  return phrasesCentrees(decouperPhrases(texte));
}

/** Plusieurs phrases, chacune sur sa ligne (span.phrase en bloc, vu par le régleur). */
export function phrasesReglees(phrases: string[]): { __html: string } {
  return { __html: phrases.map((p) => `<span class="phrase block">${regle(p).__html}</span>`).join('') };
}

/** Courriels, adresses web et numéros de téléphone : jamais coupés en fin de ligne. */
const COURRIEL_OU_SITE = /((?:https?:\/\/)?[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?:https?:\/\/)?(?:www\.)?[\w-]+(?:\.[\w-]+)*\.(?:com|ne|org|net|fr|int|gov)(?:\/[^\s,;)<]*)?)/g;
const TELEPHONE = /\+\d{3}(?:[ \u00a0\u202f]\d{2}){4}/g;

/**
 * Un numéro devient un lien d'appel, d'un seul tenant : Safari ne les
 * transforme plus seul en liens (formatDetection, 07/12/2026). Espaces
 * insécables dans le numéro : le régleur coupe aux espaces ordinaires, même
 * dans un élément insécable (« +227 » seul en fin de ligne, vu le 02/12/2026).
 * Un courriel devient de même un lien mailto: (avant le 23/12/2026, il n'était
 * qu'insécable sur la page Publicité, alors que le pied de page et Contact
 * l'ouvrent dans la messagerie) ; une adresse web reste insécable.
 */
export const LIEN_APPEL = 'whitespace-nowrap underline underline-offset-2 hover:text-[#111]';

function lienOuBloc(adresse: string): string {
  return adresse.includes('@') && !/^https?:/i.test(adresse)
    ? `<a href="mailto:${adresse}" class="${LIEN_APPEL}">${adresse}</a>`
    : `<span class="whitespace-nowrap">${adresse}</span>`;
}

/** Sur le texte seul : jamais dans une balise, ni dans un lien déjà écrit. */
function adressesEtNumeros(html: string): string {
  let dansUnLien = 0;
  return html
    .split(/(<[^>]+>)/)
    .map((m) => {
      if (m.startsWith('<')) {
        if (/^<a[\s>]/i.test(m)) dansUnLien += 1;
        else if (/^<\/a>/i.test(m)) dansUnLien = Math.max(0, dansUnLien - 1);
        return m;
      }
      if (dansUnLien > 0) return m;
      return m
        .replace(TELEPHONE, (n) => `<a href="tel:+${n.replace(/\D/g, '')}" class="${LIEN_APPEL}">${n.replace(/[ \u202f]/g, '\u00a0')}</a>`)
        .replace(COURRIEL_OU_SITE, lienOuBloc);
    })
    .join('');
}

/** Texte suivi d'une page (Publicité) : réglé comme une phrase, adresses d'un seul tenant, courriels et numéros cliquables. */
export function regleTexte(texte: string): { __html: string } {
  return { __html: adressesEtNumeros(regle(texte).__html) };
}

/** Le même, au centre : une phrase par bloc, avec les soudures du texte centré (regleCentre). */
export function regleTexteCentre(texte: string): { __html: string } {
  return {
    __html: decouperPhrases(texte)
      .map((p) => `<span class="phrase block">${adressesEtNumeros(regleCentre(p).__html)}</span>`)
      .join(''),
  };
}

/**
 * HTML court écrit dans le code (<strong>, <a>) : typographie française et
 * soudures sur le texte seul, balises gardées telles quelles, pour le régleur.
 */
export function regleHtml(html: string): { __html: string } {
  return {
    __html: referencesEntieres(
      html
        .split(/(<[^>]+>)/)
        .map((m) => (m.startsWith('<') ? m : souderNoms(souderPronomsEtAdverbes(typographieDesPages(m))).replace(/&/g, '&amp;')))
        .join(''),
    ),
  };
}

/**
 * Une phrase de HTML court, au centre : les soudures du texte centré sur le
 * texte seul, et les quatre derniers mots d'un seul tenant quand ils suivent
 * la dernière balise.
 */
function phraseHtmlCentree(html: string): string {
  const morceaux = html.split(/(<[^>]+>)/);
  const dernier = morceaux.length - 1;
  return referencesEntieres(
    morceaux
      .map((m, i) => {
        if (m.startsWith('<')) return m;
        const soude = souderOutils(souderNoms(souderPronomsEtAdverbes(typographieDesPages(m))));
        return (i === dernier ? finSoudee(soude, 4, 30) : soude).replace(/&/g, '&amp;');
      })
      .join(''),
  );
}

/** HTML court au centre : une phrase par bloc, chacune réglée au centre. */
export function regleHtmlCentre(html: string): { __html: string } {
  return {
    __html: decouperPhrasesHtml(html)
      .map((p) => `<span class="phrase block">${phraseHtmlCentree(p)}</span>`)
      .join(''),
  };
}
