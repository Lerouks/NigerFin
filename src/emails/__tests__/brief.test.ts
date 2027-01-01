import { describe, it, expect, vi } from 'vitest';

// Le Relevé fige ses chiffres dans le numéro : aucun appel aux cours du jour pendant le rendu.
vi.mock('@/lib/newsletter/market-sync', () => ({
  getLiveMarketRows: async () => { throw new Error('le Relevé ne lit pas les cours du jour au rendu'); },
  getMarketSourceLine: async () => '',
}));
import { renderPremiumBriefingHtml, renderPremiumBriefingText } from '../render';
import { NUMERO_EXEMPLE } from '../brief/exemple';
import { barresDuGraphique, infosDuReleve, minutesDeLecture, nombreEcrit } from '../brief/rendu';
import type { BriefContenu } from '../brief/types';
import { briefVide } from '../brief/types';

const SITE = 'https://nfireport.com';
const DESABO = `${SITE}/api/newsletter/unsubscribe?token=PREVIEW`;
const LUNDI = NUMERO_EXEMPLE.issueDateLabel;
const JEUDI = 'Jeudi 7 janvier 2027';
type Essai = { brief?: BriefContenu; date?: string };
const numero = ({ brief = NUMERO_EXEMPLE.brief, date = LUNDI }: Essai = {}) => ({ ...NUMERO_EXEMPLE, issueDateLabel: date, brief });
const rendre = (audience: 'premium' | 'free', essai?: Essai) =>
  renderPremiumBriefingHtml({ issue: numero(essai), siteUrl: SITE, unsubscribeUrl: DESABO, audience });
const enTexte = (audience: 'premium' | 'free', essai?: Essai) => renderPremiumBriefingText(numero(essai), SITE, audience, DESABO);
/** Le texte visible, sans balises ni insécables, pour chercher des phrases. */
const visible = (html: string) => html.replace(/<(style|title)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/[\u00a0\u202f\u2011]/g, (c) => (c === '\u2011' ? '-' : ' ')).replace(/\s+/g, ' ');
const dansLOrdre = (texte: string, ordre: string[]) => {
  let depuis = 0;
  for (const x of ordre) {
    const i = texte.indexOf(x, depuis);
    expect(i, x).toBeGreaterThanOrEqual(0);
    depuis = i + x.length;
  }
};
const CORPS = ['L’info de la semaine', 'Ce que coûte à l’État', 'Les faits', 'Ce que ça change', 'À retenir', 'Le Niger en bref', 'L’Afrique de l’Ouest en bref', 'Le monde en bref', 'Les marchés', 'Ce que signifient ces chiffres', 'Ce qui arrive cette semaine', 'Le mot de la semaine', 'Cet e-mail vous a été transféré ?'];

describe('le lundi, le Relevé s’ouvre sur la citation (choix du 01/01/2027)', () => {
  it('la citation et son portrait, « Bonjour. », la semaine en chiffres, puis le corps', async () => {
    const html = await rendre('premium');
    dansLOrdre(visible(html), ['Lundi 4 janvier 2027', '4 minutes de lecture', 'La citation de la semaine', 'Le prix d’une chose', 'Henry David Thoreau', 'Bonjour.', 'Le Niger emprunte moins cher', '6,62 %', 'Le dollar remonte face au franc CFA', '619,70', ...CORPS]);
    expect(html).toContain('brief/thoreau-une.jpg');
  });

  it('la version gratuite porte la même une', async () => {
    dansLOrdre(visible(await rendre('free')), ['La citation de la semaine', 'Henry David Thoreau', 'Bonjour.', '6,62 %']);
  });
});

describe('un autre jour, il n’y a pas de citation du tout', () => {
  it('la semaine en chiffres est en une, avant « Bonjour. »', async () => {
    for (const audience of ['premium', 'free'] as const) {
      const html = await rendre(audience, { date: JEUDI });
      const v = visible(html);
      dansLOrdre(v, ['Jeudi 7 janvier 2027', 'La semaine en chiffres', 'Le Niger emprunte moins cher', '6,62 %', 'Le dollar remonte', '619,70', 'Bonjour.', 'L’info de la semaine']);
      expect(v).not.toContain('La citation de la semaine');
      expect(html + enTexte(audience, { date: JEUDI })).not.toMatch(/Thoreau|thoreau|Le prix d’une chose/);
    }
    dansLOrdre(visible(await rendre('premium', { date: JEUDI })), ['Bonjour.', ...CORPS]);
  });

  it('sans aucun chiffre, la liste annonce le numéro au lieu de promettre des chiffres', async () => {
    const b = structuredClone(NUMERO_EXEMPLE.brief);
    for (const x of [b.info, ...b.breves]) { delete x.chiffre; delete x.unite; }
    const v = visible(await rendre('premium', { brief: b, date: JEUDI }));
    dansLOrdre(v, ['Au programme', 'Le Niger emprunte moins cher', 'Le dollar remonte', 'Bonjour.']);
    expect(v).not.toContain('La semaine en chiffres');
  });
});

