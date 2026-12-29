import type { ReactNode } from 'react';
import { typographier } from '@/lib/typographie';
import styles from './TexteJustifie.module.css';

/**
 * Classe du texte des pages légales. Elle se pose sur l'élément qui porte le
 * texte, avec data-justifie pour que ReglageJustifie en règle les fins de
 * ligne, jamais sur un parent de paragraphes : la règle de base
 * « p { text-wrap: pretty } » de globals.css l'emporterait sur eux.
 */
export const classeJustifie = styles.justifie;

/**
 * Adresses web et courriels : jamais de césure (Chrome coupait « nfireport.-com »).
 * Un courriel peut seulement passer à la ligne après « @ », sans tiret : sinon,
 * sur iPhone, la ligne qui le précède se creusait de blancs de 40 à 50 px
 * (« écrivez à ⏎ contact@nfireport.com », vu le 05/12/2026).
 */
const ADRESSE = String.raw`(?:https?:\/\/)?[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?:https?:\/\/)?(?:www\.)?[\w-]+(?:\.[\w-]+)*\.(?:com|ne|org|net|fr|int|gov)(?:\/[^\s,;)]*)?`;

/**
 * Numéro de téléphone (« +227 91 70 71 94 ») : un lien d'appel. Safari ne
 * transforme plus seul les numéros en liens (formatDetection) : il le faisait
 * avant l'arrivée de React, qui redessinait alors la page (Mentions légales,
 * 07/12/2026). Le numéro garde ses espaces : d'un seul tenant, il laissait de
 * grands blancs dans la ligne justifiée d'avant à presque toutes les largeurs
 * de téléphone (mesuré le 07/12/2026). Sans soulignement : la justification
 * écarte ses chiffres, et le trait courait sous les blancs ; le lien se
 * reconnaît à sa couleur, plus foncée que le texte, et à sa graisse : la
 * couleur seule ne suffisait pas aux règles d'accessibilité (11/12/2026).
 */
const NUMERO = String.raw`\+\d{3}(?:[ \u00a0\u202f]\d{2}){4}`;
const EST_NUMERO = new RegExp(`^${NUMERO}$`);
const ADRESSE_OU_NUMERO = new RegExp(`(${ADRESSE}|${NUMERO})`, 'g');

/**
 * La marque ne se coupe jamais en fin de ligne (« NFI Re- ⏎ port », vu dans
 * Safari le 06/12/2026). Les noms de lieux gardent leur césure, comme dans la
 * presse : les protéger aussi laissait des lignes de fin d'un seul mot sur
 * téléphone (« compétente. » à 390 px, mesuré le 06/12/2026).
 */
const SANS_CESURE = /\b(Report|REPORT)\b/;

const marque = (morceau: string, rang: string) =>
  morceau.split(SANS_CESURE).map((bout, i) =>
    i % 2 === 1 ? (
      <span key={`${rang}-${i}`} className="[hyphens:none]">
        {bout}
      </span>
    ) : (
      bout
    ),
  );

/**
 * Un mot composé à traits d'union qui porte un chiffre : une référence
 * (« 2017-28 ») ou un identifiant (RCCM « NE-NIM-01-2026-B12-00204 »). Il ne
 * se coupe jamais, par le style (`whitespace-nowrap`), et garde ses vrais
 * traits d'union : avant le 23/12/2026, des traits d'union insécables (U+2011)
 * remplaçaient ceux entre deux chiffres, et le numéro copié ne se retrouvait
 * plus dans le registre du commerce. Un composé sans chiffre (« c'est-à-dire »)
 * garde ses coupures.
 */
const COMPOSE = /([\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)+)/u;

const sansCesure = (morceau: string, rang: number | string) =>
  morceau.split(COMPOSE).flatMap((bout, j) =>
    j % 2 === 1 && /\d/.test(bout) ? (
      <span key={`${rang}-r${j}`} className="whitespace-nowrap">
        {bout}
      </span>
    ) : (
      marque(bout, `${rang}-${j}`)
    ),
  );

/**
 * Groupes de mots qui ne se séparent pas d'une ligne à l'autre (relevé du
 * 23/12/2026 sur téléphone : « NFI Group / SARL », « du 3 mai / 2017 »,
 * « « Supprimer / mon compte » », « (Google / API Services… ») : la raison
 * sociale, une date en toutes lettres, un nom de règle ou de page, et un
 * libellé court entre guillemets (un bouton, un lien), jamais plus de quatre
 * mots ni vingt-quatre signes, pour tenir sur un écran de 320 px. Soudés par
 * des espaces insécables, que le régleur lit comme un seul bloc.
 */
const NOMS = ['NFI Group SARL', 'Google API Services', 'User Data Policy', 'Wikimedia Commons', 'Mon compte'];
const NOMS_SOUDES = new RegExp(`\\b(?:${NOMS.map((nom) => nom.replace(/ /g, '[ \\u00a0]')).join('|')})\\b`, 'g');
const MOIS = 'janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre';
const DATE_EN_LETTRES = new RegExp(`\\b(?:1er|[1-3]?\\d)[ \\u00a0](?:${MOIS})[ \\u00a0]\\d{4}\\b`, 'g');
const LIBELLE_ENTRE_GUILLEMETS = /«\u00a0([^«»\n]{1,24}?)\u00a0»/g;

