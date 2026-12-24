import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

/**
 * Le bloc Simulateurs, le mur NFI+, la page Newsletter, l'aide du mot de
 * passe, « Mon compte » et la politique de confidentialité, rendus avec un
 * lecteur et des données simulés (23/12/2026).
 */

const etat = { isSignedIn: false, userRole: 'user' as string };
const reglages = { marketTickerEnabled: true, prelaunchEnabled: true };
vi.mock('@/lib/auth-context', () => ({ useAuth: () => etat }));
vi.mock('next/navigation', () => ({ usePathname: () => '/simulateurs/salaire', useSearchParams: () => new URLSearchParams() }));
vi.mock('@/lib/site-data', () => ({ getSiteFeatures: async () => reglages }));
vi.mock('@/lib/legal-sections', () => ({ fetchLegalSections: async () => [] }));

import { PracticalTools } from '@/components/PracticalTools';
import { PremiumPaywall } from '@/components/PremiumPaywall';
import { ToastProvider } from '@/components/Toast';
import { MERCI_INSCRIPTION } from '@/components/NewsletterForm';
import { PUBLIC_NFI } from '@/components/page/public-nfi';
import ConfidentialitePage from '@/app/confidentialite/page';
import NewsletterPage from '@/app/newsletter/page';
import NouveauMotDePassePage from '@/app/(auth)/connexion/nouveau-mot-de-passe/page';
import { AIDE_MOT_DE_PASSE } from '@/lib/mot-de-passe';
import { CompteVue, type ActionsCompte, type DonneesCompte } from '@/app/compte/CompteVue';
import { etatAbonnement } from '@/lib/compte';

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

