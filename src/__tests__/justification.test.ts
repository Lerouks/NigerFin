import { describe, expect, it } from 'vitest';
import { choisirCoupures, type Morceau, type Reglages } from '@/lib/justifie/justification';
import { pointFrancais } from '@/lib/justifie/cesure';
import { espacesFixes, fineMilliers } from '@/lib/justifie/paragraphes';
import { estUnMot, FIN_INTERDITE, finitUnePhrase, ouvreUnePhrase } from '@/lib/justifie/regles';

/** Dix pixels par lettre, cinq par espace : des largeurs simples à suivre. */
const LETTRE = 10;
const REGLAGES: Reglages = { colonne: 300, espace: 5, tiret: 5, corps: 16, outilPermis: true };

type MorceauLu = Morceau & { texte: string };

function paragraphe(texte: string, points: Record<string, number[]> = {}) {
  const mots = texte.split(' ');
  const morceaux: MorceauLu[] = [];
  mots.forEach((m, k) => {
    const bornes = [0, ...(points[m] ?? []), m.length];
    for (let x = 0; x < bornes.length - 1; x += 1) {
      const bout = m.slice(bornes[x], bornes[x + 1]);
      morceaux.push({ texte: bout, largeur: bout.length * LETTRE, mot: k, finMot: x === bornes.length - 2 });
    }
  });
  return { morceaux, mots, secable: mots.slice(1).map(() => true) };
}

/** Largeur d'une ligne lue : dix pixels par lettre (le trait d'union compris), cinq par espace. */
const largeur = (l: string) => l.replace(/ /g, '').length * LETTRE + (l.split(' ').length - 1) * 5;

/** Les lignes du choix, telles qu'on les lirait : mots séparés d'une espace, « - » en fin de ligne coupée. */
function lignes(p: ReturnType<typeof paragraphe>, fins: number[]): string[] {
  const sortie: string[] = [];
  let courante = '';
  p.morceaux.forEach((m, f) => {
    courante += m.texte;
    const fin = fins.includes(f);
    if (fin) {
      sortie.push(m.finMot ? courante : `${courante}-`);
      courante = '';
    } else if (m.finMot && f < p.morceaux.length - 1) courante += ' ';
  });
  sortie.push(courante);
  return sortie;
}