describe('la semaine en chiffres', () => {
  it('ne se montre pas quand le numéro n’a qu’une info : son titre se répéterait', async () => {
    const b = { ...structuredClone(NUMERO_EXEMPLE.brief), breves: [] };
    for (const date of [LUNDI, JEUDI]) {
      const v = visible(await rendre('premium', { brief: b, date }));
      expect(v.match(/Le Niger emprunte moins cher/g), date).toHaveLength(1);
      expect(v + enTexte('premium', { brief: b, date }).toLowerCase()).not.toMatch(/semaine en chiffres|au programme/i);
    }
  });

  it('reprend toutes les infos dans l’ordre où elles se lisent', () => {
    expect(infosDuReleve(NUMERO_EXEMPLE.brief).map((x) => x.chiffre)).toEqual(['6,62 %', '643', '10', '+44,93 %', '20', '+6,1 %', '619,70']);
  });

  it('donne l’endroit et le jour ; sans endroit écrit, le nom de la rubrique', async () => {
    const v = visible(await rendre('premium'));
    dansLOrdre(v, ['Niger, 30 décembre', 'Niger, 28 décembre', 'Niger et UEMOA, 1er janvier', 'Abidjan, 31 décembre']);
    const b = structuredClone(NUMERO_EXEMPLE.brief);
    delete b.breves[2]!.lieu;
    expect(visible(await rendre('premium', { brief: b }))).toContain('Afrique de l’Ouest, 31 décembre');
  });

  it('met en couleur une variation seulement, avec le vrai signe moins', async () => {
    const b = structuredClone(NUMERO_EXEMPLE.brief);
    b.breves[0]!.chiffre = '-4,2 %';
    const html = await rendre('premium', { brief: b });
    expect(html).toMatch(/class="t-hausse rel-n"[^>]*>\+44,93\u00a0%</);
    expect(html).toMatch(/class="t-baisse rel-n"[^>]*>−4,2\u00a0%</);
    expect(html).toMatch(/class="c-encre rel-n"[^>]*>6,62\u00a0%</);
    expect(html).not.toContain('>-4,2');
  });
});

