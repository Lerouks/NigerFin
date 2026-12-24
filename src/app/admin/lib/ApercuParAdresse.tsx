'use client';

import { useEffect, useRef, useState } from 'react';

type Etat = { adresse: string; html?: string; erreur?: string };

/**
 * Le mail que rend une adresse de l'admin (aperçu d'un numéro du Relevé NFI), affiché
 * dans un cadre par son contenu (srcDoc) et non par son adresse : la politique de
 * sécurité du site refuse qu'une de ses pages s'affiche dans un cadre (frame-src
 * sans 'self', X-Frame-Options DENY), et l'aperçu restait blanc (24/12/2026).
 * Cadre sans scripts, comme l'aperçu en direct de l'éditeur.
 *
 * Dans une boîte plus étroite que largeurMin, le mail est rendu à cette largeur puis
 * réduit à celle de la boîte, comme l'aperçu en direct : rien n'en est coupé sur
 * téléphone. Réduction par transform : Safari n'applique pas « zoom » au contenu d'un cadre.
 */
export function ApercuParAdresse({
  adresse,
  titre,
  largeurMin,
  hauteur,
  className = '',
}: {
  adresse: string;
  titre: string;
  largeurMin: number;
  hauteur: string;
  className?: string;
}) {
  const [etat, setEtat] = useState<Etat | null>(null);
  const boite = useRef<HTMLDivElement>(null);
  const [echelle, setEchelle] = useState(1);
  const courant = etat?.adresse === adresse ? etat : null;

  useEffect(() => {
    let actif = true;
    fetch(adresse, { cache: 'no-store' })
      .then(async (reponse) => {
        if (!reponse.ok) throw new Error(String(reponse.status));
        return reponse.text();
      })
      .then((html) => {
        if (actif) setEtat({ adresse, html });
      })
      .catch(() => {
        if (actif) setEtat({ adresse, erreur: 'L’aperçu n’a pas pu être chargé. Réessayez dans un instant.' });
      });
    return () => {
      actif = false;
    };
  }, [adresse]);

  useEffect(() => {
    const el = boite.current;
    if (!el) return;
    const mesurer = () => setEchelle(el.clientWidth ? Math.min(1, el.clientWidth / largeurMin) : 1);
    mesurer();
    const suivi = new ResizeObserver(mesurer);
    suivi.observe(el);
    return () => suivi.disconnect();
  }, [largeurMin]);

  return (
    <div ref={boite} className={`w-full overflow-hidden ${className}`} style={{ height: hauteur }}>
      {courant?.html !== undefined ? (
        <iframe
          srcDoc={courant.html}
          title={titre}
          sandbox="allow-same-origin"
          className="block border-0"
          style={
            echelle < 1
              ? { width: largeurMin, height: `calc(100% / ${echelle})`, transform: `scale(${echelle})`, transformOrigin: 'top left' }
              : { width: '100%', height: '100%' }
          }
        />
      ) : (
        <p
          role={courant ? 'alert' : 'status'}
          className={`flex h-full items-center justify-center px-6 text-center text-[13px] ${courant ? 'text-red-700' : 'text-gray-500'}`}
        >
          {courant ? courant.erreur : 'Chargement de l’aperçu…'}
        </p>
      )}
    </div>
  );
}
