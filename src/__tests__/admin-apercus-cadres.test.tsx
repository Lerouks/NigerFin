import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { NigerMapAccent } from '@/emails/components/NigerMapAccent';
import { cspAvecNonce, cspStatique } from '@/lib/politique-securite';

/** Les fichiers .tsx d'un dossier et de ses sous-dossiers. */
function fichiersTsx(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiersTsx(chemin);
    return chemin.endsWith('.tsx') ? [chemin] : [];
  });
}

/** Les attributs de chaque cadre d'un fichier, jusqu'à sa fermeture. */
function cadres(texte: string): string[] {
  return texte
    .split('<iframe')
    .slice(1)
    .map((suite) => suite.slice(0, suite.search(/\/>|<\/iframe>/)));
}

describe('les aperçus du Relevé NFI dans l’admin', () => {
  it('aucun cadre ne charge une page du site par son adresse : la politique de sécurité le refuse', () => {
    // Pas de « self » dans frame-src (et X-Frame-Options DENY) : un cadre qui chargeait
    // une page du site restait blanc, l'aperçu de l'éditeur depuis mai 2026. Les aperçus
    // affichent le contenu du mail (srcDoc), comme l'aperçu en direct (24/12/2026).
    for (const politique of [cspStatique(false), cspAvecNonce('essai', false)]) {
      const frameSrc = politique.split(';').map((d) => d.trim()).find((d) => d.startsWith('frame-src')) ?? '';
      expect(frameSrc).not.toContain("'self'");
    }
    const fautifs = fichiersTsx(join(process.cwd(), 'src', 'app', 'admin')).filter((f) =>
      cadres(readFileSync(f, 'utf8')).some((attributs) => /\ssrc=/.test(attributs)),
    );
    expect(fautifs).toEqual([]);
  });

  it('le contour du Niger des mails a une hauteur valable, tirée de ses proportions', () => {
    // « auto » n'est pas une valeur permise de l'attribut height d'un dessin : le
    // navigateur l'écrivait en erreur à chaque aperçu de l'ancien modèle du mail.
    const html = renderToStaticMarkup(<NigerMapAccent width={150} />);
    expect(html).toContain('width="150" height="112"');
    expect(html).not.toContain('height="auto"');
    expect(renderToStaticMarkup(<NigerMapAccent width="100%" />)).not.toMatch(/<svg[^>]*\sheight=/);
  });
});
