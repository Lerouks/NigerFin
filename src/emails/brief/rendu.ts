/**
 * Rendu HTML du Relevé NFI, la newsletter du lundi (nommée « Le Brief NFI » jusqu'au 19/12/2026 ;
 * le code garde le mot brief).
 *
 * Design choisi par le propriétaire le 01/01/2027 sur les maquettes du 31/12 :
 * - le lundi, la une porte la citation du post du jour et son portrait ; la semaine en chiffres
 *   vient juste après « Bonjour. » ;
 * - un autre jour, il n'y a pas de citation : la semaine en chiffres est en une ;
 * - ensuite, le même corps : l'info de la semaine avec son graphique, les brèves qui s'ouvrent
 *   chacune sur leur chiffre, les marchés en lignes, l'agenda, le mot de la semaine, puis le
 *   pied noir des mails du site.
 * La version gratuite s'arrête après l'info de la semaine, sur le mur NFI+ : la semaine en
 * chiffres lui annonce déjà tout ce que contient la suite.
 *
 * Gardé des choix du 19/12/2026 : les brèves en trois rubriques (le Niger, l'Afrique de l'Ouest,
 * le monde), les titres en deux tons, la photo de l'info de la semaine sur toute la largeur
 * puis une photo par rubrique, et le crédit gravé en bas à droite de la photo.
 *
 * Même famille que les mails du site (src/lib/emails/edition.ts) : tableaux, styles en
 * ligne, couleurs du mode sombre par classes, texte centré, une phrase par ligne ; seules les
 * lignes à deux colonnes (un libellé, sa valeur) vont d'un bord à l'autre.
 */
import { typo, soude, titreTypo, esc, NB, ecrireAuContact } from '@/lib/emails/edition';
import { OUVRE, PRIX_UN_MOIS, prixFr } from '@/components/nfi-plus/offre';
import type { NewsletterIssue } from '../types';
import { estUnLundi } from './jour';
import { ZONES, type BriefBreve, type BriefContenu, type BriefGraphique, type BriefPhoto, type BriefRepere, type BriefTuile, type ZoneBreve } from './types';

/** Le nom des rubriques de brèves, en noir dans leur titre ; le gris dit « en bref ». */
export const RUBRIQUES: Record<ZoneBreve, string> = {
  niger: 'Le Niger',
  afrique: 'L’Afrique de l’Ouest',
  monde: 'Le monde',
};
/** Le nom des rubriques dans une phrase : « les brèves du Niger ». */
export const DE_LA_RUBRIQUE: Record<ZoneBreve, string> = { niger: 'du Niger', afrique: 'de l’Afrique de l’Ouest', monde: 'du monde' };
/** L'endroit écrit dans la semaine en chiffres quand l'info n'en précise pas un. */
export const LIEU_DE_LA_RUBRIQUE: Record<ZoneBreve, string> = { niger: 'Niger', afrique: 'Afrique de l’Ouest', monde: 'Monde' };

const SANS = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const TITRE = `'Inter Display',${SANS}`;
const CENTRE = 'text-align:center;text-wrap:balance;';
const C = { page: '#efeff0', papier: '#ffffff', bloc: '#f5f5f6', encre: '#111111', texte: '#2b2c30', doux: '#6b6f76', gris: '#8a8e95', filet: '#e4e5e8', hausse: '#15803d', baisse: '#b91c1c' };
const S = { page: '#000000', papier: '#161618', bloc: '#1f1f22', encre: '#f5f5f5', texte: '#d4d6da', doux: '#9a9ea5', gris: '#8a8e95', filet: '#2c2c30' };
const BANDE = { fond: '#0b0b0c', blanc: '#ffffff', texte: '#8a8e95', lien: '#d4d6da', argent: '#b4b8bf', sep: '#4a4d52', mentions: '#6b6f76', fort: '#d4d6da', filet: '#232327', hausse: '#4ade80', baisse: '#f87171' };
/** Lecture moyenne retenue pour le temps de lecture affiché sous la date (Finimize). */
const MOTS_PAR_MINUTE = 200;

export interface RenduBriefProps {
  issue: NewsletterIssue & { brief: BriefContenu };
  siteUrl: string;
  unsubscribeUrl?: string;
  /** 'free' : la version gratuite, coupée après l'info de la semaine. */
  audience?: 'premium' | 'free';
}

// ─── Typographie ─────────────────────────────────────────────────────────────

/** Texte simple, typographie française, échappé pour le HTML. */
const t = (s: string) => esc(typo(s));
/** Texte centré : chaque phrase part d'une ligne neuve (règle du 03/12/2026), sa fin est soudée. */
const phrases = (s: string, plafond?: number) =>
  // Sans « lookbehind », que les vieux Safari ne savent pas lire : la ponctuation est gardée,
  // l'espace qui la suit devient la coupure. Une insécable tapée exprès ne coupe jamais.
  s.trim().replace(/([.!?…])[ \t\r\n]+(?=[A-ZÀÂÉÈÊÎÔÛÇ«“])/gu, '$1\u0000').split('\u0000').map((f) => esc(soude(f, plafond))).join('<br>');
