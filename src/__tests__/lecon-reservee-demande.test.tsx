import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

/**
 * Leçon réservée à NFI+ (ContenuPremium) : son contenu ne se demande au serveur
 * qu'avec un accès qui court, jugé comme le fait /api/apprendre/lecons/[id].
 * Avant le 24/12/2026, tout compte connecté le demandait : un compte gratuit
 * recevait un refus 403 par leçon réservée de la page du cours, une erreur
 * rouge dans la console, et le site payait un appel au serveur pour rien.
 */

interface Etat {
  isSignedIn: boolean;
  isLoading: boolean;
  userRole: 'reader' | 'premium' | 'admin' | null;
  profile: { subscription_status: string; subscription_end: string | null } | null;
  profilEnEchec: boolean;
  session: { access_token: string } | null;
}
const etat: Etat = { isSignedIn: false, isLoading: false, userRole: null, profile: null, profilEnEchec: false, session: null };
vi.mock('@/lib/auth-context', () => ({ useAuth: () => etat }));
vi.mock('next/navigation', () => ({ usePathname: () => '/apprendre/bases-finance' }));
vi.mock('@/components/apprendre/progression', () => ({
  useProgression: () => ({ connecte: false, chargement: false, lues: new Set<string>(), enregistrer: async () => {} }),
}));

// La clé passée à SWR est la demande : null, rien ne part vers le serveur.
const cles: (string | null)[] = [];
vi.mock('swr', () => ({
  default: (cle: string | null) => {
    cles.push(cle);
    return { data: undefined, isLoading: cle !== null };
  },
}));

const { ContenuPremium } = await import('@/components/apprendre/ContenuPremium');

const LECON = '8dc90fb5-675c-43e5-83bb-55798c2e58a8';
const ADRESSE = `/api/apprendre/lecons/${LECON}`;
const MUR = 'La suite de cette leçon est réservée aux membres NFI+.';
// Le texte du mur passe par la soudure des fins de ligne : balises et espaces insécables retirés.
const texte = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ');
const DEMAIN = new Date(Date.now() + 86_400_000).toISOString();
const HIER = new Date(Date.now() - 86_400_000).toISOString();
// Jeton de session au format de Supabase (base64url) : seul son niveau compte ici.
const jeton = (aal: string) =>
  [{ alg: 'ES256', typ: 'JWT' }, { aal }].map((o) => Buffer.from(JSON.stringify(o)).toString('base64url')).join('.') + '.signature';

function afficher() {
  cles.length = 0;
  const html = renderToStaticMarkup(
    <ContenuPremium leconId={LECON} chemin="/apprendre/bases-finance#lecon" apercu={null} />,
  );
  return { cle: cles.at(-1) ?? null, mur: texte(html).includes(MUR) };
}

beforeEach(() => {
  Object.assign(etat, { isSignedIn: false, isLoading: false, userRole: null, profile: null, profilEnEchec: false, session: null });
});

describe('le contenu d’une leçon NFI+ ne se demande qu’avec un accès qui court', () => {
  it('visiteur sans compte : aucune demande, le mur NFI+', () => {
    expect(afficher()).toEqual({ cle: null, mur: true });
  });

  it('compte gratuit : aucune demande (plus de refus 403), le mur NFI+ tout de suite', () => {
    Object.assign(etat, { isSignedIn: true, userRole: 'reader', profile: { subscription_status: 'inactive', subscription_end: null } });
    expect(afficher()).toEqual({ cle: null, mur: true });
  });

  it('membre dont l’accès est échu, avant la tâche de nuit qui retire le rôle : aucune demande, le mur', () => {
    Object.assign(etat, { isSignedIn: true, userRole: 'premium', profile: { subscription_status: 'active', subscription_end: HIER } });
    expect(afficher()).toEqual({ cle: null, mur: true });
  });

  it('membre NFI+ dont l’accès court : la demande part, sans mur pendant l’attente', () => {
    Object.assign(etat, { isSignedIn: true, userRole: 'premium', profile: { subscription_status: 'active', subscription_end: DEMAIN } });
    expect(afficher()).toEqual({ cle: ADRESSE, mur: false });
  });

  it('administration après le code à six chiffres (aal2) : la demande part', () => {
    Object.assign(etat, { isSignedIn: true, userRole: 'admin', profile: { subscription_status: 'inactive', subscription_end: null }, session: { access_token: jeton('aal2') } });
    expect(afficher()).toEqual({ cle: ADRESSE, mur: false });
  });

  it('administration sans le code (aal1) : aucune demande, le serveur la refuserait ; le mur', () => {
    Object.assign(etat, { isSignedIn: true, userRole: 'admin', profile: { subscription_status: 'inactive', subscription_end: null }, session: { access_token: jeton('aal1') } });
    expect(afficher()).toEqual({ cle: null, mur: true });
  });

  it('administration au jeton illisible : la demande part, le serveur tranche', () => {
    Object.assign(etat, { isSignedIn: true, userRole: 'admin', profile: { subscription_status: 'inactive', subscription_end: null }, session: { access_token: 'illisible' } });
    expect(afficher()).toEqual({ cle: ADRESSE, mur: false });
  });

  it('profil illisible après plusieurs essais : la demande part, le serveur tranche', () => {
    Object.assign(etat, { isSignedIn: true, userRole: null, profile: null, profilEnEchec: true });
    expect(afficher()).toEqual({ cle: ADRESSE, mur: false });
  });

  it('profil en cours de lecture : rien ne part encore, et pas de mur en attendant', () => {
    Object.assign(etat, { isSignedIn: true, isLoading: true, userRole: null, profile: null });
    expect(afficher()).toEqual({ cle: null, mur: false });
  });
});
