import { describe, expect, it } from 'vitest';
import { IMAGE_DE_PARTAGE, NOM_DU_SITE, SITE_URL } from '@/lib/config';
import {
  DESCRIPTION_MAX,
  TITRE_MAX,
  descriptionSeo,
  metadonneesDePage,
  ogDeBase,
  texteMeta,
  titreOnglet,
} from '@/lib/metadonnees';
import { descriptionDeFiche, titreDeFiche } from '@/lib/fiche-entreprise-meta';
import { coursJsonLd } from '@/lib/apprendre/cours-json-ld';
import type { LeconResume } from '@/lib/apprendre/donnees';
import { DUREES, PHRASE_DES_PRIX, prixFr } from '@/components/nfi-plus/offre';
import { nomDAuteur } from '@/lib/articles';
import robots from '@/app/robots';

/**
 * Les métadonnées des pages, lot du 23/12/2026 (constats L2, L12, L14, L17,
 * L18, L20, L22, L25, T13, T15, X23, X24, X25) : la typographie du site dans
 * l'onglet et les aperçus, des descriptions en phrases entières, la marque
 * seulement quand elle tient, un Open Graph complet, des fiches entreprises
 * titrées « Nom : secteur », un JSON-LD de cours conforme à schema.org et un
 * robots.txt qui laisse lire les noindex.
 */

describe('texteMeta : la typographie du site dans l’onglet et les aperçus', () => {
  it('apostrophe courbe, insécables de ponctuation, trait d’union ordinaire', () => {
    expect(texteMeta("Conditions générales d'utilisation")).toBe('Conditions générales d’utilisation');
    expect(texteMeta('Niger : chiffres clés')).toBe('Niger\u00a0: chiffres clés');
    expect(texteMeta('Le franc CFA est-il fort ?')).toBe('Le franc CFA est-il fort\u202f?');
    expect(texteMeta('  Deux\n  lignes ')).toBe('Deux lignes');
    expect(texteMeta(null)).toBe('');
  });
});