describe('justification d’un paragraphe, coupé d’un coup', () => {
  it('ne dépasse jamais la colonne et garde au moins quatre mots sur la dernière ligne', () => {
    const p = paragraphe('Le site publie chaque semaine des analyses économiques sur le Niger et sur toute la région ouest africaine');
    const choix = choisirCoupures(p, REGLAGES);
    const texte = lignes(p, choix.fins);
    for (const l of texte) expect(largeur(l)).toBeLessThanOrEqual(REGLAGES.colonne + 5);
    expect(texte[texte.length - 1]!.split(' ').filter(estUnMot).length).toBeGreaterThanOrEqual(4);
    expect(choix.fautes).toBe(0);
  });

  it('répond toujours, même quand des espaces insécables soudent plus de mots que la colonne n’en tient', () => {
    const p = paragraphe('Un texte copié depuis un document dont toutes les espaces sont insécables');
    const colle = { ...p, secable: p.secable.map(() => false) };
    expect(choisirCoupures(colle, REGLAGES).fins).toEqual([]);
    // Une seule espace ordinaire au milieu : la seule coupure possible est prise.
    const milieu = 6;
    const choix = choisirCoupures({ ...p, secable: p.secable.map((_, k) => k === milieu) }, REGLAGES);
    expect(choix.fins).toEqual([p.morceaux.findLastIndex((m) => m.mot === milieu)]);
    expect(Number.isFinite(choix.blancMax)).toBe(true);
  });

  it('ne laisse jamais un début de phrase de un à quatre mots en bout de ligne', () => {
    const p = paragraphe('Une phrase assez courte pour finir tôt. Les contenus publiés sur le site sont fournis à titre purement informatif et général');
    const choix = choisirCoupures(p, { ...REGLAGES, colonne: 420 });
    const texte = lignes(p, choix.fins);
    for (const l of texte.slice(0, -1)) {
      const mots = l.split(' ');
      for (let k = 1; k < mots.length; k += 1) {
        if (finitUnePhrase(mots[k - 1]!) && ouvreUnePhrase(mots[k]!)) expect(mots.length - k).toBeGreaterThan(4);
      }
    }
    expect(choix.fautes).toBe(0);
  });

  it('coupe un mot long quand les blancs y gagnent, jamais deux lignes de suite, ici pas avant la dernière ligne', () => {
    const points = { investissement: [5, 10], économiques: [4, 7], gouvernementales: [5, 10, 13], considérablement: [6, 10, 13] };
    const p = paragraphe(
      'Les flux d’investissement étrangers dans les secteurs économiques et les politiques gouvernementales ont considérablement augmenté depuis dix ans dans toute la région',
      points,
    );
    const choix = choisirCoupures(p, { ...REGLAGES, colonne: 240 });
    const texte = lignes(p, choix.fins);
    const coupees = texte.map((l) => l.endsWith('-'));
    expect(choix.cesures).toBe(coupees.filter(Boolean).length);
    for (let i = 1; i < coupees.length; i += 1) expect(coupees[i] && coupees[i - 1]).toBe(false);
    expect(coupees[coupees.length - 2]).toBe(false);
    expect(choix.fautes).toBe(0);
  });

  it('ne compte jamais la fin d’un mot coupé parmi les quatre mots de la dernière ligne', () => {
    // Une adresse longue en fin de paragraphe : « nées, écrivez à contactnfireportcom. » n'a que trois vrais mots.
    const p = paragraphe('Les membres peuvent poser toute question sur le traitement de vos données, écrivez à contactnfireportcom.', { 'données,': [3], traitement: [5] });
    for (let colonne = 300; colonne <= 420; colonne += 2) {
      const choix = choisirCoupures(p, { ...REGLAGES, colonne });
      const texte = lignes(p, choix.fins);
      const coupee = texte[texte.length - 2]!.endsWith('-');
      const reels = texte[texte.length - 1]!.split(' ').slice(coupee ? 1 : 0).filter(estUnMot).length;
      if (reels < 4) expect(choix.fautes, `colonne ${colonne}`).toBeGreaterThan(0);
    }
  });

  it('quand la faute est inévitable, garde le plus de mots possible sur la dernière ligne', () => {
    // Mots choisis pour leur longueur : « d’industrialisation du continent. » ne tient pas sur 300 px,
    // la dernière ligne a deux mots au mieux. Avant, « continent. » y restait seul.
    const p = paragraphe('un garde la à à tournant un tournant d’industrialisation du continent.');
    const choix = choisirCoupures(p, { ...REGLAGES, colonne: 300 });
    const texte = lignes(p, choix.fins);
    expect(texte[texte.length - 1]).toBe('du continent.');
    expect(choix.fautes).toBe(1);
  });

  it('ne prévoit jamais une ligne que le navigateur remonterait sur la précédente', () => {
    const textes = [
      'Pendant des décennies le modèle dominant a reposé sur l’exportation de matières premières brutes. Aujourd’hui, plusieurs économies africaines cherchent à capter davantage de valeur en développant des capacités industrielles locales.',
      'Une phrase assez courte pour finir tôt. Les contenus publiés sur le site sont fournis à titre purement informatif et général',
      'un garde la à à tournant un tournant d’industrialisation du continent.',
    ];
    for (const t of textes) {
      const p = paragraphe(t);
      for (let colonne = 260; colonne <= 460; colonne += 3) {
        const texte = lignes(p, choisirCoupures(p, { ...REGLAGES, colonne }).fins);
        for (let k = 1; k < texte.length; k += 1) {
          expect(largeur(texte[k - 1]!) + 5 + largeur(texte[k]!), `${colonne} : « ${texte[k - 1]} » puis « ${texte[k]} »`).toBeGreaterThan(colonne);
        }
      }
    }
  });

  it('sans point de césure, ne coupe aucun mot', () => {
    const p = paragraphe('Les flux d’investissement étrangers dans les secteurs économiques ont considérablement augmenté depuis dix ans dans la région');
    const choix = choisirCoupures(p, { ...REGLAGES, colonne: 240 });
    expect(choix.cesures).toBe(0);
    expect(lignes(p, choix.fins).every((l) => !l.endsWith('-'))).toBe(true);
  });

  it('évite le mot-outil en bout de ligne sur ordinateur, le permet sur téléphone', () => {
    const p = paragraphe('Les articles publiés restent consultables par les abonnés tant que leur abonnement reste actif et que le compte existe');
    const outils = (ls: string[]) => ls.slice(0, -1).filter((l) => FIN_INTERDITE.has(l.split(' ').pop()!.toLowerCase())).length;
    const ordinateur = lignes(p, choisirCoupures(p, { ...REGLAGES, colonne: 340, outilPermis: false }).fins);
    const telephone = lignes(p, choisirCoupures(p, { ...REGLAGES, colonne: 340, outilPermis: true }).fins);
    expect(outils(ordinateur)).toBe(0);
    // Sur téléphone, « actif et » l'emporte : ses blancs sont plus réguliers.
    expect(outils(telephone)).toBe(1);
  });

  it('sur téléphone, laisse à ses espaces normales une fin de phrase trop étirée, jamais avec moins de quatre vrais mots (trois au milieu d’une phrase)', () => {
    const texte = 'Tout n’est pas sombre pour eux. Les banques nigériennes gardent une marge réelle face à la crise de liquidité. Leur capital reste solide. Les prochains mois seront décisifs pour le secteur bancaire de toute la région.';
    const p = paragraphe(texte);
    let vues = 0;
    for (let colonne = 330; colonne <= 420; colonne += 5) {
      const etiree = choisirCoupures(p, { ...REGLAGES, colonne });
      const choix = choisirCoupures(p, { ...REGLAGES, colonne, laisser: true });
      expect(etiree.laissees).toEqual([]);
      expect(choix.fautes).toBeLessThanOrEqual(etiree.fautes);
      expect(choix.blancMax).toBeLessThanOrEqual(etiree.blancMax);
      for (const f of choix.laissees) {
        vues += 1;
        expect(choix.fins).toContain(f);
        const rang = choix.fins.indexOf(f);
        const ligne = lignes(p, choix.fins)[rang]!;
        expect(ligne.split(' ').filter(estUnMot).length, `${colonne} : ${ligne}`).toBeGreaterThanOrEqual(/[.!?]$/.test(ligne) ? 4 : 3);
      }
    }
    expect(vues).toBeGreaterThan(0);
  });

  it('sur téléphone, coupe une ligne laissée courte sur le sens, pas après un mot-outil', () => {
    // Sans sa pénalité, la même ligne finissait par « de » : « mouvement plus large de / transformation ».
    const p = paragraphe('Cette potentielle cotation s’inscrit dans un mouvement plus large de transformation économique en Afrique.');
    let vues = 0;
    for (let colonne = 330; colonne <= 420; colonne += 5) {
      const choix = choisirCoupures(p, { ...REGLAGES, colonne, laisser: true });
      const texte = lignes(p, choix.fins);
      for (const f of choix.laissees) {
        vues += 1;
        const ligne = texte[choix.fins.indexOf(f)]!;
        expect(FIN_INTERDITE.has(ligne.split(' ').pop()!.toLowerCase()), `${colonne} : ${ligne}`).toBe(false);
      }
    }
    expect(vues).toBeGreaterThan(0);
  });

  it('ne laisse jamais la fin d’un mot coupé seule sur sa ligne', () => {
    // « Elle concerne le contrôle des infras- / tructures / orbitales » sur Android 360, le 29/12/2026.
    const p = paragraphe('Elle concerne le contrôle des infrastructures orbitales, des communications, et à terme, des ressources.', { infrastructures: [6] });
    for (let colonne = 230; colonne <= 420; colonne += 5) {
      for (const laisser of [true, false]) {
        const choix = choisirCoupures(p, { ...REGLAGES, colonne, laisser });
        expect(lignes(p, choix.fins), `${colonne}`).not.toContain('tructures');
      }
    }
  });

  it('raccourcit les premières lignes à côté d’une lettrine', () => {
    const p = paragraphe('La banque centrale garde son taux directeur à son niveau actuel pour le troisième trimestre de suite et surveille de près les prix');
    const choix = choisirCoupures(p, { ...REGLAGES, colonne: 300, premieres: [240, 240] });
    const texte = lignes(p, choix.fins);
    expect(largeur(texte[0]!)).toBeLessThanOrEqual(240);
    expect(largeur(texte[1]!)).toBeLessThanOrEqual(240);
    expect(largeur(texte[2]!)).toBeGreaterThan(240);
    expect(choix.fautes).toBe(0);
  });

  it('rend une ligne à un mot trop long pour la colonne au lieu d’échouer', () => {
    const p = paragraphe('anticonstitutionnellement court');
    const choix = choisirCoupures(p, { ...REGLAGES, colonne: 120 });
    expect(lignes(p, choix.fins)).toEqual(['anticonstitutionnellement', 'court']);
  });
});

