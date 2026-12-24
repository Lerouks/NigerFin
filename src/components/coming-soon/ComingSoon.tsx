import { WaitlistForm } from './WaitlistForm';
import { Reseaux } from './Reseaux';
import styles from './attente.module.css';

/**
 * Page d'attente du pré-lancement, version « le fleuve » (maquette A, choisie
 * par le propriétaire le 05/12/2026, à la place de « l'atlas » du 26/11), mise en page
 * « le diptyque », choisie le même jour.
 *
 * - En haut, NFI REPORT et son slogan, comme le nom et la devise d'un journal.
 * - La photo du fleuve Niger à Niamey, entière, la phrase sur l'eau, puis
 *   l'inscription, et en bas les réseaux et la mention.
 * - Sur un écran large (ordinateur), le texte à gauche et la photo à droite ;
 *   sur téléphone et tablette, tout l'un sous l'autre.
 * - Une seule page : tout tient dans l'écran, sans défiler, de l'iPhone SE à
 *   l'écran 2560 (attente.module.css, sans script).
 * - Aucune ligne ne finit par un point (choix du propriétaire du 05/12/2026).
 * - Pas de crédit sous la photo : il est dans la politique de confidentialité,
 *   où mène le lien de la page (choix du propriétaire).
 */
export function ComingSoon() {
  return (
    <main className={styles.page}>
      <header className={styles.entete}>
        <h1 className={styles.tete}>NFI&nbsp;REPORT</h1>
        <p className={styles.slogan}>La connaissance, votre meilleur&nbsp;capital</p>
      </header>

      <div className={styles.zone}>
        <figure className={styles.affiche}>
          {/* eslint-disable-next-line @next/next/no-img-element -- trois tailles déjà prêtes dans public/attente : rien à optimiser à la volée. */}
          <img
            className={styles.photo}
            src="/attente/fleuve-1400.webp"
            srcSet="/attente/fleuve-800.webp 800w, /attente/fleuve-1400.webp 1400w, /attente/fleuve-2400.webp 2400w"
            sizes="(min-width: 768px) 70vw, 100vw"
            width={2400}
            height={1800}
            alt="Le fleuve Niger à Niamey au coucher du soleil, en noir et blanc"
            fetchPriority="high"
          />
          <p className={styles.lede}>
            <span className={styles.nw}>On vous explique l’économie</span>{' '}
            <span className={styles.nw}>et la finance du Niger</span>
          </p>
        </figure>
      </div>

      <section className={styles.milieu}>
        <div className={styles.bas}>
          <p className={styles.annonce}>Le site ouvre bientôt</p>
          <WaitlistForm />
        </div>
      </section>

      <footer className={styles.pied}>
        <Reseaux />
        {/* La page recueille une adresse : qui la donne doit pouvoir lire qui la
            recueille. Ces pages restent ouvertes en pré-lancement. */}
        <div className={styles.legal}>
          <p className={styles.mention}>
            <span className={styles.nw}>Votre adresse ne sert</span>{' '}
            <span className={styles.nw}>qu’à vous prévenir de l’ouverture</span>
          </p>
          <a href="/confidentialite" className={styles.confid}>
            Politique de confidentialité
          </a>
        </div>
      </footer>
    </main>
  );
}
