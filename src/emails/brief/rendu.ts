/**
 * Rendu HTML du Relevé NFI, la newsletter du lundi (nommée « Le Brief NFI » jusqu'au 19/12/2026 ;
 * le code garde le mot brief).
 *
 * Design validé par le propriétaire le 14/12/2026 sur la maquette « la quintessence des trois » :
 * la une retravaillée (logo, nom, date, temps de lecture, portrait et citation du post du
 * lundi), « Bonjour. » et le programme, les marchés avec leurs pastilles, l'info de la
 * semaine en profondeur, les brèves, l'agenda, le mot de la semaine, puis le pied noir des
 * mails du site. La version gratuite s'arrête après l'info de la semaine, sur les titres
 * de toute la suite, puis le mur NFI+.
 *
 * Choix du propriétaire du 19/12/2026, sur les maquettes du 17/12 : les brèves en trois rubriques
 * (le Niger, l'Afrique de l'Ouest, le monde), les titres en deux tons sur une seule ligne,
 * la photo de l'info de la semaine sur toute la largeur puis une photo par rubrique, et le
 * crédit gravé en bas à droite de la photo.
 *
 * Même famille que les mails du site (src/lib/emails/edition.ts) : tableaux, styles en
 * ligne, couleurs du mode sombre par classes, texte centré, une phrase par ligne.
 */
import { typo, soude, titreTypo, esc, NB, ecrireAuContact } from '@/lib/emails/edition';
import { OUVRE, PRIX_UN_MOIS, prixFr } from '@/components/nfi-plus/offre';
import type { NewsletterIssue } from '../types';
import { ZONES, type BriefBreve, type BriefContenu, type BriefPhoto, type BriefTuile, type ZoneBreve } from './types';

/** Le nom des rubriques de brèves, en noir dans leur titre ; le gris dit « en bref ». */
export const RUBRIQUES: Record<ZoneBreve, string> = {
  niger: 'Le Niger',
  afrique: 'L’Afrique de l’Ouest',
  monde: 'Le monde',
};
/** Le nom des rubriques dans une phrase : « les brèves du Niger ». */
export const DE_LA_RUBRIQUE: Record<ZoneBreve, string> = { niger: 'du Niger', afrique: 'de l’Afrique de l’Ouest', monde: 'du monde' };

const SANS = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const TITRE = `'Inter Display',${SANS}`;
const CENTRE = 'text-align:center;text-wrap:balance;';
const C = { page: '#efeff0', papier: '#ffffff', bloc: '#f5f5f6', encre: '#111111', texte: '#2b2c30', doux: '#6b6f76', gris: '#8a8e95', filet: '#e4e5e8', hausse: '#15803d', baisse: '#b91c1c' };
const S = { page: '#000000', papier: '#161618', bloc: '#1f1f22', encre: '#f5f5f5', texte: '#d4d6da', doux: '#9a9ea5', gris: '#8a8e95', filet: '#2c2c30' };
const BANDE = { fond: '#0b0b0c', texte: '#8a8e95', lien: '#d4d6da', argent: '#b4b8bf', sep: '#4a4d52', mentions: '#6b6f76', fort: '#d4d6da' };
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
  p(phrases(s), `margin:${o.m ?? '0'};font-family:${SANS};font-size:${o.t ?? 16}px;line-height:${o.h ?? 26}px;color:${C[o.c ?? 'texte']};${CENTRE}`, `c-${o.c ?? 'texte'}`);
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
 * titre passe sur deux lignes au changement de ton, comme le titre validé le 14/12, jamais
 * au milieu de « L'Afrique de l'Ouest ».
 */
function titreRubrique(noirTxt: string, grisTxt: string): string {
  const dUnTenant = (s: string) => esc(typo(s.trim())).replace(/ /g, NB);
  return `<h2 class="c-encre h2" style="margin:0;font-family:${TITRE};font-size:26px;line-height:32px;font-weight:700;letter-spacing:-0.02em;color:${C.encre};${CENTRE}">${dUnTenant(noirTxt)} <span class="c-gris" style="color:${C.gris};">${dUnTenant(grisTxt)}</span></h2>`;
}
const intertitre = (s: string, m: string) => p(t(s), `margin:${m};font-family:${SANS};font-size:14px;line-height:20px;font-weight:700;color:${C.encre};${CENTRE}`, 'c-encre');