function souderGroupes(texte: string): string {
  const insecables = (groupe: string) => groupe.replace(/ /g, '\u00a0');
  return texte
    .replace(NOMS_SOUDES, insecables)
    .replace(DATE_EN_LETTRES, insecables)
    .replace(LIBELLE_ENTRE_GUILLEMETS, (tout: string, libelle: string) =>
      libelle.split(/[ \u00a0]+/).filter(Boolean).length <= 4 ? insecables(tout) : tout,
    );
}

/**
 * Ligne « Libellé : valeur » d'une liste (identité de l'éditeur, Mentions
 * légales, 07/12/2026) : seule sur sa ligne, avec une autre ligne du même
 * genre juste au-dessus ou juste en dessous. Le libellé et la valeur restent
 * chacun d'un seul tenant. Quand la ligne ne tient pas (le RCCM sur un écran
 * de 320 px), la valeur passe entière sous son libellé au lieu de se couper à
 * un tiret, et le libellé, d'un bloc, n'est jamais écarté de ses deux-points
 * par la justification.
 */
const LIGNE_LIBELLE = /^(\p{Lu}[\p{L}’ -]{0,23}?)[ \u00a0\u202f]:[ \u00a0](\S.*)$/u;

/** Adresses, courriels, numéros et marque d'un morceau de texte déjà typographié. */
function miseEnForme(propre: string, cle: string) {
  return propre.split(ADRESSE_OU_NUMERO).flatMap((morceau, rang) => {
    const id = `${cle}${rang}`;
    if (rang % 2 === 0) return sansCesure(morceau, id);
    if (EST_NUMERO.test(morceau)) {
      return (
        <a key={id} href={`tel:+${morceau.replace(/\D/g, '')}`} className="py-[13px] font-medium text-[#111] underline-offset-2 hover:underline">
          {morceau}
        </a>
      );
    }
    const arobase = morceau.indexOf('@');
    if (arobase <= 0) {
      return (
        <span key={id} className="whitespace-nowrap [hyphens:none]">
          {morceau}
        </span>
      );
    }
    return (
      <span key={id} className="[hyphens:none]">
        <span className="whitespace-nowrap">{morceau.slice(0, arobase + 1)}</span>
        <wbr />
        <span className="whitespace-nowrap">{morceau.slice(arobase + 1)}</span>
      </span>
    );
  });
}

/**
 * Texte d'une page légale, aligné à gauche sur téléphone et justifié à partir
 * de 640 px, sans césure : ponctuation et guillemets à la française, « n° »
 * collé à son numéro, références et identifiants (« 2017-28 », RCCM) d'un
 * seul tenant avec leurs vrais traits d'union, « e-mail »
 * jamais coupé après « e- » (vu sur tablette le 06/12/2026), marque d'un
 * seul tenant (« NFI ⏎ Report » vu sur iPhone SE le 08/12/2026), adresses
 * web et courriels sans césure, lignes « Libellé : valeur » d'une liste
 * jamais coupées dedans, raison sociale, dates et libellés courts entre
 * guillemets d'un seul tenant.
 */
export function texteJustifie(texte: string) {
  const propre = souderGroupes(
    typographier(texte)
      .replace(/\bn°[ \u00a0]*/g, 'n°\u00a0')
      .replace(/\b([eE])-mail/g, '$1\u2011mail')
      .replace(/\bNFI[ \u202f](Report|REPORT)\b/g, 'NFI\u00a0$1'),
  );
  const lignes = propre.split('\n');
  const libelle = lignes.map((ligne) => LIGNE_LIBELLE.test(ligne));
  const enListe = libelle.map((oui, i) => oui && (libelle[i - 1] === true || libelle[i + 1] === true));
  if (!enListe.includes(true)) return miseEnForme(propre, '');
  // Le retour à la ligne reste dans le texte du mot qui le précède : le régleur y lit la fin du paragraphe.
  const sortie: ReactNode[] = [];
  let texteCourant = '';
  lignes.forEach((ligne, i) => {
    const retour = i < lignes.length - 1 ? '\n' : '';
    if (!enListe[i]) {
      texteCourant += ligne + retour;
      return;
    }
    if (texteCourant) sortie.push(...miseEnForme(texteCourant, `t${i}-`));
    texteCourant = retour;
    const [, nom, valeur] = ligne.match(LIGNE_LIBELLE)!;
    sortie.push(
      <span key={`l${i}`} className="inline-block [hyphens:none]">
        {nom}
        {'\u00a0:'}
      </span>,
      ' ',
      <span key={`v${i}`} className="inline-block [hyphens:none]">
        {miseEnForme(valeur!, `v${i}-`)}
      </span>,
    );
  });
  if (texteCourant) sortie.push(...miseEnForme(texteCourant, 'fin-'));
  return sortie;
}
