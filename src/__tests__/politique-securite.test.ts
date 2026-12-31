import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
// Le compilateur de motifs de Next.js lui-même, celui qui écrit les règles
// d'en-têtes de next.config.js dans routes-manifest.json (lu par Vercel).
import { buildCustomRoute } from 'next/dist/lib/build-custom-route';
import {
  MOTIF_HORS_SECTIONS_A_NONCE,
  PAGES_A_NONCE,
  SECTIONS_A_NONCE,
  cspAvecNonce,
  cspStatique,
  estPageANonce,
  estSectionANonce,
} from '@/lib/politique-securite';

const RACINE_APP = join(process.cwd(), 'src', 'app');

/** Directives d'une politique, par nom. */
function directives(politique: string): Map<string, string> {
  return new Map(
    politique.split(';').map((d) => {
      const [nom = '', ...valeurs] = d.trim().split(/\s+/);
      return [nom, valeurs.join(' ')] as const;
    }),
  );
}

/** Tous les dossiers de src/app, avec l'adresse qu'ils servent (groupes de routes retirés). */
function dossiersEtAdresses(): { dossier: string; adresse: string }[] {
  const resultat: { dossier: string; adresse: string }[] = [];
  const parcourir = (dossier: string) => {
    const segments = relative(RACINE_APP, dossier).split(sep).filter(Boolean);
    const adresse = `/${segments.filter((s) => !s.startsWith('(')).join('/')}`;
    resultat.push({ dossier, adresse });
    for (const nom of readdirSync(dossier)) {
      const chemin = join(dossier, nom);
      if (statSync(chemin).isDirectory()) parcourir(chemin);
    }
  };
  parcourir(RACINE_APP);
  return resultat;
}

describe('sections calculées à chaque visite, avec nonce', () => {
  it('reconnaît les sections sensibles et leurs sous-pages, pas les voisines', () => {
    for (const chemin of [
      '/admin', '/admin/contenu', '/compte', '/compte/factures', '/compte/preferences-newsletter',
      '/paiement', '/connexion', '/connexion/verification', '/connexion/nouveau-mot-de-passe',
      '/inscription', '/inscription/bienvenue', '/auth/confirm', '/newsletter/desabonnement',
    ]) {
      expect(estSectionANonce(chemin), chemin).toBe(true);
    }
    for (const chemin of [
      '/', '/attente', '/cgu', '/articles', '/articles/un-article', '/comptes', '/administration',
      '/paiements', '/newsletter', '/plus/tarifs', '/simulateurs/emprunt', '/api/track',
    ]) {
      expect(estSectionANonce(chemin), chemin).toBe(false);
    }
  });

  it('force le calcul à chaque visite sur chaque section qui a des pages', () => {
    const dossiers = dossiersEtAdresses();
    for (const section of SECTIONS_A_NONCE) {
      const racines = dossiers.filter((d) => d.adresse === section);
      expect(racines.length, `dossier de ${section}`).toBeGreaterThan(0);
      const pages = dossiers.filter(
        (d) => estSectionANonce(d.adresse) && d.adresse.startsWith(section) && existsSync(join(d.dossier, 'page.tsx')),
      );
      if (pages.length === 0) continue; // /auth : uniquement des routes de retour, sans page.
      for (const { dossier } of racines) {
        const layout = join(dossier, 'layout.tsx');
        expect(existsSync(layout), `${relative(process.cwd(), layout)} manquant`).toBe(true);
        expect(readFileSync(layout, 'utf8'), relative(process.cwd(), layout)).toMatch(
          /^export const dynamic = 'force-dynamic';$/m,
        );
      }
    }
  });

  it('connaît chaque page de ces sections, et elles seules', () => {
    const pages = dossiersEtAdresses().filter((d) => estSectionANonce(d.adresse) && existsSync(join(d.dossier, 'page.tsx')));
    // Une page ajoutée, renommée ou retirée : mettre PAGES_A_NONCE à jour (src/lib/politique-securite.js).
    expect([...PAGES_A_NONCE].sort()).toEqual([...new Set(pages.map((d) => d.adresse))].sort());
    for (const page of PAGES_A_NONCE) expect(estPageANonce(page.replace(/\[[^\]]+\]/g, 'abc-123')), page).toBe(true);
    for (const inconnue of ['/compte/xyz', '/compte/factures/xyz', '/connexion/xyz', '/paiement/xyz', '/admin/xyz', '/admin/newsletter/abc/xyz', '/auth/xyz', '/newsletter/desabonnement/xyz', '/comptes', '/']) {
      expect(estPageANonce(inconnue), inconnue).toBe(false);
    }
  });

  it('pose un nonce et strict-dynamic, sans unsafe-inline pour les scripts', () => {
    const scripts = directives(cspAvecNonce('abc123', false)).get('script-src') ?? '';
    expect(scripts).toContain("'nonce-abc123'");
    expect(scripts).toContain("'strict-dynamic'");
    expect(scripts).not.toContain("'unsafe-inline'");
  });
});

