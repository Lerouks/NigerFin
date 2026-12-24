import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('@/lib/audit', () => ({ logAuditEvent: vi.fn(async () => undefined), SYSTEM_AUDIT_ID: '00000000-0000-0000-0000-000000000000', AUTEUR_SYSTEME: { admin_id: null, par_le_systeme: true } }));
vi.mock('@/lib/supabase', () => ({ createServiceClient: vi.fn(() => null), createServerSupabaseClient: vi.fn(async () => null) }));
vi.mock('@/lib/admin-auth', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/lib/email', () => ({ sendTransactionalEmail: vi.fn(async () => undefined) }));

import { revalidatePath } from 'next/cache';
import { admin, baseFactice, sansDoubleVerification, type Demande, rendue } from './admin-contenu-base-factice';
import {
  filtrerArticles,
  libelleEnregistrer,
  libelleStatut,
  messageApresEnregistrement,
  statutApres,
} from '@/app/admin/ArticlesManager';

const ID = '00000000-0000-4000-8000-000000000100';
const route = () => import('@/app/api/admin/articles/route');

function requete(methode: string, corps?: unknown, chemin = '/api/admin/articles'): NextRequest {
  return new NextRequest(new Request(`http://localhost${chemin}`, {
    method: methode,
    headers: corps === undefined ? {} : { 'Content-Type': 'application/json' },
    body: corps === undefined ? undefined : JSON.stringify(corps),
  }));
}

/** La base d'un article déjà en ligne, à l'adresse `ancienne`. */
function baseAvecArticle(ancienne: string, statut = 'published', erreurEcriture?: { code: string; message: string }) {
  return baseFactice((d: Demande) => {
    if (d.table !== 'articles') return undefined;
    if (d.operation === 'select') return { data: { slug: ancienne, status: statut } };
    if (d.operation === 'update') {
      if (erreurEcriture) return { error: erreurEcriture };
      const valeurs = d.valeurs as Record<string, unknown>;
      return { data: { id: ID, slug: valeurs.slug ?? ancienne, status: valeurs.status ?? statut } };
    }
    return undefined;
  });
}

const chemins = () => vi.mocked(revalidatePath).mock.calls.map((c) => c[0]);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('A41 : la route des articles rend le refus de requireAdmin tel quel', () => {
  it('sans double vérification, chaque méthode répond 403 « Double vérification requise. », pas « Unauthorized »', async () => {
    const base = baseFactice();
    sansDoubleVerification();
    const { GET, POST, PUT, DELETE } = await route();

    const reponses = [
      await rendue(GET(requete('GET'))),
      await rendue(POST(requete('POST', { title: 'Titre' }))),
      await rendue(PUT(requete('PUT', { id: ID, title: 'Titre' }))),
      await rendue(DELETE(requete('DELETE', undefined, `/api/admin/articles?id=${ID}`))),
    ];

    for (const reponse of reponses) {
      expect(reponse.status).toBe(403);
      expect(await reponse.json()).toMatchObject({ error: 'Double vérification requise.', code: 'verification_requise' });
    }
    expect(base.from).not.toHaveBeenCalled();
  });
});

describe('A8 : un enregistrement rafraîchit toujours le site', () => {
  it('un article repassé en brouillon quitte aussitôt sa page, l’accueil et la liste', async () => {
    const base = baseAvecArticle('la-bceao-maintient-ses-taux');
    admin(base.client);
    const { PUT } = await route();

    const reponse = await rendue(PUT(requete('PUT', { id: ID, status: 'draft' })));

    expect(reponse.status).toBe(200);
    const ecriture = base.demandes.find((d) => d.operation === 'update');
    expect(ecriture?.valeurs).toMatchObject({ status: 'draft' });
    expect(chemins()).toEqual(expect.arrayContaining(['/', '/articles', '/articles/la-bceao-maintient-ses-taux']));
  });

  it('un brouillon modifié rafraîchit aussi (sa page publique doit rester introuvable)', async () => {
    const base = baseAvecArticle('brouillon-du-jour', 'draft');
    admin(base.client);
    const { PUT } = await route();

    expect((await rendue(PUT(requete('PUT', { id: ID, title: 'Nouveau titre' })))).status).toBe(200);
    expect(chemins()).toContain('/articles/brouillon-du-jour');
  });
});

describe('A44 : l’adresse d’un article', () => {
  it('une adresse changée est remise en forme, et l’ancienne page est rafraîchie', async () => {
    const base = baseAvecArticle('ancienne-adresse');
    admin(base.client);
    const { PUT } = await route();

    const reponse = await rendue(PUT(requete('PUT', { id: ID, slug: 'Le Niger émet 50 milliards' })));

    expect(reponse.status).toBe(200);
    const ecriture = base.demandes.find((d) => d.operation === 'update');
    expect((ecriture?.valeurs as Record<string, unknown>).slug).toBe('le-niger-emet-50-milliards');
    expect(chemins()).toEqual(expect.arrayContaining(['/articles/ancienne-adresse', '/articles/le-niger-emet-50-milliards']));
  });

  it('une adresse renvoyée telle qu’en base n’est pas réécrite, même écrite autrement que slugify', async () => {
    const base = baseAvecArticle('Ancienne_Adresse');
    admin(base.client);
    const { PUT } = await route();

    expect((await rendue(PUT(requete('PUT', { id: ID, slug: 'Ancienne_Adresse', title: 'Titre' })))).status).toBe(200);
    const ecriture = base.demandes.find((d) => d.operation === 'update');
    expect(ecriture?.valeurs).not.toHaveProperty('slug');
  });

  it('une adresse vidée est refusée, sans rien écrire', async () => {
    const base = baseAvecArticle('ancienne-adresse');
    admin(base.client);
    const { PUT } = await route();

    const reponse = await rendue(PUT(requete('PUT', { id: ID, slug: '  ' })));

    expect(reponse.status).toBe(400);
    expect(base.demandes.some((d) => d.operation === 'update')).toBe(false);
  });

  it('une adresse déjà prise répond 409 avec une phrase claire', async () => {
    const base = baseAvecArticle('ancienne-adresse', 'published', { code: '23505', message: 'duplicate key value violates unique constraint "articles_slug_key"' });
    admin(base.client);
    const { PUT } = await route();

    const reponse = await rendue(PUT(requete('PUT', { id: ID, slug: 'prise' })));

    expect(reponse.status).toBe(409);
    expect((await reponse.json()).error).toBe('Un autre article utilise déjà cette adresse. Choisissez-en une autre.');
  });

  it('un article introuvable répond 404, sans écriture', async () => {
    const base = baseFactice(() => ({ data: null }));
    admin(base.client);
    const { PUT } = await route();

    expect((await rendue(PUT(requete('PUT', { id: ID, title: 'Titre' })))).status).toBe(404);
    expect(base.demandes.some((d) => d.operation === 'update')).toBe(false);
  });

  it('à la création, l’adresse vient du titre quand elle manque', async () => {
    const base = baseFactice((d) => (d.operation === 'insert' ? { data: { id: ID, ...(d.valeurs as object) } } : undefined));
    admin(base.client);
    const { POST } = await route();

    const reponse = await rendue(POST(requete('POST', { title: 'Énergie : le Niger accélère' })));

    expect(reponse.status).toBe(200);
    const insertion = base.demandes.find((d) => d.operation === 'insert');
    expect((insertion?.valeurs as Record<string, unknown>).slug).toBe('energie-le-niger-accelere');
  });
});

describe('A8 et A43 : statut, boutons et liste de l’éditeur', () => {
  it('« Enregistrer » garde le statut, « Publier » publie, « Repasser en brouillon » retire du site', () => {
    expect(statutApres('enregistrer', 'published')).toBe('published');
    expect(statutApres('enregistrer', 'draft')).toBe('draft');
    expect(statutApres('enregistrer', 'archived')).toBe('archived');
    expect(statutApres('publier', 'draft')).toBe('published');
    expect(statutApres('brouillon', 'published')).toBe('draft');
  });

  it('le bouton dit ce qu’il fait : jamais « brouillon » sur un article en ligne', () => {
    expect(libelleEnregistrer('published')).toBe('Enregistrer les modifications');
    expect(libelleEnregistrer('draft')).toBe('Enregistrer le brouillon');
    expect(messageApresEnregistrement('enregistrer', 'published')).toBe('Modifications enregistrées et mises en ligne.');
    expect(messageApresEnregistrement('brouillon', 'draft')).toBe('Article retiré du site. Il reste dans vos brouillons.');
  });

  it('un article archivé se dit « Archivé » et a son propre filtre', () => {
    const articles = [{ status: 'published' }, { status: 'draft' }, { status: 'archived' }, { status: 'archived' }];
    expect(libelleStatut('archived')).toBe('Archivé');
    expect(libelleStatut('draft')).toBe('Brouillon');
    expect(filtrerArticles(articles, 'archived')).toHaveLength(2);
    expect(filtrerArticles(articles, 'draft')).toHaveLength(1);
    expect(filtrerArticles(articles, 'all')).toHaveLength(4);
  });
});
