import { describe, expect, it } from 'vitest';
import { espacerLesMilliers, reglerLignes } from '../regleur-lignes';

const NB = ' ';
const texte = (html: string) => html.replace(/<[^>]+>/g, '');
/** Groupes de mots qui ne se séparent jamais (reliés par des insécables). */
const groupes = (html: string) => texte(html.replace(/<style[\s\S]*?<\/style>/g, '')).split(' ');

describe('reglerLignes : fins de ligne de la newsletter des membres', () => {
  it('soude chaque mot court au mot qui le suit', () => {
    const sortie = reglerLignes('<p style="font-size:15px">La rente sort du pays sous forme de dividendes des opérateurs étrangers.</p>');
    expect(sortie).toContain(`sous${NB}forme`);
    expect(sortie).toContain(`de${NB}dividendes`);
    expect(groupes(sortie).some((g) => /^(de|des|du|sous)$/.test(g))).toBe(false);
  });

  it('garde ensemble les quatre derniers mots quand ils tiennent sur le plus petit téléphone', () => {
    const sortie = reglerLignes('<p style="font-size:15px">Nous allons travailler chaque semaine avec rigueur pour vous, et vite.</p>');
    const fin = groupes(sortie).at(-1) ?? '';
    expect(fin.split(NB).length).toBeGreaterThanOrEqual(4);
  });

  it('soude une fin trop large pour 320 px seulement à partir de l’écran où elle tient', () => {
    const sortie = reglerLignes(
      '<html><head><style>p{margin:0}</style></head><body><p style="font-size:15px">Le projet doit être attribué au troisième trimestre, selon les termes de référence publiés lundi matin dans la presse régionale spécialisée.</p></body></html>',
    );
    const classe = /class="nfi-s(\d+)"/.exec(sortie);
    expect(classe).not.toBeNull();
    const ecran = Number(classe?.[1]);
    expect(ecran).toBeGreaterThan(320);
    // La règle est posée une seule fois, dans la feuille de style de l'en-tête.
    expect(sortie).toContain(`<style>p{margin:0}@media only screen and (min-width:${ecran}px){.nfi-s${ecran}{white-space:nowrap!important}}</style>`);
  });

  it('fait descendre ensemble les premiers mots d’une phrase', () => {
    const sortie = reglerLignes(
      '<p style="font-size:15px">Le cours de l’once a franchi un record vendredi soir. Des enfants épargnent quand ils voient leurs parents le faire chaque mois.</p>',
    );
    expect(sortie).toMatch(new RegExp(`Des${NB}enfants`));
  });

  it('ne touche jamais aux balises ni à leurs attributs', () => {
    const lien = '<a href="https://nfireport.com/plus?ref=a b" title="l\'offre de la semaine">';
    const sortie = reglerLignes(`<p style="font-size:15px">Lisez ${lien}notre offre</a> et revenez vite nous voir demain matin.</p>`);
    expect(sortie).toContain(lien);
  });

  it('pose ses propres balises à l’intérieur d’un lien qui porte tout le bloc', () => {
    const sortie = reglerLignes(
      '<p data-colonne="198" style="font-size:16px;font-weight:700"><a href="https://www.bceao.int">Calendrier BCEAO : adjudication des bons du Trésor mercredi</a></p>',
    );
    // Toute balise ouverte se ferme dans l'ordre : jamais « <span><a></span></a> ».
    const pile: string[] = [];
    for (const [, fermante, nom] of sortie.matchAll(/<(\/?)([a-z]+)\b[^>]*>/g)) {
      if (fermante) expect(pile.pop()).toBe(nom);
      else pile.push(nom ?? '');
    }
    expect(pile).toHaveLength(0);
  });

  it('garde tel quel un caractère privé collé depuis Word, sans toucher aux balises', () => {
    const puce = '\uf0b7';
    const sortie = reglerLignes(
      `<p style="font-size:15px">${puce} La BRVM monte <strong>fort</strong> cette semaine, portée par les banques.</p>`,
    );
    expect(sortie.split(puce)).toHaveLength(2);
    expect(sortie).toContain('<strong>fort</strong>');
  });

  it('laisse intactes les entités du texte', () => {
    const sortie = reglerLignes(
      '<p style="font-size:15px">Le S&amp;P 500 recule ; la BRVM tient bon, &quot;sans surprise&quot; pour les courtiers de la place.</p>',
    );
    expect(sortie).toContain('S&amp;P');
    expect(sortie).toContain('&quot;sans');
  });

  it('respecte la colonne déclarée et la retire du mail envoyé', () => {
    const sortie = reglerLignes(
      '<p data-colonne="120" style="font-size:16px">Un texte assez long pour être coupé sur plusieurs lignes étroites du téléphone.</p>',
    );
    expect(sortie).not.toContain('data-colonne');
    // 120 px à 16 px : aucun groupe insécable ne dépasse une quinzaine de caractères.
    for (const groupe of groupes(sortie)) expect(groupe.length).toBeLessThanOrEqual(16);
  });

  it('laisse l’en-tête du mail intact quand rien n’est à souder par écran', () => {
    const tete = "<head><title>Le point : l'essentiel</title><style>p{color:red}</style></head>";
    expect(reglerLignes(`${tete}<p>Bonjour à tous.</p>`)).toContain(tete);
  });

  it('ne commence jamais une ligne par le point médian d’une rubrique', () => {
    const sortie = reglerLignes('<p style="font-size:11px;text-transform:uppercase;letter-spacing:4px">Analyse · Industrie</p>');
    expect(sortie).toContain(`Analyse${NB}·`);
  });

  it('garde la flèche d’un lien avec le mot qui la précède', () => {
    expect(reglerLignes('<p style="font-size:14px">Lire l’analyse complète →</p>')).toContain(`complète${NB}→`);
  });

  it('règle chaque paragraphe d’un texte enrichi séparément', () => {
    const sortie = reglerLignes(
      '<p>Premier paragraphe écrit pour la note du rédacteur de cette semaine.</p><p>Second paragraphe, lui aussi assez long pour passer à la ligne.</p>',
    );
    expect(sortie.match(/<p>/g)).toHaveLength(2);
    // Aucune soudure ne passe d'un paragraphe à l'autre.
    expect(sortie).toMatch(/semaine\.(<\/span>)?<\/p><p>Second /);
  });

  it('ne laisse jamais le dernier mot d’un titre seul sur sa ligne', () => {
    // Titre du tableau des marchés vu sur un iPhone de 320 px : « Marchés au dernier ⏎ point ».
    const sortie = reglerLignes('<p style="font-size:28px;font-weight:800;letter-spacing:-0.6px">Marchés au dernier point</p>');
    expect(sortie).toContain(`Marchés au${NB}dernier${NB}point`);
    expect(sortie).not.toContain('nfi-s');
  });

  it('sépare les milliers par une insécable ordinaire, pas par l’espace fine de la ponctuation', () => {
    const sortie = espacerLesMilliers('<p>4\u202f480 FCFA, 72&#x202F;969 FCFA et 1\u202f250\u202f000 ; « Oui\u202f! »</p>');
    expect(sortie).toBe('<p>4\u00a0480 FCFA, 72\u00a0969 FCFA et 1\u00a0250\u00a0000 ; « Oui\u202f! »</p>');
  });

  it('laisse intact un libellé de tableau marqué data-regleur="non", et retire la marque', () => {
    const html = '<p data-regleur="non" style="font-size:11px">BRVM Composite</p><p data-regleur="non">483,06 points</p>';
    expect(reglerLignes(html)).toBe('<p style="font-size:11px">BRVM Composite</p><p>483,06 points</p>');
  });
});