/** Un morceau qui ne se coupe jamais : un chiffre et son unité, un ton d'un titre de rubrique. */
const dUnTenant = (s: string) => esc(typo(s.trim())).replace(/ /g, NB);
/** Titre : les derniers mots restent ensemble (trois mots ou 14 signes au moins, 24 au plus). */
export function titreSoude(s: string): string {
  const toks = typo(s.trim()).split(' ');
  const lg = (a: number) => toks.slice(a).join(' ').length;
  const nb = (a: number) => toks.slice(a).join(' ').split(/[ \u00a0]/).length;
  let k = toks.length - 1;
  while (k > 1 && (nb(k) < 3 || lg(k) < 14) && lg(k - 1) <= 24) k--;
  return esc([...toks.slice(0, k), toks.slice(k).join(NB)].join(' '));
}
const fr = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/[\u202f ]/g, NB);
/** « +1,82 % », « −3,16 % » : le vrai signe moins, jamais le trait d'union. */
export const variationFr = (v: number) => `${v >= 0 ? '+' : '−'}${fr(Math.abs(v))}${NB}%`;
const rempli = (s: string | undefined | null): s is string => !!s && s.trim().length > 0;

// ─── Briques ─────────────────────────────────────────────────────────────────

const p = (html: string, st: string, cls = '') => `<p${cls ? ` class="${cls}"` : ''} style="margin:0;${st}">${html}</p>`;
const txt = (s: string, o: { t?: number; h?: number; m?: string; c?: 'texte' | 'doux' } = {}) =>
  p(phrases(s), `margin:${o.m ?? '0'};font-family:${SANS};font-size:${o.t ?? 16}px;line-height:${o.h ?? 25}px;color:${C[o.c ?? 'texte']};${CENTRE}`, `c-${o.c ?? 'texte'}`);
/** Une rangée dans les marges du mail. */
const ligne = (contenu: string, haut: number, bas: number) =>
  `<tr><td align="center" class="px f-papier" style="background:${C.papier};padding:${haut}px 48px ${bas}px;text-align:center;">${contenu}</td></tr>`;
const noir = (contenu: string, style: string, cls = '') =>
  `<tr><td align="center"${cls ? ` class="${cls}"` : ''} bgcolor="${BANDE.fond}" style="background:${BANDE.fond};${style}">${contenu}</td></tr>`;
