import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { partagerEnCours } from '@/lib/partager-en-cours';

/**
 * Le profil d'un compte connecté se lisait deux fois à chaque page vue
 * (getSession() au chargement et l'événement INITIAL_SESSION, en même temps) :
 * deux appels au serveur pour une seule réponse. Depuis le 24/12/2026, les
 * lectures lancées ensemble pour le même compte n'en font qu'une, et une
 * lecture partie pour un autre compte n'est jamais reprise ni gardée.
 */

function attente<T>() {
  let tenir!: (v: T) => void;
  let rompre!: (e: unknown) => void;
  const promesse = new Promise<T>((oui, non) => { tenir = oui; rompre = non; });
  return { promesse, tenir, rompre };
}

describe('partagerEnCours', () => {
  it('deux appels lancés ensemble pour le même compte : une seule exécution, la même réponse', async () => {
    const cles: string[] = [];
    const a = attente<string>();
    const lire = partagerEnCours((cle) => { cles.push(cle); return a.promesse; });
    const premier = lire('compte-a');
    const second = lire('compte-a');
    expect(cles).toEqual(['compte-a']);
    a.tenir('profil A');
    expect(await Promise.all([premier, second])).toEqual(['profil A', 'profil A']);
  });

  it('un autre compte pendant la lecture : sa propre exécution, jamais celle du compte d’avant', async () => {
    const cles: string[] = [];
    const a = attente<string>();
    const lire = partagerEnCours((cle) => { cles.push(cle); return cle === 'compte-a' ? a.promesse : Promise.resolve('profil B'); });
    const pourA = lire('compte-a');
    expect(await lire('compte-b')).toBe('profil B');
    expect(cles).toEqual(['compte-a', 'compte-b']);
    a.tenir('profil A');
    expect(await pourA).toBe('profil A');
    // La lecture de A, finie après celle de B, n'efface pas l'état : le compte suivant relance.
    await lire('compte-b');
    expect(cles).toEqual(['compte-a', 'compte-b', 'compte-b']);
  });

  it('une fois la lecture finie, l’appel suivant relance', async () => {
    let executions = 0;
    const lire = partagerEnCours(async () => ++executions);
    expect(await lire('compte-a')).toBe(1);
    expect(await lire('compte-a')).toBe(2);
  });

  it('une lecture en échec ne bloque pas la suivante', async () => {
    let executions = 0;
    const a = attente<string>();
    const lire = partagerEnCours(() => (++executions === 1 ? a.promesse : Promise.resolve('reprise')));
    const echec = lire('compte-a');
    a.rompre(new Error('panne'));
    await expect(echec).rejects.toThrow('panne');
    expect(await lire('compte-a')).toBe('reprise');
    expect(executions).toBe(2);
  });
});

describe('le contexte de connexion', () => {
  const source = readFileSync('src/lib/auth-context.tsx', 'utf8');

  it('lit le profil par une lecture partagée par compte, et relit à neuf sur demande', () => {
    expect(source).toContain('const fetchProfile = useMemo(() => partagerEnCours(lireLeProfil), [lireLeProfil]);');
    expect(source).toContain('await fetchProfile(session.user.id);');
    expect(source).toContain('void fetchProfile(session.user.id).finally(() => setIsLoading(false));');
    expect(source).toMatch(/const refreshProfile = useCallback\(async \(\) => \{\s*if \(compteOuvert\.current\) await lireLeProfil\(compteOuvert\.current\);/);
  });

  it('une réponse arrivée pour un autre compte que celui ouvert est jetée', () => {
    expect(source).toContain("if (!toujoursOuvert() || (typeof lu?.id === 'string' && lu.id !== attendu)) return;");
    expect(source).toContain('if (toujoursOuvert()) setProfile(null);');
    expect(source).toContain('if (toujoursOuvert()) setProfilEnEchec(true);');
    // Le compte ouvert suit chaque changement de session, déconnexions comprises.
    expect(source.match(/compteOuvert\.current = session\?\.user\?\.id \?\? null;/g)).toHaveLength(2);
    expect(source.match(/compteOuvert\.current = null;/g)).toHaveLength(2);
  });
});
