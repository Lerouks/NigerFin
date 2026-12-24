import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Phrases } from '@/components/nfi-plus/elements';
import { OUVRE } from '@/components/nfi-plus/offre';
import { TEXTES } from '@/lib/emails/textes';
import { texteJustifie } from '@/components/TexteJustifie';
import { SectionArticlesFiltered } from '@/components/SectionArticlesFiltered';
import { TextesPage } from '@/components/page/TextesPage';
import { PUBLIC_NFI } from '@/components/page/public-nfi';
import { ContactSeoBlock } from '@/app/contact/ContactSeoBlock';
import ContactPage from '@/app/contact/page';
import { ToastProvider } from '@/components/Toast';
import { AboutSeoBlock } from '@/app/about/AboutSeoBlock';
import { EnterpriseContent } from '@/app/entreprises/[slug]/EnterpriseContent';
import { PHRASE_NEWSLETTER } from '@/lib/newsletter/phrases';
import type { Article } from '@/types';

/** Le texte lu : balises retirées, insécables ramenées à des espaces. */
function texte(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, '’')
    .replace(/&amp;/g, '&')
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/\u2011/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/ ([.,])/g, '$1')
    .trim();
}

describe('les courriels deviennent des liens mailto:', () => {
  it('dans la FAQ des pages NFI+', () => {
    const html = renderToStaticMarkup(<Phrases texte="Écrivez-nous à contact@nfireport.com : vous êtes remboursé par Mobile Money sous 7 jours." />);
    expect(html).toContain('<a href="mailto:contact@nfireport.com" class="whitespace-nowrap underline underline-offset-4">contact@nfireport.com</a>');
    expect(texte(html)).toBe('Écrivez-nous à contact@nfireport.com : vous êtes remboursé par Mobile Money sous 7 jours.');
  });

  it('un texte sans courriel reste rendu à l’identique', () => {
    expect(renderToStaticMarkup(<Phrases texte="La suite de cet article est réservée aux membres NFI+." />)).not.toContain('<a ');
  });

  it('sur la page Publicité, sans date « Dernière mise à jour »', () => {
    const html = renderToStaticMarkup(
      <TextesPage
        centre
        sections={[
          {
            heading: 'Contact commercial',
            text: 'Pour un partenariat ou une publicité, écrivez à contact@nfireport.com ou appelez le +227 91 70 71 94.',
            updated_at: '2026-12-02T10:00:00Z',
          } as { heading: string; text: string },
        ]}
      />,
    );
    expect(html).toContain('href="mailto:contact@nfireport.com"');
    expect(html).toContain('href="tel:+22791707194"');
    expect(html).not.toContain('Dernière mise à jour');
    expect(html).not.toContain('2026');
  });
});

describe('pages légales : les identifiants gardent leurs vrais traits d’union', () => {
  it('une référence ne se coupe pas et se copie telle qu’elle s’écrit', () => {
    const html = renderToStaticMarkup(<>{texteJustifie('Comme le prévoit la loi n° 2017-28 relative aux données.')}</>);
    expect(html).toContain('n°\u00a0<span class="whitespace-nowrap">2017-28</span>');
    expect(html).not.toContain('\u2011');
  });

  it('un mot composé sans chiffre garde ses coupures', () => {
    expect(renderToStaticMarkup(<>{texteJustifie('C’est-à-dire le site.')}</>)).toBe('C’est-à-dire le site.');
  });
});

describe('la liste d’une rubrique : la première image se charge en priorité', () => {
  const article = (id: string): Article => ({
    _id: id,
    slug: { current: id },
    title: `Article ${id}`,
    excerpt: 'Un chapô.',
    category: 'economie',
    sections: ['economie'],
    author: { name: 'NFI Report', avatar: null },
    publishedAt: '2026-04-01T10:00:00Z',
    mainImage: null,
    body: [],
    isPremium: false,
    readTime: 3,
    tags: [],
  });
  const images = (html: string) => html.match(/<img[^>]*>/g) ?? [];
  const liste = (ids: string[], premiereImagePrioritaire?: boolean) =>
    renderToStaticMarkup(
      <SectionArticlesFiltered
        articles={ids.map(article)}
        total={ids.length}
        sectionLabel="Économie"
        sectionPath="/economie"
        premiereImagePrioritaire={premiereImagePrioritaire}
      />,
    );

  // « priority » : l'image n'est plus différée (ni loading="lazy"), et Next.js la précharge.
  it('la première carte seulement', () => {
    const imgs = images(liste(['a', 'b', 'c']));
    expect(imgs).toHaveLength(3);
    expect(imgs[0]).not.toContain('loading="lazy"');
    for (const img of imgs.slice(1)) expect(img).toContain('loading="lazy"');
  });

  it('une page qui pose la liste plus bas peut s’en passer', () => {
    const imgs = images(liste(['a', 'b'], false));
    for (const img of imgs) expect(img).toContain('loading="lazy"');
  });

  it('la fiche d’une entreprise charge sa photo sans attendre le défilement', () => {
    const html = renderToStaticMarkup(
      <EnterpriseContent
        fiche={{
          nom: 'Exemple',
          nomComplet: null,
          ligne: null,
          logo: null,
          ville: 'Niamey',
          annee: 2010,
          secteur: 'Banque',
          site: null,
          presentation: 'Une banque de Niamey.',
          points: [],
          photo: { src: '/photos/entreprises/exemple.jpg', largeur: 1600, hauteur: 1067, legende: 'Le siège' },
        }}
        autres={[]}
        articles={[]}
      />,
    );
    const photo = images(html).find((i) => i.includes('alt="Le siège"')) ?? '';
    expect(photo).toContain('loading="eager"');
  });
});