const blocGris = (contenu: string, pad = '24px 26px 26px') =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="f-bloc" bgcolor="${C.bloc}" style="background:${C.bloc};border-radius:6px;border-collapse:separate;"><tr><td align="center" class="pad-bloc" style="padding:${pad};text-align:center;">${contenu}</td></tr></table>`;
/**
 * Titre de rubrique en deux tons, comme sur le site, sur une seule ligne (choix du 19/12/2026) :
 * le noir, puis le gris. Chaque ton reste d'un seul tenant : quand la ligne est trop courte, le
 * titre passe sur deux lignes au changement de ton, jamais au milieu de « L'Afrique de l'Ouest ».
 */
function titreRubrique(noirTxt: string, grisTxt: string): string {
  return `<h2 class="c-encre h2" style="margin:0;font-family:${TITRE};font-size:26px;line-height:32px;font-weight:700;letter-spacing:-0.02em;color:${C.encre};${CENTRE}">${dUnTenant(noirTxt)} <span class="c-gris" style="color:${C.gris};">${dUnTenant(grisTxt)}</span></h2>`;
}
const intertitre = (s: string, m: string) => p(t(s), `margin:${m};font-family:${SANS};font-size:15px;line-height:21px;font-weight:700;color:${C.encre};${CENTRE}`, 'c-encre');

/**
 * L'image d'une photo, son crédit gravé quand l'admin l'a fait : bord à bord, ou dans les marges
 * et arrondie. Toujours « width:100% » et un plafond en pixels : écrite dans l'autre sens, une
 * image bloquée par la messagerie gardait ses 504 px et poussait tout le mail hors de l'écran
 * d'un téléphone (552 px mesurés sur 393, corrigé le 01/01/2027). La hauteur annoncée réserve
 * la place : sur une connexion lente, le texte ne saute pas quand la photo arrive.
 */
function imagePhoto(ph: BriefPhoto, pleine: boolean): string {
  const src = rempli(ph.urlCreditGrave) ? ph.urlCreditGrave : ph.url;
  const commun = `height:auto;border:0;margin:0 auto;font-family:${SANS};font-size:14px;color:${C.doux};`;
  return pleine
    ? `<img src="${esc(src)}" width="600" height="338" alt="${esc(ph.alt ?? '')}" style="display:block;width:100%;max-width:600px;${commun}">`
    : `<img src="${esc(src)}" width="504" height="284" alt="${esc(ph.alt ?? '')}" style="display:block;width:100%;max-width:504px;border-radius:6px;${commun}">`;
}
/**
 * Le crédit sous la photo, aligné à droite, seulement quand il n'est pas gravé dedans : une
 * photo d'avant le 19/12/2026, ou un crédit que l'admin n'a pas pu graver.
 */
function creditSous(ph: BriefPhoto): string {
  if (!rempli(ph.credit) || rempli(ph.urlCreditGrave)) return '';
  return p(t(ph.credit), `margin:7px 0 0;font-family:${SANS};font-size:11px;line-height:15px;color:${C.doux};text-align:right;`, 'c-doux');
}

/** Une photo bord à bord a sa rangée sans marges ; une photo de rubrique garde les marges du mail. */
function rangeePhoto(ph: BriefPhoto | undefined, pleine: boolean, haut: number): string {
  if (!ph || !rempli(ph.url)) return '';
  const credit = creditSous(ph);
  return pleine
    ? `<tr><td class="f-papier" style="background:${C.papier};padding:${haut}px 0 0;">${imagePhoto(ph, true)}</td></tr>` + (credit ? ligne(credit, 0, 0) : '')
    : ligne(imagePhoto(ph, false) + credit, haut, 0);
}

/** Une info du numéro, telle que la semaine en chiffres la montre. */
export interface InfoDuReleve { titre: string; chiffre: string; unite: string; lieu: string; date: string }

const repere = (titre: string, r: BriefRepere, lieu: string): InfoDuReleve =>
  ({ titre: titre.trim(), chiffre: r.chiffre?.trim() ?? '', unite: r.unite?.trim() ?? '', lieu: r.lieu?.trim() || lieu, date: r.date?.trim() ?? '' });

/**
 * Toutes les infos du numéro, dans l'ordre où elles se lisent : l'info de la semaine, puis les brèves.
 * Un numéro qui n'en a qu'une n'a rien à lister : son titre se répéterait deux fois de suite.
 */
export function infosDuReleve(b: BriefContenu): InfoDuReleve[] {
  const infos = [
    ...(rempli(b.info.titre) ? [repere(b.info.titre, b.info, '')] : []),
    ...brevesParRubrique(b).flatMap((g) => g.items.map((x) => repere(x.titre, x, x.zone ? LIEU_DE_LA_RUBRIQUE[x.zone] ?? '' : ''))),
  ];
  return infos.length > 1 ? infos : [];
}
/** « Abidjan, 31 décembre ». */
export const lieuEtDate = (x: InfoDuReleve) => [x.lieu, x.date].filter(Boolean).join(', ');
/** Un chiffre signé est une variation : « +44,93 % » monte, « −2,2 % » baisse. */
const sensDe = (chiffre: string): 'hausse' | 'baisse' | null => (/^\+/.test(chiffre) ? 'hausse' : /^[-−]/.test(chiffre) ? 'baisse' : null);
/** Le chiffre tel qu'il s'affiche : d'un seul tenant, avec le vrai signe moins. */
const chiffreAffiche = (s: string) => dUnTenant(s).replace(/^-/, '−');

/**
 * La semaine en chiffres : une ligne par info, son titre à gauche, son chiffre à droite, comme
 * sur un relevé de compte. Sur le noir de la une, ou sur blanc sous « Bonjour. » le lundi.
 */
function releve(infos: InfoDuReleve[], surNoir: boolean): string {
  const c = surNoir
    ? { titre: BANDE.blanc, doux: BANDE.texte, filet: BANDE.filet, hausse: BANDE.hausse, baisse: BANDE.baisse }
    : { titre: C.encre, doux: C.doux, filet: C.filet, hausse: C.hausse, baisse: C.baisse };
  // Sur le noir de la une, les couleurs sont les mêmes en clair et en sombre : pas de classe.
  const k = (classe: string) => (surNoir ? '' : classe);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${infos.map((x) => {
    const sens = sensDe(x.chiffre);
    const sous = lieuEtDate(x);
    const droite = x.chiffre
      ? p(chiffreAffiche(x.chiffre), `font-family:${TITRE};font-size:24px;line-height:27px;font-weight:700;letter-spacing:-0.02em;color:${sens ? c[sens] : c.titre};white-space:nowrap;font-variant-numeric:tabular-nums;`, `${k(sens ? `t-${sens}` : 'c-encre')} rel-n`.trim())
        + (x.unite ? p(dUnTenant(x.unite), `margin:1px 0 0;font-family:${SANS};font-size:12px;line-height:16px;color:${c.doux};white-space:nowrap;`, k('c-doux')) : '')
      : '';
    return `<tr><td${k('b-filet') ? ' class="b-filet"' : ''} valign="middle" style="border-top:1px solid ${c.filet};padding:13px 14px 14px 0;text-align:left;">`
      + p(titreSoude(x.titre), `font-family:${SANS};font-size:16px;line-height:21px;font-weight:600;letter-spacing:-0.005em;color:${c.titre};`, k('c-encre'))
      + (sous ? p(t(sous), `margin:3px 0 0;font-family:${SANS};font-size:13px;line-height:17px;color:${c.doux};`, k('c-doux')) : '')
      + `</td><td${k('b-filet') ? ' class="b-filet"' : ''} valign="middle" align="right" width="1%" style="border-top:1px solid ${c.filet};padding:13px 0 14px;text-align:right;white-space:nowrap;">${droite}</td></tr>`;
  }).join('')}</table>`;
}