describe('signes dans un texte justifié', () => {
  it('garde le signe à côté de son mot par une espace fine, qui ne s’étire pas', () => {
    expect(espacesFixes('le Nasdaq recule de 0,5 %, un record\u00a0?')).toBe('le Nasdaq recule de 0,5\u202f%, un record\u202f?');
    expect(espacesFixes('Le Niger\u00a0: les «\u00a0cookies\u00a0» et 5 000 FCFA')).toBe(
      'Le Niger\u202f: les «\u202fcookies\u202f» et 5\u202f000 FCFA',
    );
    expect(espacesFixes('nfireport.com/a?b=1 et 12:30')).toBe('nfireport.com/a?b=1 et 12:30');
  });

  it('reconnaît encore une fin et un début de phrase', () => {
    expect(finitUnePhrase('réel\u202f?')).toBe(true);
    expect(finitUnePhrase('compte.\u202f»')).toBe(true);
    expect(ouvreUnePhrase('«\u202fLe')).toBe(true);
  });
});

describe('séparateur des milliers dans un texte justifié', () => {
  it('pose une espace fine insécable entre les groupes de trois chiffres, jamais après une année', () => {
    expect(fineMilliers('à 650 000 barils par jour')).toBe('à 650\u202f000 barils par jour');
    expect(fineMilliers('un capital de 1 000 000 FCFA')).toBe('un capital de 1\u202f000\u202f000 FCFA');
    expect(fineMilliers('(3\u00a0500 lecteurs)')).toBe('(3\u202f500 lecteurs)');
    expect(fineMilliers('en 2025 300 entreprises')).toBe('en 2025 300 entreprises');
    expect(fineMilliers('le 3 mai 2017 à 12 h 30')).toBe('le 3 mai 2017 à 12 h 30');
    expect(fineMilliers('1 2345 et 4\u202f500')).toBe('1 2345 et 4\u202f500');
  });
});