describe('descriptionSeo : des phrases entières, jamais « … »', () => {
  it('garde les phrases qui tiennent, sans couper la suivante', () => {
    const texte =
      'Première phrase assez longue pour remplir la place disponible dans un résultat de recherche. Deuxième phrase qui ne tient plus dans la limite et doit donc partir entière.';
    const d = descriptionSeo(texte);
    expect(d).toBe('Première phrase assez longue pour remplir la place disponible dans un résultat de recherche.');
    expect(d.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(d).not.toContain('…');
  });

  it('une première phrase trop longue reste entière plutôt qu’abandonnée', () => {
    const une = `Une seule phrase ${'très '.repeat(40)}longue.`;
    expect(descriptionSeo(une)).toBe(une);
  });

  it('un texte court passe tel quel, à la typographie du site', () => {
    expect(descriptionSeo("L'économie du Niger.")).toBe('L’économie du Niger.');
  });
});

describe('titreOnglet : la marque seulement si elle tient, jamais un titre coupé', () => {
  it('ajoute « | NFI REPORT » quand l’ensemble tient en 60 signes', () => {
    expect(titreOnglet('Page introuvable')).toEqual({ absolute: `Page introuvable | ${NOM_DU_SITE}` });
    expect(`Page introuvable | ${NOM_DU_SITE}`.length).toBeLessThanOrEqual(TITRE_MAX);
  });

  it('un titre d’article long reste entier, sans « … » ni marque', () => {
    const { absolute } = titreOnglet('Banques nigériennes sous pression : qui survivra à la crise de liquidité ?');
    expect(absolute).toBe('Banques nigériennes sous pression\u00a0: qui survivra à la crise de liquidité\u202f?');
    expect(absolute).not.toContain('…');
  });

  it('Bourse, Simulateurs et NFI+ restent sans la marque, comme décidé', () => {
    for (const titre of [
      'Bourse : la BRVM, le franc CFA et les marchés du monde',
      'Simulateurs : salaire, emprunt, épargne et budget au Niger',
      'NFI+ : articles, newsletter, simulateurs et leçons',
    ]) {
      expect(titreOnglet(titre).absolute).not.toContain(NOM_DU_SITE);
    }
  });

  it('jamais deux fois la marque', () => {
    expect(titreOnglet(`${NOM_DU_SITE} : actualités`).absolute).toBe(`${NOM_DU_SITE}\u00a0: actualités`);
  });
});

describe('Open Graph complet sur chaque page', () => {
  it('ogDeBase : type, nom du site, langue, adresse, et l’image du site sauf exception', () => {
    expect(ogDeBase('/economie')).toEqual({
      type: 'website',
      siteName: NOM_DU_SITE,
      locale: 'fr_FR',
      url: '/economie',
      images: [IMAGE_DE_PARTAGE],
    });
    // Une page qui dessine sa propre image (opengraph-image.tsx) n'en déclare aucune.
    expect(ogDeBase('/niger', false)).not.toHaveProperty('images');
  });

  it('metadonneesDePage : titre de partage sans la marque, canonique et og:url identiques', () => {
    const m = metadonneesDePage({
      titre: "Conditions générales d'utilisation",
      description: "Les règles d'utilisation du site.",
      chemin: '/cgu',
    });
    expect(m.title).toEqual({ absolute: `Conditions générales d’utilisation | ${NOM_DU_SITE}` });
    expect(m.description).toBe('Les règles d’utilisation du site.');
    expect(m.alternates).toEqual({ canonical: '/cgu' });
    expect(m.openGraph).toMatchObject({
      url: '/cgu',
      siteName: NOM_DU_SITE,
      locale: 'fr_FR',
      title: 'Conditions générales d’utilisation',
      description: 'Les règles d’utilisation du site.',
    });
  });
});

describe('fiches entreprises : « Nom : secteur », le nom jamais répété', () => {
  it('deux-points à la française, secteur en minuscule, sigle gardé', () => {
    expect(titreDeFiche('BAGRI', 'Banque & Finance')).toBe('BAGRI\u00a0: banque et finance');
    expect(titreDeFiche('SOMAÏR', 'Mines & Ressources')).toBe('SOMAÏR\u00a0: mines et ressources');
    expect(titreDeFiche('ENTREPRISE', 'BTP')).toBe('ENTREPRISE\u00a0: BTP');
    expect(titreDeFiche('NIGELEC', null)).toBe('NIGELEC');
  });

  it('Niger Telecoms : un nom complet qui contient déjà le nom ne passe pas devant', () => {
    const d = descriptionDeFiche({
      name: 'Niger Telecoms',
      full_name: 'Niger Telecoms (ex-SONITEL)',
      description: "Niger Telecoms est l'opérateur historique du pays.",
    });
    expect(d).toBe('Niger Telecoms est l’opérateur historique du pays.');
  });

  it('un nom complet nouveau passe devant quand l’ensemble tient', () => {
    const d = descriptionDeFiche({ name: 'SONIBANK', full_name: 'Société Nigérienne de Banque', description: 'Une banque commerciale.' });
    expect(d).toBe('Société Nigérienne de Banque (SONIBANK). Une banque commerciale.');
  });

  it('une présentation longue garde des phrases entières, sans « … »', () => {
    const d = descriptionDeFiche({
      name: 'BAGRI',
      full_name: 'Banque Agricole du Niger',
      description: `${'Une phrase qui parle de la banque agricole. '.repeat(6)}Fin.`,
    });
    expect(d.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(d).toMatch(/agricole\.$/);
    expect(d).not.toContain('…');
  });
});

describe('JSON-LD d’un cours : schema.org Course', () => {
  const lecon = (titre: string, minutes: number, premium: boolean): LeconResume => ({
    id: titre,
    slug: titre,
    titre,
    numero: 1,
    premium,
    minutes,
    publieeLe: '2026-12-01T08:00:00Z',
    nouvelle: false,
    href: '/apprendre/economie-monnaie',
    chapeau: '',
    parties: [],
  });

  it('les leçons en syllabusSections, une instance en ligne, une offre, plus de numberOfLessons', () => {
    const ld = coursJsonLd({
      titre: "L'économie et la monnaie",
      description: "Ce cours explique l'essentiel.",
      href: '/apprendre/economie-monnaie',
      minutes: 12,
      lecons: [lecon('La monnaie', 5, false), lecon("L'inflation", 7, true)],
    });
    expect(ld).not.toHaveProperty('numberOfLessons');
    expect(ld.name).toBe('L’économie et la monnaie');
    expect(ld.description).toBe('Ce cours explique l’essentiel.');
    expect(ld.url).toBe(`${SITE_URL}/apprendre/economie-monnaie`);
    expect(ld.provider.name).toBe(NOM_DU_SITE);
    expect(ld.syllabusSections).toEqual([
      { '@type': 'Syllabus', name: 'La monnaie', timeRequired: 'PT5M' },
      { '@type': 'Syllabus', name: 'L’inflation', timeRequired: 'PT7M' },
    ]);
    expect(ld.hasCourseInstance).toEqual({ '@type': 'CourseInstance', courseMode: 'Online', courseWorkload: 'PT12M' });
    expect(ld.offers.category).toBe('Partially Free');
  });

  it('un cours sans leçon réservée est « Free »', () => {
    const ld = coursJsonLd({ titre: 'Les bases', description: '', href: '/apprendre/bases-finance', minutes: 5, lecons: [lecon('Le budget', 5, false)] });
    expect(ld.offers.category).toBe('Free');
    expect(ld.description).toBeUndefined();
  });
});

describe('Tarifs : des prix lus dans l’offre, une description sous 160 signes', () => {
  it('chaque durée et son prix, jamais recopiés à la main', () => {
    for (const d of DUREES) expect(PHRASE_DES_PRIX).toContain(prixFr(d.prix));
    expect(PHRASE_DES_PRIX).toContain('pour un mois');
    expect(PHRASE_DES_PRIX).toContain('pour 3\u00a0mois');
    expect(PHRASE_DES_PRIX).toContain('pour un an.');
    expect(`${PHRASE_DES_PRIX} Vous payez une seule fois : rien n’est prélevé ensuite.`.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
  });
});

describe('Signature de la rédaction', () => {
  it('« NFI Report » ou rien deviennent la marque en capitales ; un vrai nom reste', () => {
    expect(nomDAuteur('NFI Report')).toBe(NOM_DU_SITE);
    expect(nomDAuteur('nfi report')).toBe(NOM_DU_SITE);
    expect(nomDAuteur('')).toBe(NOM_DU_SITE);
    expect(nomDAuteur(null)).toBe(NOM_DU_SITE);
    expect(nomDAuteur('La rédaction')).toBe('La rédaction');
  });
});

describe('robots.txt', () => {
  it('ne bloque plus les pages noindex, pour que Google lise leur noindex', () => {
    const { rules } = robots();
    const regle = Array.isArray(rules) ? rules[0] : rules;
    expect(regle?.disallow).toEqual(['/admin', '/api', '/auth/', '/newsletter/desabonnement']);
  });

  it('plus de ligne Host, le plan du site reste annoncé', () => {
    const regles = robots();
    expect(regles).not.toHaveProperty('host');
    expect(regles.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
  });
});