describe('le bloc Simulateurs de l’accueil', () => {
  it('vise le public de la marque, en une phrase complète, sans « professionnels »', () => {
    etat.userRole = 'user';
    const lu = texte(renderToStaticMarkup(<PracticalTools />));
    expect(lu).toContain(
      'Nos simulateurs font en francs CFA les calculs d’argent les plus courants, pour les jeunes qui veulent savoir, agir et investir.',
    );
    expect(lu).not.toMatch(/professionnels|contexte économique africain/);
  });

  it('« Simulateurs gratuits » et « Simulateurs NFI+ », badges sans capitales espacées', () => {
    etat.userRole = 'user';
    const html = renderToStaticMarkup(<PracticalTools />);
    const lu = texte(html);
    expect(lu).toContain('Simulateurs gratuits');
    expect(lu).toContain('Simulateurs NFI+');
    expect(lu).not.toMatch(/Plan gratuit|Plan NFI\+|GRATUIT|DÉBLOQUÉ/);
    expect(html).not.toContain('uppercase');
    expect(html).not.toContain('tracking-[0.15em]');
    // Les noms du menu, les mêmes partout (23/12/2026).
    expect(lu).toContain('Emprunt');
    expect(lu).toContain('Intérêts simples');
    expect(lu).not.toMatch(/Simulateur d’emprunt|Intérêt simple\b|Simulateur de salaire/);
  });

  it('pour un membre : « Vos simulateurs NFI+ » et « Débloqué »', () => {
    etat.userRole = 'premium';
    const lu = texte(renderToStaticMarkup(<PracticalTools />));
    expect(lu).toContain('Vos simulateurs NFI+');
    expect(lu).toContain('Débloqué');
  });

  it('ne redemande plus au serveur une liste déjà écrite dans la page', () => {
    const source = readFileSync(join(process.cwd(), 'src/components/PracticalTools.tsx'), 'utf8');
    expect(source).not.toMatch(/fetch\(/);
    expect(source).not.toMatch(/useEffect|useState/);
  });
});

describe('le mur NFI+ : son image se charge en priorité quand il ouvre la page', () => {
  const imageDuMur = (html: string) => html.match(/<img[^>]*article-nfi-plus[^>]*>/)?.[0] ?? '';

  it('pour un simulateur, en haut de la page', () => {
    const img = imageDuMur(renderToStaticMarkup(<PremiumPaywall contenu="simulateur" fond="gris" />));
    expect(img).not.toBe('');
    expect(img).not.toContain('loading="lazy"');
  });

  it('sous un article, plus bas : elle attend', () => {
    expect(imageDuMur(renderToStaticMarkup(<PremiumPaywall />))).toContain('loading="lazy"');
  });
});

describe('politique de confidentialité : le crédit de la photo de la page d’attente', () => {
  it('figure pendant le pré-lancement, quand la page d’attente est l’accueil', async () => {
    reglages.prelaunchEnabled = true;
    const html = renderToStaticMarkup(await ConfidentialitePage());
    expect(texte(html)).toContain('Crédit photo');
    expect(html).toContain('creativecommons.org/licenses/by-sa/4.0');
  });

  it('disparaît à l’ouverture : « en page d’accueil » deviendrait faux', async () => {
    reglages.prelaunchEnabled = false;
    const html = renderToStaticMarkup(await ConfidentialitePage());
    expect(texte(html)).not.toContain('Crédit photo');
    expect(texte(html)).not.toContain('en page d’accueil');
    expect(texte(html)).toContain('Politique de confidentialité');
  });
});

describe('la page Newsletter', () => {
  const html = renderToStaticMarkup(
    <ToastProvider>
      <NewsletterPage />
    </ToastProvider>,
  );
  const lu = texte(html);

  it('garde « gratuite » et dit que les membres NFI+ la reçoivent en entier', () => {
    expect(lu).toContain('Elle est gratuite, et vous pouvez vous désinscrire à tout moment.');
    expect(lu).toContain('Les membres NFI+ la reçoivent en entier.');
  });

  it('nomme Le Relevé NFI, d’un seul tenant', () => {
    expect(lu).toContain('Le Relevé NFI, la newsletter de NFI REPORT, rassemble l’essentiel');
    expect(html).toContain('Le\u00a0Relevé\u00a0NFI');
  });

  it('vise le public de la promesse de nos profils, plus « tous ceux qui veulent suivre l’économie »', () => {
    expect(lu).toContain(`Elle est faite ${PUBLIC_NFI} : étudiants, entrepreneurs, membres de la diaspora.`);
    expect(lu).not.toContain('À tous ceux qui veulent suivre');
  });

  it('dit une seule fois que c’est gratuit, sans redire le Niger sous « Le Niger en premier »', () => {
    expect(lu).not.toContain('Gratuit. Désinscription à tout moment.');
    expect(lu).not.toContain('le Niger d’abord');
  });

  it('au centre, chaque phrase d’un point part d’une nouvelle ligne', () => {
    const point = html.slice(html.indexOf('gratuite,'));
    expect(point.slice(0, point.indexOf('</p>'))).toMatch(/<\/span><span class="phrase block">Les[ \u00a0]membres/);
  });

  it('le message qui confirme l’inscription nomme Le Relevé NFI', () => {
    expect(MERCI_INSCRIPTION).toBe('Merci, vous êtes inscrit au\u00a0Relevé\u00a0NFI.');
  });
});

describe('l’aide du nouveau mot de passe ne promet plus « rien d’autre »', () => {
  it('dit la règle sans exiger de majuscule ni de chiffre, en deux groupes soudés', () => {
    expect(AIDE_MOT_DE_PASSE.replace(/\u00a0/g, ' ')).toBe('8 caractères au moins, sans majuscule ni chiffre obligatoire.');
    // Une seule coupure possible, après la virgule : jamais « obligatoire. » seul en bas.
    expect(AIDE_MOT_DE_PASSE.split(' ')).toEqual(['8\u00a0caractères\u00a0au\u00a0moins,', 'sans\u00a0majuscule\u00a0ni\u00a0chiffre\u00a0obligatoire.']);
  });

  it('s’affiche sous le champ de la page du lien « mot de passe oublié »', () => {
    const lu = texte(renderToStaticMarkup(<NouveauMotDePassePage />));
    expect(lu).toContain('8 caractères au moins, sans majuscule ni chiffre obligatoire.');
    expect(lu).not.toContain('rien d’autre');
  });
});

describe('« Mon compte » : la date de création, sans « membre »', () => {
  const reponse = async () => ({ ok: true, message: '' });
  const actions: ActionsCompte = {
    enregistrerProfil: reponse,
    changerMotDePasse: reponse,
    changerNewsletter: reponse,
    changerEmail: reponse,
    deconnexion: async () => undefined,
    deconnexionPartout: reponse,
    supprimerCompte: reponse,
  };
  const donnees: DonneesCompte = {
    salutation: 'Bonjour,',
    email: 'lecteur@exemple.com',
    compteCreeLe: '2 décembre 2026',
    role: 'reader',
    abonnement: etatAbonnement({ role: 'reader', abonnement: null, profil: null, maintenant: Date.parse('2026-12-23T12:00:00Z') }),
    factures: [],
    profil: { civilite: '', prenom: '', nom: '', profession: '', trancheAge: '', telephone: '', adresse: '', ville: '', pays: '' },
    connexion: { motDePasse: true, google: false },
    newsletter: { recoit: false, bloquee: false },
    erreurChargement: false,
    avis: null,
    prixMensuel: 5000,
  };

  it('un compte gratuit lit « Compte créé le », jamais « Membre depuis »', () => {
    const lu = texte(renderToStaticMarkup(<CompteVue donnees={donnees} actions={actions} />));
    expect(lu).toContain('Compte créé le 2 décembre 2026');
    expect(lu).not.toContain('Membre depuis');
  });

  it('l’aide du nouveau mot de passe est la même que sur la page du lien', () => {
    // Le formulaire ne s'ouvre qu'au clic sur « Modifier » : on lit la source.
    const source = readFileSync(join(process.cwd(), 'src/app/compte/CompteVue.tsx'), 'utf8');
    expect(source).toContain('{AIDE_MOT_DE_PASSE}');
    expect(source).not.toContain('rien d’autre');
  });

  it('un avis s’écrit à la française : insécable avant le deux-points', () => {
    const html = renderToStaticMarkup(
      <CompteVue donnees={{ ...donnees, avis: { ok: true, message: 'Paiement reçu : votre accès NFI+ est ouvert.' } }} actions={actions} />,
    );
    expect(html).toContain('Paiement reçu\u00a0: votre');
  });
});
