import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { AUTEUR_SUPPRIME } from '@/lib/commentaires';

// Les routes des commentaires, de bout en bout, sur une fausse base en mémoire.
// La suppression passe par le client de service, qui ignore les règles de la
// base : la vérification « auteur ou administrateur » de la route est alors la
// seule barrière (relecture du 04/12/2026).

type Ligne = Record<string, unknown>;

/** Une fausse base PostgREST en mémoire, avec les seuls appels des routes. */
function fausseBase(tables: Record<string, Ligne[]>) {
  let numero = 0;
  const from = (nom: string) => {
    const lignes = (tables[nom] ??= []);
    const filtres: ((l: Ligne) => boolean)[] = [];
    const tris: [string, boolean][] = [];
    let plage: [number, number] | null = null;
    let operation: 'select' | 'update' | 'delete' | 'insert' = 'select';
    let options: { head?: boolean } = {};
    let valeurs: Ligne = {};
    const executer = (unique?: 'single' | 'maybe') => {
      const trouvees = lignes.filter((l) => filtres.every((f) => f(l)));
      if (operation === 'update') {
        trouvees.forEach((l) => Object.assign(l, valeurs));
        return { data: null, error: null };
      }
      if (operation === 'delete') {
        for (const l of trouvees) lignes.splice(lignes.indexOf(l), 1);
        return { data: null, error: null };
      }
      if (operation === 'insert') {
        numero += 1;
        const nouvelle = {
          id: `00000000-0000-4000-8000-${String(900 + numero).padStart(12, '0')}`,
          created_at: `2026-12-04T23:00:${String(numero).padStart(2, '0')}.000000+00:00`,
          ...valeurs,
        };
        lignes.push(nouvelle);
        return { data: nouvelle, error: null };
      }
      let resultat = [...trouvees];
      resultat.sort((a, b) => {
        for (const [colonne, croissant] of tris) {
          const ecart = String(a[colonne]).localeCompare(String(b[colonne]));
          if (ecart) return croissant ? ecart : -ecart;
        }
        return 0;
      });
      if (options.head) return { data: null, count: resultat.length, error: null };
      if (plage) resultat = resultat.slice(plage[0], plage[1] + 1);
      if (unique === 'single') {
        return resultat.length === 1 ? { data: resultat[0], error: null } : { data: null, error: { code: 'PGRST116' } };
      }
      if (unique === 'maybe') return { data: resultat[0] ?? null, error: null };
      return { data: resultat, error: null };
    };
    const requete = {
      select(_colonnes?: string, o?: { head?: boolean }) {
        if (operation === 'select') options = o ?? {};
        return requete;
      },
      insert(v: Ligne) {
        operation = 'insert';
        valeurs = v;
        return requete;
      },
      update(v: Ligne) {
        operation = 'update';
        valeurs = v;
        return requete;
      },
      delete() {
        operation = 'delete';
        return requete;
      },
      eq(colonne: string, valeur: unknown) {
        filtres.push((l) => String(l[colonne]) === String(valeur));
        return requete;
      },
      neq(colonne: string, valeur: unknown) {
        filtres.push((l) => String(l[colonne]) !== String(valeur));
        return requete;
      },
      gt(colonne: string, valeur: string) {
        filtres.push((l) => Date.parse(String(l[colonne])) > Date.parse(valeur));
        return requete;
      },
      gte(colonne: string, valeur: string) {
        filtres.push((l) => Date.parse(String(l[colonne])) >= Date.parse(valeur));
        return requete;
      },
      order(colonne: string, o?: { ascending?: boolean }) {
        tris.push([colonne, o?.ascending !== false]);
        return requete;
      },
      range(debut: number, fin: number) {
        plage = [debut, fin];
        return requete;
      },
      single: async () => executer('single'),
      maybeSingle: async () => executer('maybe'),
      then: (resoudre: (v: unknown) => unknown, rejeter?: (e: unknown) => unknown) =>
        Promise.resolve(executer()).then(resoudre, rejeter),
    };
    return requete;
  };
  return { from };
}

const ARTICLE = '550e8400-e29b-41d4-a716-446655440000';
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const AUTEUR = id(1);
const AUTRE = id(2);
const ADMIN = id(3);

let tables: Record<string, Ligne[]>;
let base: ReturnType<typeof fausseBase>;
let connecte: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null;
/** La session a passé la double vérification (code à six chiffres). */
let verifiee = true;

