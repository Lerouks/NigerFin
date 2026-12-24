import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('@/lib/audit', () => ({ logAuditEvent: vi.fn(async () => undefined), SYSTEM_AUDIT_ID: '00000000-0000-0000-0000-000000000000', AUTEUR_SYSTEME: { admin_id: null, par_le_systeme: true } }));
vi.mock('@/lib/supabase', () => ({ createServiceClient: vi.fn(() => null), createServerSupabaseClient: vi.fn(async () => null) }));
vi.mock('@/lib/admin-auth', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/lib/revalidation-contenus', () => ({ revaliderEntreprises: vi.fn(), revaliderPagesLegales: vi.fn(), revaliderArticles: vi.fn() }));

import { revalidatePath } from 'next/cache';
import { revaliderEntreprises } from '@/lib/revalidation-contenus';
import { admin, baseFactice, filtre, type Demande, rendue } from './admin-contenu-base-factice';
import { lireOrdre, ordreACreer } from '@/app/admin/StrategicEnterprisesManager';
import { symbolesASaisir } from '@/app/admin/MarketDataManager';
import {
  lireValeurDeCours,
  valeurAEnvoyer,
  variationAffichee,
  VALEUR_ILLISIBLE,
  VALEUR_MANQUANTE,
} from '@/components/admin/valeur-de-cours';

const ID = '00000000-0000-4000-8000-000000000200';
const routeEntreprises = () => import('@/app/api/admin/strategic-enterprises/route');
const routeCours = () => import('@/app/api/admin/market-data/route');

function requete(chemin: string, methode: string, corps: unknown): NextRequest {
  return new NextRequest(new Request(`http://localhost${chemin}`, {
    method: methode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corps),
  }));
}

const FICHE = { name: 'Société des Mines', sector: 'Mines' };

beforeEach(() => {
  vi.clearAllMocks();
});

describe('A12 : créer une fiche d’entreprise', () => {
  it('la case « Vedette » cochée à la création n’est plus perdue', async () => {
    const base = baseFactice((d: Demande) => {
      if (d.operation === 'insert') return { data: { id: ID, slug: 'societe-des-mines', ...(d.valeurs as object) } };
      if (d.operation === 'update' && (d.valeurs as Record<string, unknown>).is_featured === true) {
        return { data: { id: ID, slug: 'societe-des-mines', is_featured: true } };
      }
      return undefined;
    });
    admin(base.client);
    const { POST } = await routeEntreprises();

    const reponse = await rendue(POST(requete('/api/admin/strategic-enterprises', 'POST', { ...FICHE, is_featured: true })));

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toMatchObject({ is_featured: true });
    const insertion = base.demandes.find((d) => d.operation === 'insert');
    // Insérée sans la vedette, puis la vedette retirée aux autres et donnée à celle-ci.
    expect((insertion?.valeurs as Record<string, unknown>).is_featured).toBe(false);
    const ecritures = base.demandes.filter((d) => d.operation === 'update');
    expect(ecritures).toHaveLength(2);
    expect(ecritures[0]?.valeurs).toEqual({ is_featured: false });
    expect(filtre(ecritures[0]!, 'neq', 'id')).toBe(ID);
    expect(ecritures[1]?.valeurs).toMatchObject({ is_featured: true });
    expect(filtre(ecritures[1]!, 'eq', 'id')).toBe(ID);
  });

  it('si la vedette échoue, la fiche créée est rendue avec un avertissement', async () => {
    const base = baseFactice((d) => {
      if (d.operation === 'insert') return { data: { id: ID, slug: 'societe-des-mines' } };
      if (d.operation === 'update') return { error: { code: '23505', message: 'idx_featured' } };
      return undefined;
    });
    admin(base.client);
    const { POST } = await routeEntreprises();

    const corps = await (await rendue(POST(requete('/api/admin/strategic-enterprises', 'POST', { ...FICHE, is_featured: true })))).json();

    expect(corps).toMatchObject({ id: ID });
    expect(corps.avertissement).toContain('n’a pas pu devenir la vedette');
  });

  it('l’adresse vient du nom quand elle est vide, et une adresse prise répond 409', async () => {
    const base = baseFactice((d) => (d.operation === 'insert'
      ? { error: { code: '23505', message: 'duplicate key value violates unique constraint "strategic_enterprises_slug_key"' } }
      : undefined));
    admin(base.client);
    const { POST } = await routeEntreprises();

    const reponse = await rendue(POST(requete('/api/admin/strategic-enterprises', 'POST', { ...FICHE, slug: '' })));

    expect((base.demandes[0]?.valeurs as Record<string, unknown>).slug).toBe('societe-des-mines');
    expect(reponse.status).toBe(409);
    expect((await reponse.json()).error).toBe('Une autre fiche utilise déjà cette adresse. Choisissez-en une autre.');
  });
});