/** Le nombre écrit dans « 9,81 % » ou « 1 821 milliards » ; null sans nombre, ou s'il est négatif ou nul. */
export function nombreEcrit(s: string): number | null {
  const m = /^\s*(\d[\d\s\u00a0\u202f]*(?:,\d+)?)/.exec(s);
  const n = m ? Number(m[1]!.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')) : 0;
  return n > 0 ? n : null;
}
/** Les barres prêtes à dessiner, longueur en pour cent de la plus grande ; aucune tant qu'un chiffre manque. */
export function barresDuGraphique(g: BriefGraphique | undefined): Array<{ nom: string; valeur: string; part: number }> {
  const barres = (g?.barres ?? []).filter((x) => rempli(x.nom) || rempli(x.valeur));
  const nombres = barres.map((x) => nombreEcrit(x.valeur));
  if (barres.length < 2 || barres.length > 4 || nombres.some((n) => n === null)) return [];
  const max = Math.max(...nombres.map((n) => n!));
  return barres.map((x, i) => ({ nom: x.nom.trim(), valeur: x.valeur.trim(), part: Math.max(1, Math.round((nombres[i]! / max) * 1000) / 10) }));
}
/** En dessous, le chiffre ne tient plus dans sa barre : il s'écrit à côté. */
const PART_DU_CHIFFRE = 34;

/** Le graphique de l'info de la semaine : des barres en tableaux, lisibles même images bloquées. */
function graphique(g: BriefGraphique | undefined): string {
  const barres = barresDuGraphique(g);
  if (!g || !barres.length) return '';
  const chiffre = `font-family:${SANS};font-size:21px;line-height:46px;font-weight:700;letter-spacing:-0.01em;white-space:nowrap;`;
  const barre = (x: { nom: string; valeur: string; part: number }, forte: boolean) => {
    const dedans = x.part >= PART_DU_CHIFFRE;
    const fond = forte ? '#111111' : '#dcdee2';
    return `<tr><td style="padding:0 0 4px;text-align:left;"><span class="c-doux" style="font-family:${SANS};font-size:13px;line-height:18px;color:${C.doux};">${dUnTenant(x.nom)}</span></td></tr>`
      + `<tr><td style="padding:0 0 14px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:0;"><tr>`
      + `<td width="${x.part}%" class="${forte ? 'b-fort' : 'b-clair'}" bgcolor="${fond}" style="width:${x.part}%;height:46px;padding:0${dedans ? ' 14px' : ''};border-radius:4px;background:${fond};text-align:right;${chiffre}color:${forte ? '#ffffff' : '#111111'};">${dedans ? dUnTenant(x.valeur) : '&nbsp;'}</td>`
      + (x.part < 100 ? `<td class="c-encre" style="padding:0 0 0 10px;text-align:left;${chiffre}color:${C.encre};">${dedans ? '&nbsp;' : dUnTenant(x.valeur)}</td>` : '')
      + `</tr></table></td></tr>`;
  };
  return p(titreSoude(g.titre), `font-family:${SANS};font-size:15px;line-height:21px;font-weight:700;color:${C.encre};${CENTRE}`, 'c-encre')
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;">${barres.map((x, i) => barre(x, i === barres.length - 1)).join('')}</table>`
    + (rempli(g.note) ? p(t(g.note), `font-family:${SANS};font-size:12px;line-height:17px;color:${C.doux};${CENTRE}`, 'c-doux') : '');
}

/** Le chiffre d'une brève, en grand au-dessus de son titre, avec son unité puis sa précision. */
function grandChiffre(x: BriefRepere): string {
  const chiffre = x.chiffre?.trim();
  if (!chiffre) return '';
  const signe = sensDe(chiffre) !== null;
  // Une variation reste seule en grand : « +44,93 % », et « en 2026 » dessous.
  const unite = !signe && rempli(x.unite) ? ` <span class="c-gris" style="color:${C.gris};font-size:20px;letter-spacing:-0.01em;">${dUnTenant(x.unite)}</span>` : '';
  const dessous = [signe ? x.unite : '', x.precision].filter(rempli).join(' ');
  return p(chiffreAffiche(chiffre) + unite, `font-family:${TITRE};font-size:38px;line-height:42px;font-weight:700;letter-spacing:-0.03em;color:${C.encre};text-align:center;`, 'c-encre')
    + (dessous ? p(t(dessous), `margin:2px 0 0;font-family:${SANS};font-size:14px;line-height:19px;color:${C.doux};${CENTRE}`, 'c-doux') : '');
}
function breve(x: BriefBreve, haut: number): string {
  const chiffre = grandChiffre(x);
  return ligne(chiffre
    + p(titreSoude(x.titre), `margin:${chiffre ? 12 : 0}px 0 0;font-family:${TITRE};font-size:20px;line-height:26px;font-weight:700;letter-spacing:-0.01em;color:${C.encre};${CENTRE}`, 'c-encre')
    + (rempli(x.texte) ? txt(x.texte, { m: '8px 0 0' }) : ''), haut, 0);
}

/** Les marchés, une ligne par cours : le nom à gauche, la clôture et la semaine à droite. */
function tableMarches(tuiles: BriefTuile[]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${tuiles.map((m, i) => {
    const filet = i ? `border-top:1px solid ${C.filet};` : '';
    const v = m.variation !== null && Number.isFinite(m.variation) ? m.variation : null;
    return `<tr><td class="b-filet" valign="middle" style="${filet}padding:13px 8px 13px 0;text-align:left;">`
      + p(t(m.nom), `font-family:${SANS};font-size:16px;line-height:21px;font-weight:600;color:${C.encre};`, 'c-encre')
      + (rempli(m.sous) ? p(t(m.sous), `font-family:${SANS};font-size:13px;line-height:18px;color:${C.doux};`, 'c-doux') : '')
      + `</td><td class="b-filet" valign="middle" align="right" style="${filet}padding:13px 0;text-align:right;">`
      + p(esc(m.valeur.trim().replace(/ /g, NB)), `font-family:${SANS};font-size:19px;line-height:23px;font-weight:700;letter-spacing:-0.01em;color:${C.encre};white-space:nowrap;font-variant-numeric:tabular-nums;`, 'c-encre')
      // Le sens se lit au signe, jamais à la couleur seule.
      + (v === null ? '' : p(variationFr(v), `font-family:${SANS};font-size:14px;line-height:18px;font-weight:600;color:${v >= 0 ? C.hausse : C.baisse};white-space:nowrap;font-variant-numeric:tabular-nums;`, v >= 0 ? 't-hausse' : 't-baisse'))
      + `</td></tr>`;
  }).join('')}</table>`;
}

// ─── Mur NFI+ et document ────────────────────────────────────────────────────

/** Le mur NFI+ de la version gratuite, mêmes mots que le mur en ligne (accord du 10/12/2026). */
function murNfiPlus(siteUrl: string): string {
  return ligne(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-top:1px solid #e5e5e5;" class="b-filet"><tr><td style="padding:40px 0 0;text-align:center;">`
    + p(`La connaissance,<br><span class="c-gris" style="color:${C.gris};">votre meilleur${NB}capital.</span>`, `font-family:${SANS};color:${C.encre};font-size:24px;font-weight:700;letter-spacing:-0.5px;line-height:1.15;text-align:center;`, 'c-encre')
    + p(`La suite de cette newsletter<br>est réservée aux membres${NB}NFI+.`, `margin:16px 0 0;font-family:${SANS};color:#4b5563;font-size:16px;line-height:1.6;text-align:center;`, 'c-texte')
    + `<a href="${esc(`${siteUrl}/plus/tarifs?ref=newsletter_paywall`)}" class="f-btn c-btn" style="display:inline-block;margin-top:28px;padding:17px 56px;border-radius:999px;background:#111111;color:#ffffff;font-family:${SANS};font-size:16px;font-weight:600;text-decoration:none;">Rejoindre NFI+</a>`
    + p(t(`Dès ${prixFr(PRIX_UN_MOIS)} pour un mois`).replace(/ (mois)$/, `${NB}$1`).replace(/\u202f/g, NB), `margin:12px 0 0;font-family:${SANS};color:#737373;font-size:14px;line-height:1.5;text-align:center;`, 'c-doux')
    + `<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:36px auto 0;">`
    + OUVRE.map((o) => `<tr><td valign="top" class="c-encre" style="font-family:${SANS};width:26px;padding-bottom:14px;color:${C.encre};font-size:16px;font-weight:700;line-height:1.4;text-align:left;">✓</td><td class="c-encre" style="font-family:${SANS};padding-bottom:14px;color:${C.encre};font-size:16px;font-weight:600;line-height:1.4;text-align:left;">${t(o.titre)}</td></tr>`).join('')
    + `</table></td></tr></table>`, 8, 8);
}