describe('points de césure conformes à la règle française', () => {
  // Points relevés le 27/12/2026 : Safari (français) et un Chromium sans dictionnaire français (à l'anglaise).
  const points = (coupe: string) => {
    const sortie: number[] = [];
    let rang = 0;
    for (const c of coupe) {
      if (c === '-') sortie.push(rang);
      else rang += 1;
    }
    return { mot: coupe.replace(/-/g, ''), points: sortie };
  };
  const francais = ['afri-cains', 'in-ter-na-tio-naux', 'in-ves-tis-seurs', 'stra-té-giques', 'prin-ci-pa-le-ment', 'trans-for-ma-tion', 'res-pon-sa-bi-lité', 'news-let-ter', 'in-for-ma-tions', 'dé-pen-dants'];
  const anglais = ['afric-ains', 'int-ern-at-ion-aux', 'inv-est-iss-eurs', 'strat-ég-iques', 'princ-ip-al-em-ent', 'transf-orm-at-ion', 'resp-ons-ab-il-ité', 'newsl-ett-er', 'inf-orm-at-ions', 'dép-end-ants'];

  it('garde chaque point de Safari', () => {
    for (const c of francais) {
      const { mot, points: ps } = points(c);
      for (const i of ps) expect(pointFrancais(mot, i), `${c} à ${i}`).toBe(true);
    }
  });

  it('écarte les coupures à l’anglaise et les groupes inséparables', () => {
    for (const c of anglais) {
      const { mot, points: ps } = points(c);
      for (const i of ps) expect(pointFrancais(mot, i), `${c} à ${i}`).toBe(false);
    }
    expect(pointFrancais('machine', 3)).toBe(false);
    expect(pointFrancais('montagne', 6)).toBe(false);
    expect(pointFrancais('montagne', 5)).toBe(true);
    expect(pointFrancais('instruction', 4)).toBe(false);
    expect(pointFrancais('instruction', 3)).toBe(true);
  });
});