/** L'image d'une photo, son crédit gravé quand l'admin l'a fait : bord à bord, ou dans les marges et arrondie. */
function imagePhoto(ph: BriefPhoto, pleine: boolean): string {
  const src = rempli(ph.urlCreditGrave) ? ph.urlCreditGrave : ph.url;
  const commun = `height:auto;border:0;margin:0 auto;font-family:${SANS};font-size:14px;color:${C.doux};`;
  return pleine
    ? `<img src="${esc(src)}" width="600" alt="${esc(ph.alt ?? '')}" style="display:block;width:100%;max-width:600px;${commun}">`
    : `<img src="${esc(src)}" width="504" alt="${esc(ph.alt ?? '')}" style="display:block;width:504px;max-width:100%;border-radius:6px;${commun}">`;
}
/**
 * Le crédit sous la photo, aligné à droite, seulement quand il n'est pas gravé dedans : une
 * photo d'avant le 19/12/2026, ou un crédit que l'admin n'a pas pu graver.
 */
function creditSous(ph: BriefPhoto): string {
  if (!rempli(ph.credit) || rempli(ph.urlCreditGrave)) return '';
  return p(t(ph.credit), `margin:7px 0 0;font-family:${SANS};font-size:11px;line-height:15px;color:${C.doux};text-align:right;`, 'c-doux');
}

/**
 * Un article en rangées (l'info de la semaine, une brève) : la photo, le titre, le texte. La
 * photo bord à bord a sa rangée sans marges, le reste garde les marges du mail.
 */
function article(o: { titre: string; photo?: BriefPhoto; pleine: boolean; taille: number; h: number; corps: string; haut: number }): string {
  const ph = o.photo && rempli(o.photo.url) ? o.photo : undefined;
  const titre = (marge: number) =>
    ligne(p(titreSoude(o.titre), `font-family:${TITRE};font-size:${o.taille}px;line-height:${o.h}px;font-weight:700;letter-spacing:-0.01em;color:${C.encre};${CENTRE}`, 'c-encre'), marge, 0);
  const credit = ph ? creditSous(ph) : '';
  const photo = (marge: number) => {
    if (!ph) return '';
    return o.pleine
      ? `<tr><td class="f-papier" style="background:${C.papier};padding:${marge}px 0 0;">${imagePhoto(ph, true)}</td></tr>` + (credit ? ligne(credit, 0, 0) : '')
      : ligne(imagePhoto(ph, false) + credit, marge, 0);
  };
  const corps = o.corps ? ligne(o.corps, 0, 0) : '';
  return ph ? photo(o.haut) + titre(credit ? 12 : 18) + corps : titre(o.haut) + corps;
}

/** Bloc gris à filets : « Au programme », « Dans la suite de ce numéro ». */
const listeGrise = (titre: string, items: string[]) => ligne(blocGris(
  p(t(titre), `font-family:${SANS};font-size:15px;line-height:20px;font-weight:700;color:${C.encre};${CENTRE}`, 'c-encre')
  + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;">`
  + items.map((x) => `<tr><td class="b-filet" style="padding:12px 4px;border-top:1px solid ${C.filet};text-align:center;">${p(titreSoude(x), `font-family:${SANS};font-size:15px;line-height:21px;font-weight:500;color:${C.encre};${CENTRE}`, 'c-encre')}</td></tr>`).join('')
  + `</table>`, '22px 22px 8px'), 28, 0);

