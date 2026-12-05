import { NextResponse } from 'next/server';
import { getCoursDuJour } from '@/lib/cours-du-jour';

/**
 * Les cours du jour, pour l'encadré de l'accueil et des articles (25/11/2026).
 * Ce sont exactement les chiffres de la page Finance : un seul circuit, une
 * seule source par cours, plus jamais deux prix du Brent sur deux pages.
 * Pendant le pré-lancement, la porte du site répond 404 à un visiteur.
 */
/**
 * Calculée à la demande, jamais pendant la construction du site. Préparée
 * d'avance (revalidate), elle faisait attendre chaque mise en ligne sur les
 * sources externes : le 05/12/2026, l'une d'elles n'a pas répondu à temps et
 * la construction a échoué trois fois de suite (plus de 60 s). Les chiffres
 * restent ceux de getCoursDuJour, déjà gardés une heure en cache source par
 * source, et la réponse reste en cache dix minutes chez Vercel (s-maxage).
 */
export const dynamic = 'force-dynamic';

export async function GET() {
  const cours = await getCoursDuJour();
  return NextResponse.json(
    {
      cours: cours.map(({ cle, libelle, valeur, unite, decimales, date, variation, mention }) => ({
        cle,
        libelle,
        valeur,
        unite,
        decimales,
        date,
        variation,
        mention: mention ?? null,
      })),
    },
    { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600' } },
  );
}
