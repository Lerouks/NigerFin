import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { partagerEnCours } from '@/lib/partager-en-cours';

/**
 * Le profil d'un compte connecté se lisait deux fois à chaque page vue
 * (getSession() au chargement et l'événement INITIAL_SESSION, en même temps) :
 * deux appels au serveur pour une seule réponse. Depuis le 24/12/2026, les
 * lectures lancées ensemble n'en font qu'une.
 */

function attente<T>() {
  let tenir!: (v: T) => void;
  let rompre!: (e: unknown) => void;
  const promesse = new Promise<T>((oui, non) => { tenir = oui; rompre = non; });
  return { promesse, tenir, rompre };
}

describe('partagerEnCours', () => {
  it('deux appels lancés ensemble : une seule exécution, la même réponse pour les deux', async () => {
    let executions = 0;
    const a = attente<string>();
    const lire = partagerEnCours(() => { executions++; return a.promesse; });
    const premier = lire();
    const second = lire();
    expect(executions).toBe(1);
    a.tenir('profil');
    expect(await Promise.all([premier, second])).toEqual(['profil', 'profil']);
  });

  it('une fois la lecture finie, l’appel suivant relance', async () => {
    let executions = 0;
    const lire = partagerEnCours(async () => ++executions);
    expect(await lire()).toBe(1);
    expect(await lire()).toBe(2);
  });

  it('une lecture en échec ne bloque pas la suivante', async () => {
    let executions = 0;
    const a = attente<string>();
    const lire = partagerEnCours(() => (++executions === 1 ? a.promesse : Promise.resolve('reprise')));
    const echec = lire();
    a.rompre(new Error('panne'));
    await expect(echec).rejects.toThrow('panne');
    expect(await lire()).toBe('reprise');
    expect(executions).toBe(2);
  });
});

describe('le contexte de connexion', () => {
  const source = readFileSync('src/lib/auth-context.tsx', 'utf8');

  it('lit le profil par une lecture partagée, et relit à neuf sur demande', () => {
    expect(source).toContain('const fetchProfile = useMemo(() => partagerEnCours(lireLeProfil), [lireLeProfil]);');
    expect(source).toMatch(/const refreshProfile = useCallback\(async \(\) => \{\s*await lireLeProfil\(\);/);
  });
});