/** Pastille de variation : le sens se lit par le triangle et le signe, jamais par la couleur seule. */
function pastille(v: number): string {
  const h = v >= 0;
  return `<span class="${h ? 'p-hausse' : 'p-baisse'}" style="display:inline-block;padding:3px 10px 3px 9px;border-radius:999px;background:${h ? '#e7f4ec' : '#fdecec'};color:${h ? C.hausse : C.baisse};font-family:${SANS};font-size:13px;line-height:18px;font-weight:600;white-space:nowrap;">${h ? '▲' : '▼'}${NB}${variationFr(v)}</span>`;
}
function cellule(m: BriefTuile, largeur: string): string {
  return `<td width="${largeur}" valign="top" class="cellule" style="width:${largeur};padding:18px 6px 20px;text-align:center;">`
    + p(t(m.nom), `font-family:${SANS};font-size:14px;line-height:19px;font-weight:600;color:${C.encre};text-align:center;`, 'c-encre')
    + (rempli(m.sous) ? p(t(m.sous), `margin:1px 0 0;font-family:${SANS};font-size:12px;line-height:17px;color:${C.doux};text-align:center;`, 'c-doux') : '')
    + p(esc(m.valeur.trim().replace(/ /g, NB)), `margin:8px 0 0;font-family:${TITRE};font-size:27px;line-height:32px;font-weight:700;letter-spacing:-0.02em;color:${C.encre};text-align:center;white-space:nowrap;`, 'c-encre chiffre')
    + (m.variation !== null && Number.isFinite(m.variation) ? `<p style="margin:8px 0 0;text-align:center;">${pastille(m.variation)}</p>` : '')
    + `</td>`;
}
/** Les cases deux par deux ; une case seule sur sa rangée reste au centre. */
function grille(tuiles: BriefTuile[]): string {
  const rangs: string[] = [];
  for (let i = 0; i < tuiles.length; i += 2) {
    const paire = tuiles.slice(i, i + 2);
    rangs.push(paire.length === 2
      ? `<tr>${cellule(paire[0]!, '50%')}${cellule(paire[1]!, '50%')}</tr>`
      : `<tr><td colspan="2" align="center" style="text-align:center;"><table role="presentation" align="center" width="50%" cellpadding="0" cellspacing="0" style="margin:0 auto;"><tr>${cellule(paire[0]!, '100%')}</tr></table></td></tr>`);
  }
  return blocGris(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rangs.join('')}</table>`, '8px 8px');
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
    // Pastilles : fond teinté sombre, chiffre clair (le fond doit l'emporter aussi).
    '.p-hausse': 'background:#13301e!important;color:#4ade80', '.p-baisse': 'background:#3a1a1c!important;color:#f87171',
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
  const pied = `<tr><td class="f-papier" style="background:${C.papier};height:48px;font-size:0;line-height:0;">&nbsp;</td></tr>`
    // Version gratuite : le mur NFI+ vient de dire le slogan, le pied ne le répète pas.
    + (o.gratuit ? '' : bande(`<img src="${esc(o.siteUrl)}/email/slogan-bandeau.png" width="250" alt="La connaissance, votre meilleur capital." style="display:block;width:250px;max-width:100%;height:auto;border:0;margin:0 auto;font-family:${SANS};font-size:15px;color:${BANDE.lien};">`, 'padding:36px 48px 0;'))
    // « Was this email forwarded to you? » (Morning Brew), « Cet email vous a été transféré ? » (Aktionnaire).
    + bande(`<p style="margin:0;">${t('Cet e-mail vous a été transféré ?')}</p><p style="margin:0;"><a href="${esc(`${o.siteUrl}/newsletter`)}" style="color:${BANDE.lien};text-decoration:underline;">${t('Inscrivez-vous, c’est gratuit.')}</a></p>`, `padding:${o.gratuit ? 36 : 24}px 48px 0;${texteBande(14, BANDE.fort)}font-weight:600;${CENTRE}`)
    + bande(esc(soude('Vous recevez ce message parce que cette adresse est inscrite au Relevé NFI, la newsletter de NFI REPORT.')), `padding:22px 48px 0;${texteBande(13, BANDE.texte)}${CENTRE}`)
    + bande([liens, o.unsubscribeUrl ? lien('Se désabonner du Relevé NFI', o.unsubscribeUrl) : ''].filter(Boolean).join('<br>'), `padding:16px 40px 0;${texteBande(13, BANDE.lien)}`)
    + bande(`<p style="margin:0;">${t(`© ${new Date().getFullYear()} NFI REPORT. Tous droits réservés.`)}</p><p style="margin:0;">${t('Quartier Plateau, 8001 Niamey, Niger')}</p>`, `padding:16px 40px 38px;${texteBande(12, BANDE.mentions)}`);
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
.h-une{font-size:23px!important;line-height:31px!important}
.chiffre{font-size:24px!important}.cellule{padding-left:2px!important;padding-right:2px!important}
}
@media only screen and (max-width:360px){
.h-une{font-size:20px!important;line-height:28px!important}
.pad-bloc{padding-left:12px!important;padding-right:12px!important}
}
${cssSombre()}
</style>
</head>
<body class="f-page" style="margin:0;padding:0;background:${C.page};">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;">${esc(o.apercu)}${'&nbsp;&zwnj;'.repeat(60)}</div>
<table role="presentation" class="f-page" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page};">
<tr><td align="center" class="p0" style="padding:32px 0 48px;">
<table role="presentation" class="w" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;">
${o.tete}
${o.corps}
${pied}
</table>
</td></tr>
</table>
</body>
</html>`;
}

// ─── Le numéro ───────────────────────────────────────────────────────────────

/** Les cases des marchés qui ont un chiffre : une case vide ne s'affiche pas (source fiable ou rien). */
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

