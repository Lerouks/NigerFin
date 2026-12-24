import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// Le dépôt est public : aucun nom de personne dans ses fichiers, commentaires
// compris (23/12/2026). Le prénom du propriétaire apparaissait à 309 endroits,
// surtout dans des commentaires (« décision de … ») : il y est remplacé par
// « le propriétaire », et les essais prennent un prénom fictif.
//
// La zone des simulateurs n'est pas contrôlée : elle ne se modifie pas sans
// l'accord du propriétaire, même pour un commentaire. Ses occurrences sont
// listées à part, pour qu'il décide.
//
// Le nom est assemblé ici, pour que ce fichier ne le contienne pas lui-même.
const NOM = ['Ra', 'ouf'].join('');
const ZONE_DES_SIMULATEURS = ['src/components/tools/', 'src/app/simulateurs/[slug]/', 'src/app/api/tools/pdf-create/'];

function occurrences(): string[] {
  let sortie = '';
  try {
    // -I : fichiers binaires ignorés ; -i : toutes les casses.
    sortie = execFileSync('git', ['grep', '--untracked', '-n', '-I', '-i', '-w', NOM], { encoding: 'utf-8' });
  } catch (erreur) {
    // git grep rend le code 1 quand il ne trouve rien.
    if ((erreur as { status?: number }).status === 1) return [];
    throw erreur;
  }
  return sortie.split('\n').filter((ligne) => ligne && !ZONE_DES_SIMULATEURS.some((zone) => ligne.startsWith(zone)));
}

describe('dépôt public', () => {
  it('ne contient le prénom du propriétaire nulle part hors de la zone des simulateurs', () => {
    expect(occurrences()).toEqual([]);
  });
});