/**
 * Le client du lecteur tel que la base le traite depuis la migration 00040 :
 * il lit, mais toute écriture est refusée. Seul le client de service écrit.
 */
function lectureSeule(nom: string) {
  const requete = base.from(nom);
  const refus = { data: null, error: { code: '42501', message: 'permission denied for table ' + nom } };
  const refusee: Record<string, unknown> = {};
  for (const methode of ['select', 'eq', 'neq', 'gt', 'gte', 'order', 'range']) refusee[methode] = () => refusee;
  refusee.single = async () => refus;
  refusee.maybeSingle = async () => refus;
  refusee.then = (resoudre: (v: unknown) => unknown, rejeter?: (e: unknown) => unknown) =>
    Promise.resolve(refus).then(resoudre, rejeter);
  return { ...requete, insert: () => refusee, update: () => refusee, delete: () => refusee };
}

vi.mock('@/lib/supabase', () => ({
  createServerSupabaseClient: vi.fn(async () => ({
    from: (nom: string) => lectureSeule(nom),
    auth: { getUser: async () => ({ data: { user: connecte } }) },
  })),
  createServiceClient: vi.fn(() => ({ from: (nom: string) => base.from(nom) })),
}));
vi.mock('@/lib/admin-auth', () => ({
  sessionVerifiee: vi.fn(async () => verifiee),
  requireAdmin: vi.fn(async () => ({ user: { id: ADMIN }, serviceClient: { from: (nom: string) => base.from(nom) } })),
}));
vi.mock('@/lib/audit', () => ({ logAuditEvent: vi.fn(async () => undefined) }));
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn(async () => ({ limited: false, remaining: 10, resetAt: new Date() })),
  RATE_LIMITS: { comments: { limit: 10, windowMs: 60000 } },
}));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));

function commentaire(n: number, auteur: string, minute: number, parent: number | null = null): Ligne {
  return {
    id: id(n),
    article_id: ARTICLE,
    user_id: auteur,
    user_name: `Nom ${n}`,
    content: `Texte ${n}`,
    parent_comment_id: parent === null ? null : id(parent),
    created_at: `2026-12-04T10:${String(minute).padStart(2, '0')}:00.000000+00:00`,
  };
}

const vide = (n: number, minute: number): Ligne => ({ ...commentaire(n, AUTEUR_SUPPRIME, minute), user_name: '', content: '' });

function supprimerReq(n: number) {
  return new NextRequest(new Request(`http://localhost/api/comments?id=${id(n)}`, { method: 'DELETE' }));
}

beforeEach(() => {
  tables = {
    comments: [],
    articles: [{ id: ARTICLE, status: 'published' }],
    user_profiles: [
      { id: AUTEUR, role: 'reader' },
      { id: AUTRE, role: 'reader', first_name: 'Mariama', last_name: 'Issoufou' },
      { id: ADMIN, role: 'admin' },
    ],
  };
  base = fausseBase(tables);
  connecte = null;
  verifiee = true;
});

