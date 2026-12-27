import type { ReactNode } from 'react';
import Image from 'next/image';
import styles from './iphone.module.css';

/**
 * Le téléphone des pages NFI+, du mur des simulateurs et de la fenêtre du
 * Relevé NFI : un seul dessin, à l'échelle de la largeur donnée par `className`.
 * L'écran est une capture du site (`EcranDuSite`) ou une page dessinée
 * (`TelephoneSite`). Le haut d'une capture reste vide : l'heure et l'îlot s'y posent.
 */
export function Iphone({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className={`${styles.place} ${className}`}>
      <div className={styles.coque}>
        <div className={styles.bord}>
          <div className={styles.ecran}>
            {children}
            <span className={styles.ilot} />
            <span className={styles.etat} aria-hidden="true">
              9:41
              <svg viewBox="0 0 78 13" fill="currentColor">
                <rect x="0" y="9" width="3" height="4" rx="1" />
                <rect x="5" y="6.5" width="3" height="6.5" rx="1" />
                <rect x="10" y="4" width="3" height="9" rx="1" />
                <rect x="15" y="1" width="3" height="12" rx="1" />
                <path d="M30 4.6a10 10 0 0 1 13 0l-1.4 1.5a8 8 0 0 0-10.2 0zM32.6 7.4a6 6 0 0 1 7.8 0L39 8.9a4 4 0 0 0-5 0zM35.3 10.2a2 2 0 0 1 2.4 0l-1.2 1.4z" />
                <rect x="52.5" y="1" width="21" height="11" rx="3.3" fill="none" stroke="currentColor" strokeOpacity="0.4" />
                <rect x="54" y="2.5" width="18" height="8" rx="2" />
                <rect x="75.5" y="4.5" width="1.5" height="4" rx="0.75" fillOpacity="0.4" />
              </svg>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Une capture du site, prise à la largeur d'un iPhone, qui remplit l'écran du téléphone. */
export function EcranDuSite({ src, alt, sizes, priority = false }: { src: string; alt: string; sizes: string; priority?: boolean }) {
  return <Image src={src} alt={alt} fill quality={85} priority={priority} sizes={sizes} className="object-cover object-top" />;
}