/** Couleurs du mode sombre : media query, plus la classe .sombre pour l'aperçu de l'admin. */
function cssSombre(): string {
  const r: Record<string, string> = {
    '.f-page': `background:${S.page}`, '.f-papier': `background:${S.papier}`, '.f-bloc': `background:${S.bloc}`,
    '.c-encre': `color:${S.encre}`, '.c-texte': `color:${S.texte}`, '.c-doux': `color:${S.doux}`, '.c-gris': `color:${S.gris}`,
    '.b-filet': `border-color:${S.filet}`, '.f-btn': 'background:#f5f5f5', '.c-btn': 'color:#0b0b0c',
    '.t-hausse': `color:${BANDE.hausse}`, '.t-baisse': `color:${BANDE.baisse}`,
    // Barres du graphique : la dernière ressort en clair, comme elle ressort en noir sur blanc.
    '.b-clair': 'background:#3a3a3f!important;color:#f5f5f5', '.b-fort': 'background:#f5f5f5!important;color:#0b0b0c',
  };
  const e = Object.entries(r);
  return `@media (prefers-color-scheme: dark){${e.map(([k, v]) => `${k}{${v}!important}`).join('')}}\n.sombre ${e.map(([k, v]) => `${k}{${v}!important}`).join('.sombre ')}`;
}

