import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest } from 'next/server';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('@/lib/admin-auth', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/lib/newsletter/subscribers', () => ({ listSubscribers: vi.fn(async () => ({ total: 3, subscribers: [] })) }));
vi.mock('@/lib/sentry-navigateur', () => ({ signalerErreur: vi.fn() }));

import { admin, baseFactice, rendue } from './admin-contenu-base-factice';
import { PRE_LANCEMENT_PAR_DEFAUT } from '@/lib/pre-lancement';
import {
  ConfirmationOuverture,
  effetDuToucher,
  lireReglages,
  saisieConfirmeOuverture,
} from '@/app/admin/SiteFeaturesManager';
import { bilanSources, checkSources } from '@/app/api/admin/site-health/sources';
import { ongletActif } from '@/app/admin/AdminShell';
import AdminError from '@/app/admin/error';
import ApiStatusPage from '@/app/admin/api-status/page';
import { PORTEE_DES_NOTIFICATIONS } from '@/app/admin/NotificationsManager';

const routeReglages = () => import('@/app/api/admin/site-features/route');

/** Le texte lu, balises retirées, insécables ramenées à des espaces. */
function texte(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, '’')
    .replace(/&amp;/g, '&')
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const rien = () => undefined;

beforeEach(() => {
  vi.clearAllMocks();
});

describe('A6 : la lecture des réglages du site', () => {
  it('une lecture en échec répond 503, sans jamais dire que le site est ouvert', async () => {
    const base = baseFactice((d) => (d.table === 'site_features' ? { error: { message: 'délai dépassé' } } : undefined));
    admin(base.client);
    const { GET } = await routeReglages();

    const reponse = await rendue(GET());
    const corps = await reponse.json();

    expect(reponse.status).toBe(503);
    expect(corps).toEqual({ error: 'La lecture des réglages du site a échoué. Réessayez.' });
    expect(corps).not.toHaveProperty('prelaunch_enabled');
  });

  it('sans aucune ligne, l’écran reçoit ce que le site applique : le pré-lancement', async () => {
    const base = baseFactice(() => ({ data: null }));
    admin(base.client);
    const { GET } = await routeReglages();

    const corps = await (await rendue(GET())).json();

    expect(PRE_LANCEMENT_PAR_DEFAUT).toBe(true);
    expect(corps).toMatchObject({ prelaunch_enabled: true, market_ticker_enabled: true, waitlist_count: 3 });
  });

  it('une réponse sans état lisible ne devient jamais « en ligne » à l’écran', () => {
    expect(lireReglages(null)).toBeNull();
    expect(lireReglages({ market_ticker_enabled: true })).toBeNull();
    expect(lireReglages({ market_ticker_enabled: true, prelaunch_enabled: 'non' })).toBeNull();
    expect(lireReglages({ market_ticker_enabled: false, prelaunch_enabled: true, waitlist_count: 4 })).toEqual({
      market_ticker_enabled: false,
      prelaunch_enabled: true,
      waitlist_count: 4,
      updated_at: null,
    });
  });

  function requeteReglage(corps: unknown): NextRequest {
    return new NextRequest(new Request('http://localhost/api/admin/site-features', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corps),
    }));
  }

  it('régler le bandeau des marchés ne touche jamais au pré-lancement', async () => {
    const base = baseFactice((d) => {
      if (d.operation === 'select') return { data: { id: 1 } };
      if (d.operation === 'update') return { data: { id: 1, market_ticker_enabled: false, prelaunch_enabled: true } };
      return undefined;
    });
    admin(base.client);
    const { PUT } = await routeReglages();

    expect((await rendue(PUT(requeteReglage({ market_ticker_enabled: false })))).status).toBe(200);
    const ecritures = base.demandes.filter((d) => d.operation !== 'select');
    expect(ecritures).toHaveLength(1);
    expect(ecritures[0]).toMatchObject({ operation: 'update', valeurs: { market_ticker_enabled: false } });
  });

  it('sans ligne en base, la ligne créée garde le site en pré-lancement', async () => {
    const base = baseFactice((d) => {
      if (d.operation === 'select') return { data: null };
      if (d.operation === 'insert') return { data: { id: 1, ...(d.valeurs as object) } };
      return undefined;
    });
    admin(base.client);
    const { PUT } = await routeReglages();

    expect((await rendue(PUT(requeteReglage({ market_ticker_enabled: false })))).status).toBe(200);
    const insertion = base.demandes.find((d) => d.operation === 'insert');
    expect(insertion?.valeurs).toEqual({ id: 1, prelaunch_enabled: true, market_ticker_enabled: false });
  });

  it('un corps illisible est refusé en 400, sans écriture', async () => {
    const base = baseFactice();
    admin(base.client);
    const { PUT } = await routeReglages();

    const reponse = await rendue(PUT(new NextRequest(new Request('http://localhost/api/admin/site-features', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: '{pas du json',
    }))));

    expect(reponse.status).toBe(400);
    expect(base.from).not.toHaveBeenCalled();
  });
});