/** Les titres de ce que la version gratuite ne montre pas, dans l'ordre du numéro complet. */
export function titresDeLaSuite(b: BriefContenu): string[] {
  return [
    ...(tuilesAffichees(b).length ? ['Les marchés de la semaine'] : []),
    ...brevesParRubrique(b).flatMap((g) => g.items.map((x) => x.titre)),
    ...b.agenda.filter((a) => rempli(a.titre)).map((a) => a.titre),
    ...(b.mot && rempli(b.mot.mot) ? ['Le mot de la semaine'] : []),
  ];
}

/** Minutes de lecture du texte visible, à 200 mots par minute, jamais moins d'une. */
export function minutesDeLecture(html: string): number {
  const mots = html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').split(/[\s\u00a0]+/).filter((w) => /\p{L}/u.test(w)).length;
  return Math.max(1, Math.ceil(mots / MOTS_PAR_MINUTE));
}

export function renderBriefHtml({ issue, siteUrl, unsubscribeUrl, audience = 'premium' }: RenduBriefProps): string {
  const b = issue.brief;
  const gratuit = audience === 'free';
  const img = (f: string) => `${esc(siteUrl)}/email/${f}`;

  // Une : logo, nom du Relevé, date, numéro et temps de lecture, puis le portrait et la citation.
  const tete = (lecture: number) => noir(
    `<img src="${img('logo-une.png')}" width="76" alt="NFI REPORT" style="display:block;width:76px;height:auto;border:0;margin:0 auto;font-family:${SANS};font-size:14px;font-weight:700;color:#ffffff;">`
    + `<div style="height:16px;line-height:16px;font-size:0;">&nbsp;</div>`
    + `<img src="${img('releve-une.png')}" width="370" alt="Le Relevé NFI" style="display:block;width:370px;max-width:100%;height:auto;border:0;margin:0 auto;font-family:${SANS};font-size:22px;font-weight:700;color:#ffffff;">`
    + p(`${t(issue.issueDateLabel)}${NB}·${NB}Numéro${NB}${issue.number}<br>${lecture}${NB}minute${lecture > 1 ? 's' : ''} de${NB}lecture`, `margin:10px 0 0;font-family:${SANS};font-size:13px;line-height:19px;color:${BANDE.texte};text-align:center;`),
    'padding:34px 40px 0;text-align:center;', 'px');
  const portrait = b.citation.portrait && rempli(b.citation.portrait.url)
    ? noir(`<img src="${esc(b.citation.portrait.url)}" width="600" alt="${esc(b.citation.portrait.alt ?? '')}" style="display:block;width:100%;max-width:600px;height:auto;border:0;margin:0 auto;font-family:${SANS};font-size:15px;color:${BANDE.argent};">`, 'padding:24px 0 0;')
    : '';
  // Sans citation, la une se referme sous la date : ni guillemets vides, ni portrait seul.
  const une = !rempli(b.citation.texte)
    ? noir('&nbsp;', 'padding:0 40px 30px;font-size:0;line-height:0;')
    : portrait + noir(
      p('La citation de la semaine', `margin:0;font-family:${SANS};font-size:13px;line-height:18px;color:${BANDE.texte};${CENTRE}`)
      + p(`“${esc(soude(b.citation.texte.trim()))}”`, `margin:10px 0 0;font-family:${TITRE};font-size:26px;line-height:34px;font-weight:700;letter-spacing:-0.015em;color:#ffffff;${CENTRE}`, 'h-une')
      + (rempli(b.citation.auteur) ? p(t(b.citation.auteur), `margin:12px 0 0;font-family:${SANS};font-size:14px;line-height:20px;font-weight:600;color:${BANDE.argent};${CENTRE}`) : '')
      + (rempli(b.citation.commentaire) ? p(phrases(b.citation.commentaire), `margin:18px auto 0;max-width:420px;font-family:${SANS};font-size:15px;line-height:24px;color:${BANDE.argent};${CENTRE}`) : ''),
      `padding:${portrait ? 6 : 38}px 40px 46px;text-align:center;`, 'px');

  // « Bonjour. », puis le programme du numéro complet (la version gratuite ne l'a pas).
  let corps = ligne(p('Bonjour.', `font-family:${TITRE};font-size:28px;line-height:34px;font-weight:700;letter-spacing:-0.02em;color:${C.encre};${CENTRE}`, 'c-encre')
    + (rempli(b.bonjour) ? txt(b.bonjour, { m: '12px 0 0' }) : ''), 46, 0);
  const programme = b.programme.filter(rempli);
  if (!gratuit && programme.length) corps += listeGrise('Au programme', programme);

  // L'info de la semaine, en profondeur : les faits, ce que ça change, à retenir.
  const parties = b.info.parties.filter((x) => rempli(x.texte));
  const corpsInfo = parties.map((x, i) => (rempli(x.intertitre) ? intertitre(x.intertitre, i ? '20px 0 0' : '16px 0 0') : '') + txt(x.texte, { m: rempli(x.intertitre) ? '4px 0 0' : '16px 0 0' })).join('');
  // Sa photo sur toute la largeur du mail.
  const info = rempli(b.info.titre)
    ? ligne(titreRubrique('L’info', 'de la semaine'), 56, 0)
      + article({ titre: b.info.titre, photo: b.info.photo, pleine: true, taille: 23, h: 29, corps: corpsInfo, haut: 22 })
    : '';

  if (gratuit) {
    const suite = titresDeLaSuite(b);
    corps += info + (suite.length ? listeGrise('Dans la suite de ce numéro', suite) : '') + ligne('', 36, 0) + murNfiPlus(siteUrl);
    const html = (lecture: number) => document({ objet: issue.subject, apercu: issue.preheader, tete: tete(lecture) + une, corps, siteUrl, unsubscribeUrl, gratuit });
    return html(minutesDeLecture(tete(0) + une + corps));
  }

  // Les marchés, juste après le programme, puis quelques phrases qui disent ce qu'ils veulent dire.
  const tuiles = tuilesAffichees(b);
  if (tuiles.length) {
    corps += ligne(titreRubrique('Les marchés', 'du Niger à Wall Street'), 56, 0) + ligne(grille(tuiles), 22, 0)
      + ligne((rempli(b.marches.resume) ? txt(b.marches.resume, { m: '18px 0 0' }) : '')
        + (rempli(b.marches.note) ? txt(b.marches.note, { t: 12, h: 18, m: '14px 0 0', c: 'doux' }) : '')
        + p(`<a href="${esc(`${siteUrl}/bourse`)}" class="c-encre" style="color:${C.encre};text-decoration:underline;">Ce que signifient ces${NB}chiffres</a>`, `margin:8px 0 0;font-family:${SANS};font-size:13px;line-height:18px;font-weight:600;${CENTRE}`), 0, 0);
  }
  corps += info;

  // Les brèves, rubrique par rubrique, du Niger au monde. Seule la première brève d'une
  // rubrique montre sa photo : une photo par rubrique.
  for (const g of brevesParRubrique(b)) {
    corps += ligne(titreRubrique(g.noir, g.gris), 60, 0) + g.items.map((x, i) => {
      const ph = i === 0 && x.photo && rempli(x.photo.url) ? x.photo : undefined;
      const corpsBreve = rempli(x.texte) ? txt(x.texte, { m: '8px 0 0' }) : '';
      return article({ titre: x.titre, photo: ph, pleine: false, taille: 19, h: 25, corps: corpsBreve, haut: i ? 40 : 22 });
    }).join('');
  }

  const agenda = b.agenda.filter((a) => rempli(a.titre));
  if (agenda.length) {
    corps += ligne(titreRubrique('Ce qui arrive', 'cette semaine'), 60, 0)
      + ligne(agenda.map((a, i) =>
        p(`${t(a.jours)} <span class="c-gris" style="color:${C.gris};">${t(a.mois)}</span>`, `margin:${i ? '34px' : '24px'} 0 0;font-family:${TITRE};font-size:32px;line-height:36px;font-weight:700;letter-spacing:-0.02em;color:${C.encre};${CENTRE}`, 'c-encre')
        + p(esc(titreTypo(a.titre)), `margin:8px 0 0;font-family:${SANS};font-size:17px;line-height:24px;font-weight:700;color:${C.encre};${CENTRE}`, 'c-encre')
        + (rempli(a.texte) ? txt(a.texte, { m: '6px 0 0' }) : '')).join(''), 0, 0);
  }

  if (b.mot && rempli(b.mot.mot)) {
    corps += ligne(titreRubrique('Le mot', 'de la semaine'), 60, 0)
      + ligne(blocGris(p(esc(titreTypo(b.mot.mot)), `font-family:${TITRE};font-size:30px;line-height:36px;font-weight:700;letter-spacing:-0.02em;color:${C.encre};${CENTRE}`, 'c-encre')
        + (rempli(b.mot.definition) ? txt(b.mot.definition, { m: '12px 0 0' }) : '')
        + (rempli(b.mot.actualite) ? txt(b.mot.actualite, { m: '12px 0 0' }) : ''), '26px 26px 28px'), 22, 0);
  }

  return document({ objet: issue.subject, apercu: issue.preheader, tete: tete(minutesDeLecture(tete(0) + une + corps)) + une, corps, siteUrl, unsubscribeUrl, gratuit });
}