function document(o: { objet: string; apercu: string; tete: string; corps: string; siteUrl: string; unsubscribeUrl?: string; gratuit: boolean }): string {
  const sep = ` <span style="color:${BANDE.sep};">&nbsp;·&nbsp;</span> `;
  const lien = (l: string, href: string) => `<a href="${esc(href)}" style="color:${BANDE.lien};text-decoration:underline;white-space:nowrap;">${t(l)}</a>`;
  const bande = (contenu: string, style: string) => `<tr><td align="center" class="px" bgcolor="${BANDE.fond}" style="background:${BANDE.fond};${style}">${contenu}</td></tr>`;
  const texteBande = (taille: number, c: string) => `font-family:${SANS};font-size:${taille}px;line-height:${taille >= 13 ? 20 : 19}px;color:${c};`;
  const liens = [lien('nfireport.com', o.siteUrl), lien('Confidentialité', `${o.siteUrl}/confidentialite`), lien('Contact', ecrireAuContact())].join(sep);
  const pied =
    // Version gratuite : le mur NFI+ vient de dire le slogan, le pied ne le répète pas.
    (o.gratuit ? '' : bande(`<img src="${esc(o.siteUrl)}/email/slogan-bandeau.png" width="250" height="22" alt="La connaissance, votre meilleur capital." style="display:block;width:250px;max-width:100%;height:auto;border:0;margin:0 auto;font-family:${SANS};font-size:15px;color:${BANDE.lien};">`, 'padding:36px 48px 0;'))
    // « Was this email forwarded to you? » (Morning Brew), « Cet email vous a été transféré ? » (Aktionnaire).
    + bande(`<p style="margin:0;">${t('Cet e-mail vous a été transféré ?')}</p><p style="margin:0;"><a href="${esc(`${o.siteUrl}/newsletter`)}" style="color:${BANDE.lien};text-decoration:underline;">${t('Inscrivez-vous, c’est gratuit.')}</a></p>`, `padding:${o.gratuit ? 36 : 24}px 48px 0;${texteBande(14, BANDE.fort)}font-weight:600;${CENTRE}`)
    + bande(esc(soude('Vous recevez ce message parce que cette adresse est inscrite au Relevé NFI, la newsletter de NFI REPORT.')), `padding:22px 48px 0;${texteBande(13, BANDE.texte)}${CENTRE}`)
    + bande([liens, o.unsubscribeUrl ? lien('Se désabonner du Relevé NFI', o.unsubscribeUrl) : ''].filter(Boolean).join('<br>'), `padding:16px 40px 0;${texteBande(13, BANDE.lien)}`)
    + bande(`<p style="margin:0;">${t(`© ${new Date().getFullYear()} NFI REPORT. Tous droits réservés.`)}</p><p style="margin:0;">${t('Quartier Plateau, 8001 Niamey, Niger')}</p>`, `padding:16px 40px 38px;${texteBande(12, BANDE.mentions)}`);
  // La une, le corps et le pied ont chacun leur fond d'un seul tenant : rangée par rangée, un
  // écran Windows agrandi à 125 % laissait voir un filet clair entre deux bandes noires.
  const bloc = (rangees: string, attributs: string) =>
    `<tr><td ${attributs}><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rangees}</table></td></tr>`;
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${esc(o.objet)}</title>
<style>
:root{color-scheme:light dark}
body{margin:0;padding:0;-webkit-text-size-adjust:100%}
table{border-collapse:collapse}
img{border:0;outline:none;text-decoration:none}
a{text-decoration:none}
@media only screen and (max-width:620px){
.w{width:100%!important}.p0{padding:0!important}
.px{padding-left:24px!important;padding-right:24px!important}
.h2{font-size:24px!important;line-height:30px!important}
.pad-bloc{padding-left:18px!important;padding-right:18px!important}
}
@media only screen and (max-width:389px){
.cit{font-size:22px!important;line-height:29px!important}
}
@media only screen and (max-width:345px){
.px{padding-left:18px!important;padding-right:18px!important}
.cit{font-size:20px!important;line-height:27px!important}
.rel-n{font-size:21px!important}
}
${cssSombre()}
</style>
</head>
<body class="f-page" style="margin:0;padding:0;background:${C.page};">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;">${esc(o.apercu)}${'&nbsp;&zwnj;'.repeat(60)}</div>
<table role="presentation" class="f-page" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page};">
<tr><td align="center" class="p0" style="padding:32px 0 48px;">
<table role="presentation" class="w" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;">
${bloc(o.tete, `bgcolor="${BANDE.fond}" style="background:${BANDE.fond};padding:0;"`)}
${bloc(o.corps, `class="f-papier" bgcolor="${C.papier}" style="background:${C.papier};padding:0 0 52px;"`)}
${bloc(pied, `bgcolor="${BANDE.fond}" style="background:${BANDE.fond};padding:0;"`)}
</table>
</td></tr>
</table>
</body>
</html>`;
}

// ─── Le numéro ───────────────────────────────────────────────────────────────

/** Les cours qui ont un chiffre : une ligne vide ne s'affiche pas (source fiable ou rien). */
export const tuilesAffichees = (b: BriefContenu) => b.marches.tuiles.filter((m) => rempli(m.nom) && rempli(m.valeur));

/**
 * Les brèves rangées par rubrique : le Niger, l'Afrique de l'Ouest, puis le monde. Une brève
 * sans rubrique (brouillon d'avant le 19/12/2026) va dans « En bref », à la fin.
 */
export function brevesParRubrique(b: BriefContenu): Array<{ noir: string; gris: string; items: BriefBreve[] }> {
  const breves = b.breves.filter((x) => rempli(x.titre));
  return [
    ...ZONES.map((z) => ({ noir: RUBRIQUES[z], gris: 'en bref', items: breves.filter((x) => x.zone === z) })),
    { noir: 'En bref', gris: 'les autres infos', items: breves.filter((x) => !x.zone || !ZONES.includes(x.zone)) },
  ].filter((g) => g.items.length);
}

/** Minutes de lecture du texte visible, à 200 mots par minute, jamais moins d'une. */
export function minutesDeLecture(html: string): number {
  const mots = html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').split(/[\s\u00a0]+/).filter((w) => /\p{L}/u.test(w)).length;
  return Math.max(1, Math.ceil(mots / MOTS_PAR_MINUTE));
}

export function renderBriefHtml({ issue, siteUrl, unsubscribeUrl, audience = 'premium' }: RenduBriefProps): string {
  const b = issue.brief;
  const gratuit = audience === 'free';
  const lundi = estUnLundi(issue.issueDateLabel);
  const img = (f: string) => `${esc(siteUrl)}/email/${f}`;
  const infos = infosDuReleve(b);

  // La une : logo, nom du Relevé, date et temps de lecture.
  const tete = (lecture: number) => noir(
    `<img src="${img('logo-une.png')}" width="50" height="38" alt="NFI REPORT" style="display:block;width:50px;height:auto;border:0;margin:0 auto;font-family:${SANS};font-size:12px;line-height:16px;font-weight:600;color:#ffffff;text-align:center;">`
    + `<div style="height:12px;line-height:12px;font-size:0;">&nbsp;</div>`
    + `<img src="${img('releve-une.png')}" width="290" height="59" alt="Le Relevé NFI" style="display:block;width:100%;max-width:290px;height:auto;border:0;margin:0 auto;font-family:${SANS};font-size:26px;line-height:34px;font-weight:700;color:#ffffff;text-align:center;">`
    + p(`${t(issue.issueDateLabel)}<br>${lecture}${NB}minute${lecture > 1 ? 's' : ''} de${NB}lecture`, `margin:10px 0 0;font-family:${SANS};font-size:13px;line-height:19px;color:${BANDE.texte};text-align:center;`),
    `padding:26px 40px ${lundi ? 14 : 0}px;text-align:center;`, 'px');

  // Le lundi, le portrait et la citation ; un autre jour, la semaine en chiffres sur le noir.
  const portrait = b.citation.portrait && rempli(b.citation.portrait.url)
    ? noir(`<img src="${esc(b.citation.portrait.url)}" width="600" height="400" alt="${esc(b.citation.portrait.alt ?? '')}" style="display:block;width:100%;max-width:600px;height:auto;border:0;margin:0 auto;font-family:${SANS};font-size:13px;line-height:18px;color:${BANDE.texte};text-align:center;">`, 'padding:0;')
    : '';
  const citation = () => portrait + noir(
    p('La citation de la semaine', `font-family:${SANS};font-size:13px;line-height:18px;color:${BANDE.texte};${CENTRE}`)
    + p(`“${esc(soude(b.citation.texte.trim()))}”`, `margin:10px 0 0;font-family:${TITRE};font-size:25px;line-height:32px;font-weight:700;letter-spacing:-0.015em;color:${BANDE.blanc};${CENTRE}`, 'cit')
    + (rempli(b.citation.auteur) ? p(t(b.citation.auteur), `margin:12px 0 0;font-family:${SANS};font-size:14px;line-height:20px;font-weight:600;color:${BANDE.argent};${CENTRE}`) : ''),
    `padding:${portrait ? 0 : 24}px 40px 40px;text-align:center;`, 'px');
  // Sans aucun chiffre, la liste annonce le numéro : son titre le dit.
  const enChiffres = infos.some((x) => x.chiffre);
  const semaine = () => noir(
    `<h2 style="margin:0;font-family:${TITRE};font-size:24px;line-height:30px;font-weight:700;letter-spacing:-0.02em;color:${BANDE.blanc};${CENTRE}">${enChiffres ? `${dUnTenant('La semaine')} <span style="color:${BANDE.texte};">${dUnTenant('en chiffres')}</span>` : dUnTenant('Au programme')}</h2>`,
    'padding:30px 48px 16px;text-align:center;', 'px')
    + noir(releve(infos, true), 'padding:0 48px 26px;', 'px');
  const refermee = noir('&nbsp;', 'padding:0 40px 30px;font-size:0;line-height:0;');
  const une = lundi
    ? (rempli(b.citation.texte) ? citation() : refermee)
    : (infos.length ? semaine() : refermee);

  // « Bonjour. », puis, le lundi, la semaine en chiffres.
  let corps = ligne(p('Bonjour.', `font-family:${TITRE};font-size:28px;line-height:34px;font-weight:700;letter-spacing:-0.02em;color:${C.encre};${CENTRE}`, 'c-encre')
    + (rempli(b.bonjour) ? txt(b.bonjour, { m: '10px 0 0' }) : ''), 44, 0);
  if (lundi && infos.length) corps += ligne(releve(infos, false), 20, 0);

  // L'info de la semaine, en profondeur : la photo sur toute la largeur, le graphique, puis les
  // faits, ce que ça change, à retenir.
  if (rempli(b.info.titre)) {
    const photo = b.info.photo && rempli(b.info.photo.url) ? b.info.photo : undefined;
    const barres = graphique(b.info.graphique);
    const recit = b.info.parties.filter((x) => rempli(x.texte)).map((x, i) =>
      (rempli(x.intertitre) ? intertitre(x.intertitre, i ? '24px 0 0' : '0') : '') + txt(x.texte, { m: rempli(x.intertitre) ? '4px 0 0' : i ? '16px 0 0' : '0' })).join('');
    corps += ligne(titreRubrique('L’info', 'de la semaine'), 52, 0) + rangeePhoto(photo, true, 22)
      + ligne(p(titreSoude(b.info.titre), `font-family:${TITRE};font-size:25px;line-height:31px;font-weight:700;letter-spacing:-0.015em;color:${C.encre};${CENTRE}`, 'c-encre'), 20, 0)
      + (barres ? ligne(barres, 24, 0) : '')
      + (recit ? ligne(recit, barres ? 28 : 18, 0) : '');
  }

  if (gratuit) {
    corps += ligne('', 48, 0) + murNfiPlus(siteUrl);
    return document({ objet: issue.subject, apercu: issue.preheader, tete: tete(minutesDeLecture(tete(0) + une + corps)) + une, corps, siteUrl, unsubscribeUrl, gratuit });
  }

  // Les brèves, rubrique par rubrique, du Niger au monde. Seule la première brève d'une
  // rubrique montre sa photo : une photo par rubrique.
  for (const g of brevesParRubrique(b)) {
    const photo = rangeePhoto(g.items[0]!.photo, false, 22);
    corps += ligne(titreRubrique(g.noir, g.gris), 64, 0) + photo + g.items.map((x, i) => breve(x, i ? 44 : photo ? 24 : 22)).join('');
  }

  // Les marchés, après les brèves qui les expliquent.
  const tuiles = tuilesAffichees(b);
  if (tuiles.length) {
    corps += ligne(titreRubrique('Les marchés', 'du Niger à Wall Street'), 64, 0) + ligne(tableMarches(tuiles), 16, 0)
      + ligne((rempli(b.marches.resume) ? txt(b.marches.resume, { m: '14px 0 0' }) : '')
        + (rempli(b.marches.note) ? txt(b.marches.note, { t: 12, h: 17, m: '12px 0 0', c: 'doux' }) : '')
        + p(`<a href="${esc(`${siteUrl}/bourse`)}" class="c-encre" style="color:${C.encre};text-decoration:underline;">Ce que signifient ces${NB}chiffres</a>`, `margin:10px 0 0;font-family:${SANS};font-size:14px;line-height:20px;font-weight:600;${CENTRE}`), 0, 0);
  }

  const agenda = b.agenda.filter((a) => rempli(a.titre));
  if (agenda.length) {
    corps += ligne(titreRubrique('Ce qui arrive', 'cette semaine'), 64, 0)
      + ligne(agenda.map((a, i) =>
        p(`${t(a.jours)} <span class="c-gris" style="color:${C.gris};">${t(a.mois)}</span>`, `margin:${i ? '32px' : '22px'} 0 0;font-family:${TITRE};font-size:32px;line-height:36px;font-weight:700;letter-spacing:-0.02em;color:${C.encre};${CENTRE}`, 'c-encre')
        + p(titreSoude(a.titre), `margin:6px 0 0;font-family:${SANS};font-size:17px;line-height:23px;font-weight:700;color:${C.encre};${CENTRE}`, 'c-encre')
        + (rempli(a.texte) ? txt(a.texte, { m: '5px 0 0' }) : '')).join(''), 0, 0);
  }

  if (b.mot && rempli(b.mot.mot)) {
    corps += ligne(titreRubrique('Le mot', 'de la semaine'), 64, 0)
      + ligne(blocGris(p(esc(titreTypo(b.mot.mot)), `font-family:${TITRE};font-size:30px;line-height:36px;font-weight:700;letter-spacing:-0.02em;color:${C.encre};${CENTRE}`, 'c-encre')
        + (rempli(b.mot.definition) ? txt(b.mot.definition, { m: '12px 0 0' }) : '')
        + (rempli(b.mot.actualite) ? txt(b.mot.actualite, { m: '12px 0 0' }) : ''), '26px 26px 28px'), 22, 0);
  }

  return document({ objet: issue.subject, apercu: issue.preheader, tete: tete(minutesDeLecture(tete(0) + une + corps)) + une, corps, siteUrl, unsubscribeUrl, gratuit });
}