describe('A12 : modifier l’adresse d’une fiche', () => {
  function baseAvecFiche(slug: string | null) {
    return baseFactice((d) => {
      if (d.operation === 'select') return { data: { slug, name: 'Société des Mines' } };
      if (d.operation === 'update') {
        const valeurs = d.valeurs as Record<string, unknown>;
        return { data: { id: ID, slug: valeurs.slug ?? slug } };
      }
      return undefined;
    });
  }

  it('une adresse vidée se recalcule à partir du nom, et l’ancienne page est rafraîchie', async () => {
    const base = baseAvecFiche('ancienne-fiche');
    admin(base.client);
    const { PUT } = await routeEntreprises();

    expect((await rendue(PUT(requete('/api/admin/strategic-enterprises', 'PUT', { id: ID, slug: '' })))).status).toBe(200);

    const ecriture = base.demandes.find((d) => d.operation === 'update');
    expect((ecriture?.valeurs as Record<string, unknown>).slug).toBe('societe-des-mines');
    expect(vi.mocked(revalidatePath)).toHaveBeenCalledWith('/entreprises/ancienne-fiche');
    expect(vi.mocked(revaliderEntreprises)).toHaveBeenCalledWith('societe-des-mines');
  });

  it('une fiche déjà sans adresse en reçoit une, même si l’écran renvoie une adresse vide', async () => {
    const base = baseAvecFiche(null);
    admin(base.client);
    const { PUT } = await routeEntreprises();

    expect((await rendue(PUT(requete('/api/admin/strategic-enterprises', 'PUT', { id: ID, slug: null })))).status).toBe(200);

    const ecriture = base.demandes.find((d) => d.operation === 'update');
    expect((ecriture?.valeurs as Record<string, unknown>).slug).toBe('societe-des-mines');
  });

  it('une adresse renvoyée telle qu’en base n’est pas réécrite', async () => {
    const base = baseAvecFiche('Ancienne_Fiche');
    admin(base.client);
    const { PUT } = await routeEntreprises();

    expect((await rendue(PUT(requete('/api/admin/strategic-enterprises', 'PUT', { id: ID, slug: 'Ancienne_Fiche' })))).status).toBe(200);

    const ecriture = base.demandes.find((d) => d.operation === 'update');
    expect(ecriture?.valeurs).not.toHaveProperty('slug');
    expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
  });

  it('une adresse sans aucune lettre ni chiffre est refusée, sans écriture', async () => {
    const base = baseFactice((d) => (d.operation === 'select' ? { data: { slug: 'fiche', name: '…' } } : undefined));
    admin(base.client);
    const { PUT } = await routeEntreprises();

    const reponse = await rendue(PUT(requete('/api/admin/strategic-enterprises', 'PUT', { id: ID, slug: '---', name: '…' })));

    expect(reponse.status).toBe(400);
    expect(base.demandes.some((d) => d.operation === 'update')).toBe(false);
  });
});

describe('A12 : l’ordre d’une nouvelle fiche', () => {
  it('un ordre laissé vide place la fiche en fin de liste, jamais à 0 en tête', () => {
    expect(ordreACreer(null, 7)).toBe(8);
    expect(ordreACreer(3, 7)).toBe(3);
    expect(ordreACreer(0, 7)).toBe(0);
  });

  it('le champ vidé se lit « vide », pas 0', () => {
    expect(lireOrdre('')).toBeNull();
    expect(lireOrdre('  ')).toBeNull();
    expect(lireOrdre('4')).toBe(4);
    expect(lireOrdre('-2')).toBeNull();
  });
});

