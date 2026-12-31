import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * L'écriture des simulateurs (31/12/2026, accord du propriétaire pour
 * l'affichage seulement) : apostrophe courbe, guillemets français, espace fine
 * insécable avant « % ». Les conseils du budget et les phrases du salaire
 * s'affichent tels quels, sans typographieFr : c'est le texte du code qui compte.
 */
const RACINE = path.resolve(__dirname, '../..');
const FINE = '\u202f';
/** Mise en page : « width: 100% » n'est pas un texte. */
const HORS_TEXTE = new Set(['className', 'style', 'width', 'height', 'left', 'offset', 'd', 'viewBox', 'id', 'href', 'key']);

const fichiers = ['src/components/tools', 'src/app/simulateurs'].flatMap((dossier) =>
  readdirSync(path.join(RACINE, dossier), { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => path.join(dossier, f)),
);
// Les textes d'Indices économiques, le seul simulateur à lire les siens ailleurs.
fichiers.push('src/data/ins-indicators.ts');

/** Ce qu'affiche une valeur : l'espace fine telle quelle, un chiffre pour tout calcul. */
function valeur(e: ts.Expression | undefined): string {
  if (!e) return '';
  if (ts.isStringLiteralLike(e)) return e.text;
  return e.getText() === 'ESPACE_FINE' ? FINE : '0';
}

function textes(source: string): string[] {
  const src = ts.createSourceFile('x.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const trouves: string[] = [];
  const voir = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n) || ts.isLiteralTypeNode(n)) return;
    if ((ts.isJsxAttribute(n) || ts.isPropertyAssignment(n)) && HORS_TEXTE.has(n.name.getText())) return;
    if (ts.isStringLiteralLike(n)) trouves.push(n.text);
    else if (ts.isTemplateExpression(n)) {
      trouves.push(n.head.text + n.templateSpans.map((s) => valeur(s.expression) + s.literal.text).join(''));
    } else if (ts.isJsxElement(n) || ts.isJsxFragment(n)) {
      trouves.push(n.children.map((c) => (ts.isJsxText(c) ? c.text : ts.isJsxExpression(c) ? valeur(c.expression) : ' ')).join(''));
    }
    ts.forEachChild(n, voir);
  };
  voir(src);
  return trouves;
}

const DEFAUTS: [string, RegExp][] = [
  ['apostrophe droite', /[\p{L}\d]('|&apos;|&#39;)[\p{L}\d]/u],
  ['guillemets droits', /(^|[\s(])("|&quot;)[^"]+("|&quot;)/u],
  ['« % » collé', /\d%/],
];

describe('écriture des simulateurs', () => {
  it('trouve bien les six simulateurs', () => {
    expect(fichiers.filter((f) => /(SimulateurEmprunt|InteretSimple|InteretCompose|SimulateurSalaire|IndicesEconomiques|BudgetFamilial)\.tsx$/.test(f))).toHaveLength(6);
  });

  it('reconnaît les trois défauts, et laisse passer l’écriture juste', () => {
    const lus = textes('const a = [`plus de 30% du brut`, `taux de ${x}%`, "l\'État", \'Le poste "autres"\', `10${ESPACE_FINE}%`, "l’État"]; const s = { width: `${p}%` };');
    const nommes = lus.map((t) => DEFAUTS.find(([, motif]) => motif.test(t))?.[0] ?? null).filter(Boolean);
    expect(nommes).toEqual(['« % » collé', '« % » collé', 'apostrophe droite', 'guillemets droits']);
  });

  it.each(DEFAUTS)('aucun texte affiché ne porte : %s', (_, motif) => {
    const fautifs = fichiers.flatMap((f) =>
      textes(readFileSync(path.join(RACINE, f), 'utf8')).filter((t) => motif.test(t)).map((t) => `${path.basename(f)} : ${t.trim().slice(0, 90)}`),
    );
    expect(fautifs).toEqual([]);
  });
});