describe('DELETE /api/comments', () => {
  it('refuse un visiteur non connecté', async () => {
    tables.comments!.push(commentaire(10, AUTEUR, 0));
    const { DELETE } = await import('@/app/api/comments/route');
    const res = await DELETE(supprimerReq(10));
    expect(res.status).toBe(401);
    expect(tables.comments).toHaveLength(1);
  });

  it('refuse un autre lecteur, sans rien toucher', async () => {
    tables.comments!.push(commentaire(10, AUTEUR, 0), commentaire(11, AUTRE, 1, 10));
    const avant = JSON.stringify(tables.comments);
    connecte = { id: AUTRE };
    const { DELETE } = await import('@/app/api/comments/route');
    const res = await DELETE(supprimerReq(10));
    expect(res.status).toBe(403);
    expect(JSON.stringify(tables.comments)).toBe(avant);
  });

  it('laisse l’auteur effacer son commentaire sans réponse', async () => {
    tables.comments!.push(commentaire(10, AUTEUR, 0));
    connecte = { id: AUTEUR };
    const { DELETE } = await import('@/app/api/comments/route');
    const res = await DELETE(supprimerReq(10));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, mode: 'efface', parent_efface: null });
    expect(tables.comments).toHaveLength(0);
  });

  it('laisse l’administrateur supprimer le commentaire d’un autre : vidé, ses réponses restent', async () => {
    tables.comments!.push(commentaire(10, AUTEUR, 0), commentaire(11, AUTRE, 1, 10));
    connecte = { id: ADMIN };
    const { DELETE } = await import('@/app/api/comments/route');
    const res = await DELETE(supprimerReq(10));
    expect(res.status).toBe(200);
    expect((await res.json()).mode).toBe('vide');
    expect(tables.comments!.map((c) => c.id)).toEqual([id(10), id(11)]);
    expect(tables.comments![0]).toMatchObject({ user_id: AUTEUR_SUPPRIME, user_name: '', content: '' });
  });

  it('refuse à l’administrateur sans double vérification le commentaire d’un autre', async () => {
    tables.comments!.push(commentaire(10, AUTEUR, 0));
    const avant = JSON.stringify(tables.comments);
    connecte = { id: ADMIN };
    verifiee = false;
    const { DELETE } = await import('@/app/api/comments/route');
    const res = await DELETE(supprimerReq(10));
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe('verification_requise');
    expect(JSON.stringify(tables.comments)).toBe(avant);
  });

  it('dit quel commentaire vidé est parti avec sa dernière réponse', async () => {
    tables.comments!.push(vide(10, 0), commentaire(11, AUTRE, 1, 10));
    connecte = { id: AUTRE };
    const { DELETE } = await import('@/app/api/comments/route');
    const res = await DELETE(supprimerReq(11));
    expect(await res.json()).toEqual({ success: true, mode: 'efface', parent_efface: id(10) });
    expect(tables.comments).toHaveLength(0);
  });

  it('répond 404, en français, pour un commentaire déjà vidé', async () => {
    tables.comments!.push(vide(10, 0), commentaire(11, AUTRE, 1, 10));
    connecte = { id: ADMIN };
    const { DELETE } = await import('@/app/api/comments/route');
    const res = await DELETE(supprimerReq(10));
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe('Ce commentaire a déjà été supprimé.');
    expect(tables.comments).toHaveLength(2);
  });
});