describe('politique fixe des pages publiques, gardées en cache', () => {
  it('n’a ni nonce ni strict-dynamic, et nomme chaque source extérieure de script', () => {
    const scripts = directives(cspStatique(false)).get('script-src') ?? '';
    expect(scripts).not.toMatch(/nonce-/);
    expect(scripts).not.toContain("'strict-dynamic'");
    expect(scripts).not.toContain("'unsafe-eval'");
    expect(scripts.split(' ')).toEqual(
      expect.arrayContaining(["'self'", "'unsafe-inline'", 'https://challenges.cloudflare.com', 'https://*.posthog.com']),
    );
  });

  it('ne diffère de la politique à nonce que par les scripts', () => {
    for (const dev of [false, true]) {
      const fixe = directives(cspStatique(dev));
      const avecNonce = directives(cspAvecNonce('abc123', dev));
      fixe.delete('script-src');
      avecNonce.delete('script-src');
      expect(fixe).toEqual(avecNonce);
    }
    const fixe = directives(cspStatique(false));
    expect(fixe.get('object-src')).toBe("'none'");
    expect(fixe.get('frame-ancestors')).toBe("'none'");
    expect(fixe.get('base-uri')).toBe("'self'");
    expect(fixe.has('upgrade-insecure-requests')).toBe(true);
  });

  it('s’applique, dans next.config.js, à toutes les adresses sauf les sections sensibles', () => {
    const { regex } = buildCustomRoute('header', { source: MOTIF_HORS_SECTIONS_A_NONCE, headers: [] });
    const motif = new RegExp(regex);
    for (const chemin of [
      '/', '/attente', '/cgu', '/articles/un-article', '/plus/tarifs', '/simulateurs/emprunt',
      '/comptes', '/administration', '/paiements', '/newsletter', '/connexions', '/api/track', '/robots.txt',
    ]) {
      expect(motif.test(chemin), chemin).toBe(true);
    }
    for (const chemin of [
      '/admin', '/admin/contenu', '/compte', '/compte/factures', '/paiement', '/connexion',
      '/connexion/verification', '/inscription', '/auth/confirm', '/newsletter/desabonnement',
    ]) {
      expect(motif.test(chemin), chemin).toBe(false);
    }
  });
});

describe('pages publiques gardées en cache', () => {
  // Lire les en-têtes ou les cookies de la visite oblige Next.js à calculer la
  // page à chaque visite. Aucune exception depuis le 12/12/2026 : la page des
  // simulateurs ne lit plus le nonce (accord du propriétaire pour cette tâche).
  const EXCEPTIONS = new Set<string>();

  it('ne lisent ni en-têtes ni cookies de la visite', () => {
    const fautifs: string[] = [];
    for (const { dossier, adresse } of dossiersEtAdresses()) {
      if (adresse.startsWith('/api') || estSectionANonce(adresse)) continue;
      for (const nom of ['page.tsx', 'layout.tsx']) {
        const fichier = join(dossier, nom);
        if (!existsSync(fichier)) continue;
        const rel = relative(process.cwd(), fichier).split(sep).join('/');
        if (EXCEPTIONS.has(rel)) continue;
        const source = readFileSync(fichier, 'utf8');
        if (/from 'next\/headers'|isAdminViewer|createServerSupabaseClient|lib\/viewer/.test(source)) fautifs.push(rel);
      }
    }
    expect(fautifs).toEqual([]);
  });
});
