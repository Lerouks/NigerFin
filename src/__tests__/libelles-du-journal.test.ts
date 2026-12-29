import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ACTIONS_DU_JOURNAL, DETAILS_DU_JOURNAL, TYPES_DU_JOURNAL, actionDuJournal, ajouterLaSuite, detailsDuJournal, typeDuJournal } from '@/app/admin/lib/libelles-du-journal';
import { TABLES_CORBEILLE } from '@/lib/corbeille/libelles';

/**
 * Le journal du cockpit affiche chaque action sous un libellé en français. Le
 * 25/11/2026, cinq actions s'affichaient encore sous leur nom technique
 * (« email.transactional_edit »). Ce test lit tout le code et vérifie que chaque
 * action écrite dans le journal a son libellé.
 */

const SRC = fileURLToPath(new URL('..', import.meta.url));

/** Les actions et les types écrits en clair : logAuditEvent(qui, 'action', 'type', …), journaliser(…), et les insertions directes. */
function ecritParLeCode(): { actions: Map<string, string>; types: Map<string, string> } {
  const actions = new Map<string, string>();
  const types = new Map<string, string>();
  const fichiers = (readdirSync(SRC, { recursive: true }) as string[])
    .filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'));
  for (const fichier of fichiers) {
    const texte = readFileSync(join(SRC, fichier), 'utf8');
    for (const m of texte.matchAll(/(?:logAuditEvent|journaliser)\(\s*[^,()]+,\s*['"]([^'"]+)['"]/g)) if (m[1]) actions.set(m[1], fichier);
    for (const m of texte.matchAll(/(?:logAuditEvent|journaliser)\(\s*[^,()]+,\s*['"][^'"]+['"],\s*['"]([^'"]+)['"]/g)) if (m[1]) types.set(m[1], fichier);
    if (texte.includes("from('audit_log').insert")) {
      for (const m of texte.matchAll(/\baction:\s*['"]([a-z_.]+)['"]/g)) if (m[1]) actions.set(m[1], fichier);
      for (const m of texte.matchAll(/\bentity_type:\s*['"]([a-z_]+)['"]/g)) if (m[1]) types.set(m[1], fichier);
    }
  }
  return { actions, types };
}

describe('libellés du journal', () => {
  const { actions, types } = ecritParLeCode();

  it('la lecture du code trouve bien les actions, y compris la tâche de nuit et la corbeille', () => {
    expect(actions.size).toBeGreaterThan(20);
    for (const connue of ['subscription_expired', 'corbeille.mise', 'email.transactional_edit', 'password_changed', 'ipaymoney_payment_verified']) {
      expect(actions.has(connue), connue).toBe(true);
    }
  });

  it('chaque action écrite par le code a un libellé en français', () => {
    const sansLibelle = [...actions].filter(([action]) => !ACTIONS_DU_JOURNAL[action]).map(([action, fichier]) => `${action} (${fichier})`);
    expect(sansLibelle).toEqual([]);
  });

  it('chaque type écrit par le code, et chaque table de la corbeille, a un nom en français', () => {
    expect(types.size).toBeGreaterThan(8);
    const attendus = [...types.keys(), ...TABLES_CORBEILLE];
    expect(attendus.filter((type) => !TYPES_DU_JOURNAL[type])).toEqual([]);
    expect(typeDuJournal('newsletter_subscribers')).toBe('Abonnés au Relevé NFI');
    expect(typeDuJournal('type_inconnu')).toBe('type_inconnu');
  });

  it('une action inconnue reste lisible sous son nom technique', () => {
    expect(actionDuJournal('action.inconnue')).toEqual({ libelle: 'action.inconnue', couleur: 'bg-gray-100 text-gray-600' });
    expect(actionDuJournal('email.transactional_edit').libelle).toBe('Mail automatique modifié');
  });
});

/** Les informations écrites en clair dans les détails : logAuditEvent(qui, 'action', 'type', id, { cle: valeur, … }). */
function clesDesDetails(): Map<string, string> {
  const cles = new Map<string, string>();
  for (const fichier of (readdirSync(SRC, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'))) {
    const texte = readFileSync(join(SRC, fichier), 'utf8');
    for (const m of texte.matchAll(/(?:logAuditEvent|journaliser)\(\s*[^,()]+,\s*['"][^'"]+['"],/g)) {
      // Jusqu'à la parenthèse qui ferme l'appel, puis les clés de l'objet, à son premier niveau.
      let fin = m.index + m[0].length;
      for (let ouvertes = 1; ouvertes > 0 && fin < texte.length; fin += 1) ouvertes += '([{'.includes(texte[fin]!) ? 1 : ')]}'.includes(texte[fin]!) ? -1 : 0;
      const appel = texte.slice(m.index + m[0].length, fin - 1);
      const debut = appel.indexOf('{');
      if (debut < 0) continue;
      let niveau = 0;
      let morceau = '';
      for (const c of `${appel.slice(debut + 1, appel.lastIndexOf('}'))},`) {
        if ('([{'.includes(c)) niveau += 1;
        if (')]}'.includes(c)) niveau -= 1;
        if (c !== ',' || niveau > 0) {
          morceau += c;
          continue;
        }
        const cle = morceau.replace(/\/\/[^\n]*/g, '').trim().match(/^([A-Za-z_]+)\b/)?.[1];
        if (cle) cles.set(cle, fichier);
        morceau = '';
      }
    }
  }
  return cles;
}

describe('détails du journal', () => {
  it('chaque information écrite par le code a un nom en français', () => {
    const cles = clesDesDetails();
    expect(cles.size).toBeGreaterThan(30);
    for (const connue of ['newRole', 'titre', 'ipaymoney_ref', 'rowCount', 'nouvelleFin']) expect(cles.has(connue), connue).toBe(true);
    expect([...cles].filter(([cle]) => !(cle in DETAILS_DU_JOURNAL)).map(([cle, fichier]) => `${cle} (${fichier})`)).toEqual([]);
  });

  it('se lisent en français, sans code ni identifiant interne', () => {
    expect(detailsDuJournal({ newRole: 'premium' })).toBe('Nouveau rôle\u00a0: membre NFI+');
    expect(detailsDuJournal({ userName: 'Aïcha Moussa', tier: 'premium', duration: '1 mois', billingCycle: 'monthly', endDate: '2026-06-18T17:08:15.355Z' })).toBe(
      'Nom\u00a0: Aïcha Moussa · Accès\u00a0: NFI+ · Durée\u00a0: 1 mois · Fin\u00a0: 18 juin 2026',
    );
    expect(detailsDuJournal({ titre: 'Un article', idCorbeille: 'b5189b4a', dependants: {} })).toBe('Titre\u00a0: Un article');
    expect(detailsDuJournal({ titre: 'Un cours', dependants: { education_lessons: 3 } })).toBe('Titre\u00a0: Un cours · Avec\u00a0: 3\u00a0leçons');
    expect(detailsDuJournal({ subjectChanged: false, blocks: ['bouton', 'intro'] })).toBe('Objet modifié\u00a0: non · Textes modifiés\u00a0: bouton, intro');
  });

  it('gardent le nom technique d’une information inconnue, et restent vides sans détail', () => {
    expect(detailsDuJournal({ autre_chose: 3 })).toBe('autre_chose\u00a0: 3');
    expect(detailsDuJournal({})).toBe('');
    expect(detailsDuJournal(null)).toBe('');
  });
});

describe('ajouterLaSuite', () => {
  it('ajoute les actions plus anciennes après celles déjà affichées', () => {
    expect(ajouterLaSuite([{ id: 'a' }, { id: 'b' }], [{ id: 'c' }, { id: 'd' }]).map((l) => l.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('une action revenue parce que les pages ont glissé ne s’affiche qu’une fois', () => {
    expect(ajouterLaSuite([{ id: 'a' }, { id: 'b' }], [{ id: 'b' }, { id: 'c' }]).map((l) => l.id)).toEqual(['a', 'b', 'c']);
  });

  it('une page vide ne change rien', () => {
    expect(ajouterLaSuite([{ id: 'a' }], [])).toEqual([{ id: 'a' }]);
  });
});