describe('POST /api/comments', () => {
  const publier = (corps: Ligne) =>
    new NextRequest(new Request('http://localhost/api/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corps),
    }));

  it('refuse une réponse à un commentaire vidé', async () => {
    tables.comments!.push(vide(10, 0), commentaire(11, AUTRE, 1, 10));
    connecte = { id: AUTEUR, user_metadata: { full_name: 'Mariama' } };
    const { POST } = await import('@/app/api/comments/route');
    const res = await POST(publier({ article_id: ARTICLE, content: 'Bonjour', parent_comment_id: id(10) }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('Ce commentaire a été supprimé.');
    expect(tables.comments).toHaveLength(2);
  });

  it('ne montre jamais le début de l’adresse mail d’un compte sans nom', async () => {
    connecte = { id: AUTEUR, email: 'moussa.ibrahim@exemple.test', user_metadata: {} };
    const { POST } = await import('@/app/api/comments/route');
    const res = await POST(publier({ article_id: ARTICLE, content: 'Merci' }));
    expect(res.status).toBe(201);
    expect((await res.json()).user_name).toBe('Lecteur');
  });

  it('prend le nom du profil, jamais celui que la session annonce', async () => {
    connecte = { id: AUTRE, user_metadata: { full_name: 'NFI Report' } };
    const { POST } = await import('@/app/api/comments/route');
    const res = await POST(publier({ article_id: ARTICLE, content: 'Merci pour cet article' }));
    expect(res.status).toBe(201);
    expect(tables.comments![0]).toMatchObject({ user_id: AUTRE, user_name: 'Mariama Issoufou', content: 'Merci pour cet article' });
  });

  it('un lecteur ne signe pas au nom de la rédaction, l’administrateur oui', async () => {
    tables.user_profiles!.push(
      { id: id(4), role: 'reader', first_name: 'Nfi', last_name: 'Report' },
      { id: id(5), role: 'reader', first_name: 'Équipe', last_name: 'Modération' },
    );
    tables.user_profiles![2] = { id: ADMIN, role: 'admin', first_name: 'NFI', last_name: 'Report' };
    const { POST } = await import('@/app/api/comments/route');
    for (const qui of [id(4), id(5), ADMIN]) {
      connecte = { id: qui };
      expect((await POST(publier({ article_id: ARTICLE, content: 'Bonjour' }))).status).toBe(201);
    }
    expect(tables.comments!.map((c) => c.user_name)).toEqual(['Lecteur', 'Lecteur', 'NFI Report']);
  });

  it('refuse un compte bloqué, sans rien écrire', async () => {
    tables.user_profiles![1] = { ...tables.user_profiles![1], blocked: true };
    connecte = { id: AUTRE };
    const { POST } = await import('@/app/api/comments/route');
    const res = await POST(publier({ article_id: ARTICLE, content: 'Bonjour' }));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe('Votre compte n’est plus autorisé à commenter. Écrivez-nous si c’est une erreur.');
    expect(tables.comments).toHaveLength(0);
  });

  it('refuse un article qui n’existe pas', async () => {
    connecte = { id: AUTRE };
    const { POST } = await import('@/app/api/comments/route');
    const res = await POST(publier({ article_id: id(99), content: 'Bonjour' }));
    expect(res.status).toBe(404);
    expect(tables.comments).toHaveLength(0);
  });

  it('refuse un article non publié, brouillon ou retiré', async () => {
    tables.articles = [{ id: ARTICLE, status: 'draft' }];
    connecte = { id: AUTRE };
    const { POST } = await import('@/app/api/comments/route');
    const res = await POST(publier({ article_id: ARTICLE, content: 'Bonjour' }));
    expect(res.status).toBe(404);
    expect(tables.comments).toHaveLength(0);
  });
});

describe('GET /api/comments', () => {
  const lire = (suite = '') =>
    new NextRequest(new Request(`http://localhost/api/comments?article_id=${ARTICLE}&limit=2${suite}`, { method: 'GET' }));

  it('cache le nom et le texte d’un commentaire vidé, et ne le compte pas', async () => {
    tables.comments!.push(vide(10, 0), commentaire(11, AUTRE, 1, 10));
    const { GET } = await import('@/app/api/comments/route');
    const json = await (await GET(lire())).json();
    expect(json.visibles).toBe(1);
    expect(json.data[0]).toMatchObject({ user_name: '', content: '', supprime: true });
    expect(json.data[1]).toMatchObject({ user_name: 'Nom 11', content: 'Texte 11' });
  });

  it('reprend après le dernier chargé : une suppression entre deux pages ne fait rien sauter', async () => {
    tables.comments!.push(commentaire(10, AUTEUR, 0), commentaire(11, AUTRE, 1), commentaire(12, AUTRE, 2));
    const { GET } = await import('@/app/api/comments/route');
    const premiere = await (await GET(lire())).json();
    expect(premiere.data.map((c: Ligne) => c.id)).toEqual([id(10), id(11)]);
    expect(premiere.suite).toBe(true);

    // Le premier commentaire part pendant la lecture : par numéro de page, la
    // page 2 commençait au troisième de la liste, le commentaire 12 sautait.
    tables.comments!.splice(0, 1);
    const curseur = encodeURIComponent(String(premiere.data[1].created_at));
    const suite = await (await GET(lire(`&apres=${curseur}`))).json();
    expect(suite.data.map((c: Ligne) => c.id)).toEqual([id(11), id(12)]);
    expect(suite.suite).toBe(false);
    expect(suite.visibles).toBe(2);
  });

  it('refuse un curseur qui n’est pas une date', async () => {
    const { GET } = await import('@/app/api/comments/route');
    const res = await GET(lire('&apres=lundi'));
    expect(res.status).toBe(400);
  });
});

describe('GET /api/admin/comments?count_only (la cloche du cockpit)', () => {
  it('compte les commentaires des lecteurs arrivés depuis la dernière visite, ni vidés ni de l’administrateur', async () => {
    tables.comments!.push(
      commentaire(10, AUTEUR, 0), // avant la visite
      commentaire(11, AUTEUR, 30),
      commentaire(12, AUTRE, 31),
      commentaire(13, ADMIN, 32),
      vide(14, 33),
    );
    const { GET } = await import('@/app/api/admin/comments/route');
    const depuis = encodeURIComponent('2026-12-04T10:10:00.000Z');
    const res = await GET(new NextRequest(new Request(`http://localhost/api/admin/comments?count_only=1&depuis=${depuis}`)));
    expect(await res?.json()).toEqual({ total: 2 });
  });

  it('sans date, compte tous les commentaires visibles', async () => {
    tables.comments!.push(commentaire(10, AUTEUR, 0), commentaire(13, ADMIN, 32), vide(14, 33));
    const { GET } = await import('@/app/api/admin/comments/route');
    const res = await GET(new NextRequest(new Request('http://localhost/api/admin/comments?count_only=1')));
    expect(await res?.json()).toEqual({ total: 2 });
  });
});