describe('A23 : la valeur d’un cours', () => {
  it('lit la virgule, le point et les espaces de milliers', () => {
    expect(lireValeurDeCours('655,96')).toBe(655.96);
    expect(lireValeurDeCours('1 234,5')).toBe(1234.5);
    expect(lireValeurDeCours('1\u202f234.5')).toBe(1234.5);
    expect(lireValeurDeCours('')).toBeNull();
    expect(lireValeurDeCours('-')).toBeNull();
    expect(lireValeurDeCours('12a')).toBeNull();
  });

  it('une saisie vide n’envoie jamais 0', () => {
    expect(valeurAEnvoyer('', 655.96, false)).toEqual({ ok: false, message: VALEUR_MANQUANTE });
    expect(valeurAEnvoyer('', undefined, true)).toEqual({ ok: false, message: VALEUR_MANQUANTE });
    expect(valeurAEnvoyer('abc', 655.96, false)).toEqual({ ok: false, message: VALEUR_ILLISIBLE });
    // Une ligne déjà indisponible se modifie sans inventer de valeur.
    expect(valeurAEnvoyer('', null, false)).toEqual({ ok: true, valeur: undefined });
    expect(valeurAEnvoyer('656,1', 655.96, false)).toEqual({ ok: true, valeur: 656.1 });
  });

  it('la variation s’écrit à la française, et rien quand elle n’a pas été mesurée', () => {
    expect(variationAffichee(1.254)).toEqual({ texte: '+1,25\u00a0%', sens: 'hausse' });
    expect(variationAffichee(-0.4)).toEqual({ texte: '-0,40\u00a0%', sens: 'baisse' });
    expect(variationAffichee(0)).toEqual({ texte: '0,00\u00a0%', sens: 'stable' });
    expect(variationAffichee(null)).toBeNull();
    expect(variationAffichee(undefined)).toBeNull();
  });

  it.each([
    ['vide', '', 'Valeur manquante.'],
    ['un tiret seul', '-', 'Valeur manquante.'],
    ['illisible', 'douze', 'Valeur illisible. Écrivez un nombre, par exemple 655,96.'],
  ])('la route refuse une valeur %s, sans rien écrire', async (_cas, valeur, message) => {
    const base = baseFactice();
    admin(base.client);
    const { POST, PUT } = await routeCours();

    const creation = await rendue(POST(requete('/api/admin/market-data', 'POST', { name: 'Or', symbol: 'XAU', type: 'commodity', value: valeur })));
    const modification = await rendue(PUT(requete('/api/admin/market-data', 'PUT', { id: ID, value: valeur })));

    for (const reponse of [creation, modification]) {
      expect(reponse.status).toBe(400);
      expect((await reponse.json()).error).toBe(message);
    }
    expect(base.from).not.toHaveBeenCalled();
  });

  it('une création sans valeur est refusée, au lieu de naître à 0', async () => {
    const base = baseFactice();
    admin(base.client);
    const { POST } = await routeCours();

    const reponse = await rendue(POST(requete('/api/admin/market-data', 'POST', { name: 'Or', symbol: 'XAU', type: 'commodity' })));

    expect(reponse.status).toBe(400);
    expect(base.from).not.toHaveBeenCalled();
  });

  it('une modification sans valeur laisse la valeur en base telle quelle', async () => {
    const base = baseFactice((d) => (d.operation === 'update' ? { data: { id: ID } } : undefined));
    admin(base.client);
    const { PUT } = await routeCours();

    expect((await rendue(PUT(requete('/api/admin/market-data', 'PUT', { id: ID, source: 'BCEAO' })))).status).toBe(200);
    const ecriture = base.demandes.find((d) => d.operation === 'update');
    expect(ecriture?.valeurs).toEqual({ source: 'BCEAO' });
  });

  it('« 1 234,5 » s’enregistre 1234,5, avec une variation calculée sur la clôture précédente', async () => {
    const base = baseFactice((d) => {
      if (d.operation === 'select') return { data: { value: 1200, previous_close: 1000 } };
      if (d.operation === 'update') return { data: { id: ID } };
      return undefined;
    });
    admin(base.client);
    const { PUT } = await routeCours();

    expect((await rendue(PUT(requete('/api/admin/market-data', 'PUT', { id: ID, value: '1 234,5' })))).status).toBe(200);
    const ecriture = base.demandes.find((d) => d.operation === 'update');
    expect(ecriture?.valeurs).toMatchObject({ value: 1234.5, change: 234.5, change_percent: 23.45 });
  });
});

describe('A23 : la saisie manuelle après une synchronisation', () => {
  it('sépare les échecs des sources non branchées, et écarte un symbole sans ligne', () => {
    const lignes = [
      { symbol: 'XAU', name: 'Or', unit: 'USD/oz' },
      { symbol: 'BRVM-C', name: 'BRVM Composite', unit: 'points' },
    ];
    const resultats = [
      { symbol: 'XAU', status: 'error' as const },
      { symbol: 'BRVM-C', status: 'skipped' as const },
      { symbol: 'EUR', status: 'updated' as const },
      { symbol: 'INCONNU', status: 'error' as const },
    ];

    expect(symbolesASaisir(resultats as never, lignes)).toEqual([
      { symbol: 'XAU', name: 'Or', unit: 'USD/oz', manualValue: '', status: 'error' },
      { symbol: 'BRVM-C', name: 'BRVM Composite', unit: 'points', manualValue: '', status: 'skipped' },
    ]);
  });
});