describe('A5 : ouvrir le site au public demande une confirmation écrite', () => {
  it('toucher l’interrupteur pendant le pré-lancement ouvre la confirmation ; le refermer reste immédiat', () => {
    expect(effetDuToucher(true)).toBe('confirmer-ouverture');
    expect(effetDuToucher(false)).toBe('fermer');
  });

  it('seul le mot OUVRIR confirme, sans tenir compte des majuscules ni des espaces autour', () => {
    expect(saisieConfirmeOuverture('OUVRIR')).toBe(true);
    expect(saisieConfirmeOuverture('  ouvrir ')).toBe(true);
    expect(saisieConfirmeOuverture('')).toBe(false);
    expect(saisieConfirmeOuverture('OUVRI')).toBe(false);
    expect(saisieConfirmeOuverture('oui')).toBe(false);
  });

  it('la fenêtre pose la question, et « Ouvrir le site » reste inactif tant que le mot manque', () => {
    const vide = renderToStaticMarkup(
      <ConfirmationOuverture saisie="" enCours={false} onSaisie={rien} onConfirmer={rien} onAnnuler={rien} />,
    );
    expect(texte(vide)).toContain('Ouvrir nfireport.com à tout le monde maintenant ?');
    expect(texte(vide)).toContain('Les visiteurs ne verront plus la page d’attente.');
    expect(texte(vide)).toContain('Pour confirmer, tapez OUVRIR.');
    expect(vide).toMatch(/<button type="submit" disabled=""[^>]*>Ouvrir le site<\/button>/);
    expect(vide).toContain('>Annuler</button>');

    const pret = renderToStaticMarkup(
      <ConfirmationOuverture saisie="ouvrir" enCours={false} onSaisie={rien} onConfirmer={rien} onAnnuler={rien} />,
    );
    expect(pret).not.toMatch(/<button type="submit" disabled=""/);
  });
});

describe('A10 : la carte « Sources de données » mesure les appels aux sources, et le dit', () => {
  it('le pourcentage est arrondi vers le bas et écrit à la française', () => {
    expect(bilanSources(100, 5)).toMatchObject({ status: 'ok', message: '95\u00a0% des appels réussis sur 24\u00a0h.' });
    expect(bilanSources(1000, 1).message).toBe('99\u00a0% des appels réussis sur 24\u00a0h.');
    expect(bilanSources(10, 2).status).toBe('warn');
    expect(bilanSources(10, 4).status).toBe('error');
    expect(bilanSources(0, 0)).toMatchObject({ status: 'warn', message: 'Aucun appel aux sources de données sur 24\u00a0h.' });
  });

  it('compte tous les appels des 24 dernières heures et leurs échecs', async () => {
    const base = baseFactice((d) => {
      if (d.options?.head) return { count: d.filtres.some(([m, c, v]) => m === 'eq' && c === 'status' && v === 'error') ? 3 : 300 };
      return { data: { checked_at: '2026-12-23T09:00:00.000Z' } };
    });

    const bilan = await checkSources(base.client as never, Date.parse('2026-12-23T10:00:00.000Z'));

    expect(bilan).toMatchObject({ status: 'ok', successCount: 297, failureCount: 3, lastEventAt: '2026-12-23T09:00:00.000Z' });
    const comptage = base.demandes.find((d) => d.options?.head && !d.filtres.some(([m]) => m === 'eq'));
    expect(comptage?.filtres).toContainEqual(['gte', 'checked_at', '2026-12-22T10:00:00.000Z']);
  });

  it('une lecture en échec ne donne pas de pourcentage', async () => {
    const base = baseFactice(() => ({ error: { message: 'panne' } }));
    const bilan = await checkSources(base.client as never);
    expect(bilan).toMatchObject({ status: 'warn', message: 'Vérification des sources indisponible.' });
  });
});

describe('A50 : l’onglet du bas suit les pages où mène son hub', () => {
  it('Contenu s’allume sur le Relevé NFI, Site sur le statut des sources', () => {
    expect(ongletActif('/admin/newsletter')).toBe('/admin/contenu');
    expect(ongletActif('/admin/newsletter/42/edit')).toBe('/admin/contenu');
    expect(ongletActif('/admin/contenu/articles')).toBe('/admin/contenu');
    expect(ongletActif('/admin/api-status')).toBe('/admin/site');
    expect(ongletActif('/admin/site/marches')).toBe('/admin/site');
    expect(ongletActif('/admin')).toBe('/admin');
  });

  it('une adresse voisine n’allume rien par erreur', () => {
    expect(ongletActif('/admin/sites')).toBeNull();
    expect(ongletActif('/admin/newsletters-archive')).toBeNull();
  });
});

describe('A53 : la page d’erreur de l’admin', () => {
  it('ne promet aucune équipe, n’affiche pas de « 500 », et ramène au Cockpit', () => {
    const html = renderToStaticMarkup(<AdminError error={Object.assign(new Error('panne'), { digest: 'abc123' })} reset={rien} />);
    const lu = texte(html);

    expect(lu).not.toMatch(/équipe|notifi/i);
    expect(lu).not.toContain('500');
    expect(html).toContain('href="/admin"');
    expect(lu).toContain('Retour au Cockpit');
    expect(lu).toContain('Réessayer');
    expect(lu).toContain('Référence de l’erreur : abc123');
  });
});

describe('A51 et A56 : le statut des sources de données', () => {
  it('la page n’a qu’un seul titre principal, sans « Monitoring »', () => {
    const html = renderToStaticMarkup(<ApiStatusPage />);
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(texte(html)).toContain('Statut des sources de données');
    expect(texte(html)).not.toMatch(/monitoring|fallback/i);
  });
});

describe('A9 : les notifications ne promettent que ce qui existe', () => {
  it('aucune alerte de paiement, de panne ou de modération n’est annoncée', () => {
    const lu = PORTEE_DES_NOTIFICATIONS.replace(/[\u00a0\u202f]/g, ' ');
    expect(lu).toBe('Aucune alerte automatique n’est branchée : seul le bouton d’essai envoie une notification sur cet appareil.');
    expect(lu).not.toMatch(/paiement|modération|problème/i);
  });
});
