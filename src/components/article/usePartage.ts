'use client';

import { useEffect, useRef, useState } from 'react';

/** Copie un texte, avec l'ancienne méthode quand le presse-papiers moderne manque. */
async function copierTexte(texte: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    // Navigateur intégré ou page non sécurisée : on tente l'ancienne méthode.
  }
  try {
    const zone = document.createElement('textarea');
    zone.value = texte;
    zone.setAttribute('readonly', '');
    zone.style.position = 'fixed';
    zone.style.opacity = '0';
    document.body.appendChild(zone);
    zone.select();
    const ok = document.execCommand('copy');
    zone.remove();
    return ok;
  } catch {
    return false;
  }
}

/**
 * Partage d'un article, le même en haut et en bas de la page. `copie` reste vrai
 * deux secondes après une copie réussie, le temps de dire « Lien copié ».
 */
export function usePartage(titre: string, url: string) {
  const [copie, setCopie] = useState(false);
  const minuterie = useRef(0);
  useEffect(() => () => window.clearTimeout(minuterie.current), []);

  // « Lien copié » seulement si le lien l'est vraiment ; sinon on le montre
  // pour que le lecteur le copie lui-même.
  const copier = async () => {
    if (await copierTexte(url)) {
      setCopie(true);
      window.clearTimeout(minuterie.current);
      minuterie.current = window.setTimeout(() => setCopie(false), 2000);
    } else {
      window.prompt('Copiez le lien de l’article :', url);
    }
  };

  /** Le menu de partage de l'appareil, ou la copie du lien là où il n'existe pas. */
  const partager = async () => {
    if (typeof navigator.share !== 'function') return copier();
    try {
      await navigator.share({ title: titre, url });
    } catch (erreur) {
      if ((erreur as Error)?.name !== 'AbortError') await copier();
    }
  };

  return { copie, copier, partager };
}