describe('le corps du Relevé', () => {
  it('ouvre chaque brève sur son chiffre, son unité et sa précision', async () => {
    dansLOrdre(visible(await rendre('premium')), ['Le Niger en bref', '643 milliards FCFA', 'de budget pour 2027', '36 nouveaux puits', 'Le ministère du Pétrole', '10 jours', 'pour répondre à une réclamation', 'Le mobile money', '+44,93 %', 'en 2026', 'La BRVM finit']);
  });

  it('écrit les titres de rubrique en deux tons, le gris jamais coupé', async () => {
    const html = await rendre('premium');
    expect(html).toMatch(/Le\u00a0Niger <span class="c-gris" style="color:#8a8e95;">en\u00a0bref<\/span><\/h2>/);
    expect(html).toContain('<span class="c-gris" style="color:#8a8e95;">du\u00a0Niger\u00a0à\u00a0Wall\u00a0Street</span></h2>');
  });

  it('range les marchés en lignes, avec le signe de leur semaine', async () => {
    const html = await rendre('premium');
    for (const x of ['BRVM Composite', 'BOA Niger', 'S&amp;P 500', 'Dollar', 'Or', 'Pétrole']) expect(html).toContain(`>${x}</p>`);
    expect(html).toContain('71\u00a0660');
    expect(html).toMatch(/class="t-baisse"[^>]*>−0,52\u00a0%</);
    expect(html).toMatch(/class="t-hausse"[^>]*>\+12,11\u00a0%</);
  });

  it('met la photo de l’info sur toute la largeur, puis une seule photo par rubrique', async () => {
    const b = structuredClone(NUMERO_EXEMPLE.brief);
    // Une photo posée sur la deuxième brève d'une rubrique ne s'affiche pas.
    b.breves[1]!.photo = { url: 'https://exemple.nfireport.test/brief/info-mobile.jpg', alt: 'Un téléphone' };
    const html = await rendre('premium', { brief: b });
    expect(html).toContain('<img src="https://exemple.nfireport.test/brief/info-emprunt-credit.jpg" width="600"');
    const photos = [...html.matchAll(/<img src="https:\/\/exemple\.nfireport\.test\/brief\/info-([a-z]+)/g)].map((m) => m[1]);
    expect(photos).toEqual(['emprunt', 'petrole', 'brvm', 'nyse']);
  });

  it('montre le crédit gravé dans la photo sans le répéter, et l’écrit dessous tant qu’il n’est pas gravé', async () => {
    expect(visible(await rendre('premium'))).not.toContain('Photo : Eagle Photography');
    const b = structuredClone(NUMERO_EXEMPLE.brief);
    delete b.info.photo!.urlCreditGrave;
    const html = await rendre('premium', { brief: b });
    expect(html).toContain('<img src="https://exemple.nfireport.test/brief/info-emprunt.jpg" width="600"');
    expect(html).toMatch(/text-align:right;">Photo\u00a0: Eagle Photography<\/p>/);
  });

  it('range à la fin, sous « En bref », une brève d’avant les rubriques', async () => {
    const b = structuredClone(NUMERO_EXEMPLE.brief);
    b.breves.push({ titre: 'Une brève sans rubrique', texte: 'Elle vient d’un ancien brouillon.' });
    dansLOrdre(visible(await rendre('premium', { brief: b })), ['Bonjour.', 'Le monde en bref', 'En bref les autres infos', 'Une brève sans rubrique', 'Ce qui arrive cette semaine']);
  });

  it('n’a que de vrais liens, aucun tiret cadratin, et reste loin de la taille où Gmail coupe un mail', async () => {
    const html = await rendre('premium');
    expect(html).not.toContain('href="#"');
    for (const x of [`${SITE}/bourse`, `${SITE}/newsletter`, DESABO.replace(/&/g, '&amp;')]) expect(html).toContain(`href="${x}"`);
    expect(html).not.toContain('—');
    expect(Buffer.byteLength(html)).toBeLessThan(80_000);
  });

  it('ne force jamais la largeur de l’écran : une image bloquée élargissait le mail sur téléphone', async () => {
    for (const date of [LUNDI, JEUDI]) {
      const html = await rendre('premium', { date });
      for (const [img] of html.matchAll(/<img [^>]*>/g)) {
        const fixe = /[";]width:(\d+)px/.exec(img);
        expect(fixe ? Number(fixe[1]) : 0, img.slice(0, 90)).toBeLessThanOrEqual(250);
      }
    }
  });

  it('a son mode sombre, chiffres et barres compris', async () => {
    const html = await rendre('premium');
    expect(html).toContain('@media (prefers-color-scheme: dark){');
    expect(html).toContain('.f-papier{background:#161618!important}');
    expect(html).toContain('.t-baisse{color:#f87171!important}');
    expect(html).toContain('.b-fort{background:#f5f5f5!important;color:#0b0b0c!important}');
  });
});

describe('le graphique de l’info de la semaine', () => {
  const g = NUMERO_EXEMPLE.brief.info.graphique!;

  it('calcule la longueur des barres sur les chiffres écrits', () => {
    expect(barresDuGraphique(g).map((x) => x.part)).toEqual([100, 67.5]);
    expect(nombreEcrit('4 133,5 milliards FCFA')).toBe(4133.5);
    expect(nombreEcrit('1\u202f821')).toBe(1821);
  });

  it.each([
    ['un seul chiffre', [{ nom: '2025', valeur: '9,81 %' }]],
    ['un chiffre absent', [{ nom: '2025', valeur: '9,81 %' }, { nom: '2026', valeur: '' }]],
    ['un chiffre négatif', [{ nom: '2025', valeur: '9,81 %' }, { nom: '2026', valeur: '−2 %' }]],
    ['cinq barres', Array.from({ length: 5 }, (_, i) => ({ nom: `${i}`, valeur: '1' }))],
  ])('%s : pas de graphique plutôt qu’un graphique faux', async (_cas, barres) => {
    const b = structuredClone(NUMERO_EXEMPLE.brief);
    b.info.graphique = { ...g, barres };
    expect(barresDuGraphique(b.info.graphique)).toEqual([]);
    expect(visible(await rendre('premium', { brief: b }))).not.toContain('Ce que coûte à l’État');
  });

  it('écrit le chiffre d’une petite barre à côté d’elle', async () => {
    const b = structuredClone(NUMERO_EXEMPLE.brief);
    b.info.graphique = { ...g, barres: [{ nom: 'Déficit', valeur: '619' }, { nom: 'Dépenses', valeur: '4 752,5' }] };
    const html = await rendre('premium', { brief: b });
    expect(html).toMatch(/width="13%" class="b-clair"[^>]*>&nbsp;<\/td><td class="c-encre"[^>]*>619<\/td>/);
  });
});

describe('la version gratuite', () => {
  it('s’arrête après l’info de la semaine, sur le mur NFI+', async () => {
    const v = visible(await rendre('free'));
    dansLOrdre(v, ['Bonjour.', 'L’info de la semaine', 'À retenir', 'La suite de cette newsletter est réservée aux membres NFI+.', 'Rejoindre NFI+', 'Cet e-mail vous a été transféré ?']);
    expect(v).toContain('2 minutes de lecture');
    // Les titres et les chiffres annoncent la suite ; les explications, les marchés et le mot restent réservés.
    for (const x of ['en bref', 'Le ministère du Pétrole', '501,11', 'Ce qui arrive', 'Obligation']) expect(v, x).not.toContain(x);
  });

  it('mène au tarif de NFI+', async () => {
    expect(await rendre('free')).toContain(`href="${SITE}/plus/tarifs?ref=newsletter_paywall"`);
  });
});

describe('le contenu saisi dans l’admin', () => {
  it('échappe le HTML tapé dans un champ', async () => {
    const b = structuredClone(NUMERO_EXEMPLE.brief);
    b.info.titre = 'Un <script>alert(1)</script> titre';
    b.breves[0]!.chiffre = '<b>643</b>';
    b.info.graphique!.barres[0]!.nom = '<i>2025</i>';
    const html = await rendre('premium', { brief: b });
    for (const x of ['<script>', '<b>643', '<i>2025']) expect(html).not.toContain(x);
    expect(html).toContain('&lt;script&gt;');
  });

  it('n’affiche ni un cours absent, ni une variation inconnue', async () => {
    const b = structuredClone(NUMERO_EXEMPLE.brief);
    b.marches.tuiles[1]!.valeur = '';
    b.marches.tuiles[3]!.variation = null;
    const html = await rendre('premium', { brief: b });
    expect(html).not.toContain('>BOA Niger</p>');
    expect(html).not.toContain('+1,04');
  });

  it('rend un numéro vide sans planter, et sans rubrique vide', async () => {
    for (const date of [LUNDI, JEUDI, '']) {
      const v = visible(await rendre('premium', { brief: briefVide(), date }));
      expect(v).toContain('Bonjour.');
      for (const x of ['“”', 'La citation de la semaine', 'en chiffres', 'Au programme', 'Les marchés', 'L’info de la semaine', 'en bref', 'Ce qui arrive', 'Le mot de la semaine']) expect(v, x).not.toContain(x);
    }
  });

  it('compte au moins une minute de lecture', () => {
    expect(minutesDeLecture('<p>Bonjour.</p>')).toBe(1);
  });
});

describe('la version texte', () => {
  it('suit l’ordre du mail et donne tout le numéro aux membres NFI+', () => {
    const txt = enTexte('premium');
    dansLOrdre(txt, ['LE RELEVÉ NFI', LUNDI, 'LA CITATION DE LA SEMAINE', 'Bonjour.', 'LA SEMAINE EN CHIFFRES', '- Le Niger emprunte moins cher qu’il y a un an (Niger, 30 décembre) : 6,62 % contre 9,81 %', 'L’INFO DE LA SEMAINE', '- Décembre 2025 : 9,81 %', 'LE NIGER EN BREF', '643 milliards FCFA de budget pour 2027', 'L’AFRIQUE DE L’OUEST EN BREF', 'LE MONDE EN BREF', 'LES MARCHÉS', 'Or (le gramme, en FCFA) : 71 660, −0,35 %', `${SITE}/bourse`, 'CE QUI ARRIVE CETTE SEMAINE', 'LE MOT DE LA SEMAINE : Obligation', DESABO]);
    expect(txt).not.toContain('\u00a0');
  });

  it('coupe la version gratuite au même endroit que le HTML', () => {
    const txt = enTexte('free');
    dansLOrdre(txt, ['LA SEMAINE EN CHIFFRES', 'À retenir', `${SITE}/plus/tarifs?ref=newsletter_paywall`]);
    for (const x of ['EN BREF', 'Le ministère du Pétrole', '501,11', 'Obligation']) expect(txt, x).not.toContain(x);
  });

  it('ne garde nulle part l’ancien nom « Le Brief NFI » (renommé le 19/12/2026)', async () => {
    for (const audience of ['premium', 'free'] as const) {
      expect(enTexte(audience), audience).not.toMatch(/Brief|BRIEF/);
      expect(await rendre(audience), audience).not.toMatch(/Brief|BRIEF/);
    }
  });
});
