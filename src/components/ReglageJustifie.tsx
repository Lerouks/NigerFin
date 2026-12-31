'use client';

/**
 * Règle les fins de ligne des blocs qu'il contient sur le rendu réel : textes
 * justifiés (data-justifie) et intertitres (data-titre). Voir
 * src/lib/justifie/regleur.ts. Sur téléphone (--cesure: 1 dans
 * TexteJustifie.module.css), le texte justifié est coupé d'un coup, césure
 * comprise, par src/lib/justifie/paragraphes.ts (27/12/2026).
 *
 * Le travail est découpé en tranches de quelques millisecondes, un bloc après
 * l'autre, pour ne jamais bloquer le défilement ni un toucher (une page légale
 * entière demande de 3 à 41 ms dans Chrome, de 16 à 114 ms dans le moteur de
 * Safari, mesuré le 08/12/2026). Recalculé quand la largeur change, et une
 * fois les vraies polices chargées si elles ne l'étaient pas encore, chaque
 * bloc repartant de son texte d'origine.
 */
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { justifier, rendre } from '@/lib/justifie/paragraphes';
import { reglerSansRisque } from '@/lib/justifie/sans-risque';
import { defaire, reglerBloc } from '@/lib/justifie/regleur';

const BLOCS = '[data-justifie], [data-titre]';
const TRANCHE_MS = 12;

/** Le texte d'origine du bloc, quel que soit le réglage qui l'a changé. */
function annuler(bloc: HTMLElement) {
  defaire(bloc);
  rendre(bloc);
}

function regler(bloc: HTMLElement) {
  annuler(bloc);
  if (bloc.hasAttribute('data-justifie') && getComputedStyle(bloc).getPropertyValue('--cesure').trim() === '1') {
    const bilan = justifier(bloc, { cesure: true, outilPermis: true, laisser: true });
    bloc.setAttribute('data-justification', bilan.repli ?? `${bilan.lignes} lignes, ${bilan.cesures} césures`);
  } else reglerBloc(bloc);
}

export function ReglageJustifie({ children, className }: { children: ReactNode; className?: string }) {
  const cadre = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const racine = cadre.current;
    if (!racine) return;
    // Numéro de la passe en cours : une passe plus récente (ou le démontage) arrête la précédente.
    let passe = 0;
    let attente = 0;
    let largeur = racine.clientWidth;

    const toutRegler = () => {
      const numero = (passe += 1);
      window.clearTimeout(attente);
      const blocs = [...racine.querySelectorAll<HTMLElement>(BLOCS)];
      let rang = 0;
      const tranche = () => {
        if (numero !== passe) return;
        const debut = performance.now();
        while (rang < blocs.length && performance.now() - debut < TRANCHE_MS) {
          const bloc = blocs[rang]!;
          rang += 1;
          reglerSansRisque(bloc, regler, annuler);
        }
        if (rang < blocs.length) attente = window.setTimeout(tranche, 0);
      };
      tranche();
    };
    const redimension = new ResizeObserver(() => {
      if (Math.abs(racine.clientWidth - largeur) > 1) {
        largeur = racine.clientWidth;
        window.clearTimeout(attente);
        attente = window.setTimeout(toutRegler, 150);
      }
    });

    toutRegler();
    // Les vraies polices changent la largeur des mots : on recommence une fois chargées.
    if (document.fonts?.status === 'loading') {
      void document.fonts.ready.then(() => {
        if (passe !== -1) toutRegler();
      });
    }
    redimension.observe(racine);
    return () => {
      passe = -1;
      window.clearTimeout(attente);
      redimension.disconnect();
    };
  }, []);

  return (
    <div ref={cadre} className={className}>
      {children}
    </div>
  );
}