describe('textes de la société', () => {
  it('Contact : la confidentialité ne promet que ce que dit la politique, le courriel est cliquable', () => {
    const html = renderToStaticMarkup(<ContactSeoBlock />);
    const lu = texte(html);
    expect(lu).toContain('Votre nom, votre adresse e-mail et votre message servent seulement à vous répondre.');
    expect(html).toContain('href="mailto:contact@nfireport.com"');
    expect(html).toContain('href="/confidentialite"');
    expect(lu).not.toMatch(/12 mois|téléphone\)|reste confidentielle|opportunité|en UEMOA|Partenariats stratégiques|n’hésitez/);
    expect(lu).toContain('dans l’UEMOA');
  });

  it('À propos : aucun fait sans source, les cours ne sont plus dits gratuits', () => {
    const lu = texte(renderToStaticMarkup(<AboutSeoBlock />));
    expect(lu).not.toMatch(/moins couverts|demande explose|audience est large|cours gratuits/);
    expect(lu).toContain('Pour qui écrivons-nous ?');
    expect(lu).toContain('réservées aux membres NFI+');
    expect(lu).toContain('indices économiques');
  });

  it('Contact : aucune promesse de délai ni d’écoute, aucun horaire écrit dans le code', () => {
    const lu = texte(renderToStaticMarkup(<ToastProvider><ContactPage /></ToastProvider>));
    expect(lu).toContain('Une question, une suggestion ou une proposition de partenariat : écrivez-nous.');
    expect(lu).not.toMatch(/rapidement|à votre écoute|opportunité|Heures d’ouverture|Lundi|Samedi|Dimanche/);
    // Une seule forme : « Adresse e-mail », et une option sans barre oblique.
    expect(lu).toContain('Adresse e-mail');
    expect(lu).not.toMatch(/\bEmail\b/);
    expect(lu).toContain('Partenariat ou publicité');
    expect(lu).not.toContain('Partenariat / Publicité');
  });
});

describe('l’offre NFI+ : plus de « limite de lecture » à lever', () => {
  it('les articles réservés se lisent en entier', () => {
    const articles = OUVRE.find((o) => o.titre === 'Les articles réservés');
    expect(articles?.texte).toBe('Nos analyses de l’économie du Niger, en entier.');
    for (const o of OUVRE) expect(o.texte).not.toMatch(/limite/);
  });
});

describe('le mail de paiement dit l’offre comme la page NFI+', () => {
  // Relecture finale du 24/12/2026 : le mail disait « La newsletter en entier »
  // quand la page NFI+ dit « Le Relevé NFI en entier ».
  const egal = (t: string) => t.replace(/[\u00a0\u202f]/g, ' ');
  it('mêmes titres et mêmes phrases que OUVRE (offre.ts)', () => {
    const t = TEXTES.payment_confirmation;
    const mail = ([
      [t.articlesTitre, t.articles],
      [t.newsletterTitre, t.newsletter],
      [t.simulateursTitre, t.simulateurs],
      [t.coursTitre, t.cours],
    ] as [string, string][]).map(([titre, texte]) => [egal(titre), egal(texte)]);
    expect(mail).toEqual(OUVRE.map((o) => [egal(o.titre), egal(o.texte)]));
  });
  it('les autres mails nomment le Relevé NFI, jamais « la newsletter en entier »', () => {
    const tout = JSON.stringify(TEXTES);
    expect(egal(tout)).not.toMatch(/newsletter en entier/i);
    expect(egal(TEXTES.welcome_signup.premium)).toContain('le Relevé NFI en entier');
  });
});

describe('le public de NFI, lu dans la promesse de nos profils', () => {
  it('est le fragment de la phrase de la newsletter, sans recopie', () => {
    expect(PUBLIC_NFI).toBe('pour les jeunes qui veulent savoir, agir et investir');
    expect(PHRASE_NEWSLETTER).toContain(PUBLIC_NFI);
  });
});
