'use client';

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import Link from 'next/link';
import { X } from 'lucide-react';
import { CarteMembre } from '@/components/nfi-plus/CarteMembre';
import { DeuxTons, Phrases } from '@/components/nfi-plus/elements';
import { PRIX_UN_MOIS, prixFr } from '@/components/nfi-plus/offre';
import { PhotoDuFleuve } from '@/components/nfi-plus/PhotoDuFleuve';
import { useReglages } from '@/components/nfi-plus/reglages';
import { useFenetreModale } from '@/hooks/useFenetreModale';
import { dejaVise, lireDepart } from '@/lib/apercu';
import { useAuth } from '@/lib/auth-context';
import type { ApercuArticle } from '@/lib/newsletter/apercu-telephone';
import { REGLAGES_D_ORIGINE } from '@/lib/nfi-plus/reglages';
import { NOM_NEWSLETTER } from '@/lib/newsletter/phrases';
import { souder } from '@/lib/soudure-lignes';
import { FormulaireNewsletterCourt } from './FormulaireNewsletterCourt';
import { TelephoneSite } from './TelephoneSite';
import { TitreNewsletter } from './TitreNewsletter';
import type { Proposition } from './proposition';
import {
  noterFermeture,
  noterFermetureEnApercu,
  noterVue,
  useAdresseDuCompte,
  useChoixCookiesFait,
  useProposition,
  useTexteLu,
} from './regles-affichage';
import { useSuivreLeClavier } from './useSuivreLeClavier';
import styles from './FenetreNewsletter.module.css';

/** Tablette et ordinateur : la fenêtre s'ouvre au milieu de l'écran (même seuil que son module CSS). */
const GRAND_ECRAN = '(min-width: 640px)';

function useGrandEcran(): boolean {
  return useSyncExternalStore(
    (prevenir) => {
      const regle = window.matchMedia(GRAND_ECRAN);
      regle.addEventListener('change', prevenir);
      return () => regle.removeEventListener('change', prevenir);
    },
    () => window.matchMedia(GRAND_ECRAN).matches,
    () => false,
  );
}

/**
 * La fenêtre qui s'ouvre à la fin d'un article gratuit (maquettes choisies par
 * le propriétaire le 27/12/2026, à la place de la fenêtre grisée du 07/12). Trois
 * images selon le lecteur, choisies dans `proposition.ts` : le fleuve la
 * première fois, le téléphone quand il revient, la carte de membre pour proposer
 * NFI+ à qui reçoit déjà Le Relevé NFI.
 *
 * Sur téléphone, une carte en bas : la page n'est ni grisée ni bloquée, et
 * l'adresse ne se demande qu'après « S'inscrire ». Sur ordinateur, la fenêtre
 * est au milieu, le champ déjà là, et un clic à côté la referme.
 *
 * L'administration règle ses mots, sa photo et son moment (« Fenêtres et murs »),
 * et la regarde avec les yeux d'un lecteur (src/lib/apercu.ts).
 */
export function FenetreNewsletter({
  repere,
  apercu,
}: {
  /** La fin du texte de l'article. */
  repere: RefObject<HTMLElement | null>;
  /** Les derniers articles publiés, pour l'écran du téléphone. */
  apercu: ApercuArticle[];
}) {
  const proposition = useProposition();
  const { apercu: vuComme } = useAuth();
  const cookies = useChoixCookiesFait();
  const grand = useGrandEcran();
  if (!proposition || !cookies) return null;
  // Un téléphone que l'on tourne passe d'une forme à l'autre sans rien perdre : ni l'adresse tapée, ni la fermeture.
  return <Fenetre key={vuComme} grand={grand} proposition={proposition} repere={repere} apercu={apercu} />;
}

type Etape = 'invitation' | 'adresse' | 'merci';

function Fenetre({
  grand,
  proposition,
  repere,
  apercu,
}: {
  grand: boolean;
  proposition: Proposition;
  repere: RefObject<HTMLElement | null>;
  apercu: ApercuArticle[];
}) {
  const carte = useRef<HTMLDivElement>(null);
  const champ = useRef<HTMLInputElement>(null);
  const [marge, setMarge] = useState<string | null>(null);
  const [imagePrete, setImagePrete] = useState(false);
  const [partie, setPartie] = useState(false);
  const [choisie, setEtape] = useState<Etape>('invitation');
  // Sur ordinateur, l'adresse se tape tout de suite ; sur téléphone, après « S'inscrire ».
  const etape: Etape = grand && choisie === 'invitation' ? 'adresse' : choisie;
  const [message, setMessage] = useState('');
  const reglages = useReglages();
  const { apercu: vuComme } = useAuth();
  const texteLu = useTexteLu(repere, marge, reglages.quand);
  const adresseDuCompte = useAdresseDuCompte();
  const ouverte = texteLu && imagePrete && !partie;
  const { clavier, ailleurs } = useSuivreLeClavier(carte, ouverte && !grand);
  const vue = ouverte && !ailleurs;
  const nfiPlus = proposition.offre === 'nfi-plus';
  const image = nfiPlus ? 'membre' : proposition.image;

  // La carte du téléphone se mesure avant d'arriver : elle attend que la fin du
  // texte soit remontée au-dessus d'elle, et ne cache donc jamais une ligne.
  useLayoutEffect(() => {
    if (grand) {
      setMarge('35%');
      return;
    }
    const element = carte.current;
    if (element) setMarge(`${element.offsetHeight + 40}px`);
  }, [grand]);

  // L'image se charge avant l'arrivée de la fenêtre : jamais un cadre vide qui se remplit.
  useEffect(() => {
    let annule = false;
    const images = [...(carte.current?.querySelectorAll('img') ?? [])];
    const auPlusTard = setTimeout(() => setImagePrete(true), 5000);
    void Promise.allSettled(images.map((i) => i.decode())).then(() => {
      if (!annule) setImagePrete(true);
    });
    return () => {
      annule = true;
      clearTimeout(auPlusTard);
    };
  }, []);

  useEffect(() => {
    if (ouverte && !vuComme) noterVue();
  }, [ouverte, vuComme]);

  // Ouverte depuis l'écran « Fenêtres et murs » : la page va droit à la fin du texte.
  useEffect(() => {
    const fin = repere.current;
    if (!vuComme || !imagePrete || !fin || lireDepart().viser !== 'fenetre') return;
    window.scrollTo({ top: window.scrollY + fin.getBoundingClientRect().top - window.innerHeight * 0.3 });
    dejaVise();
  }, [vuComme, imagePrete, repere]);

  const fermer = () => {
    if (vuComme) noterFermetureEnApercu();
    else if (etape !== 'merci') noterFermeture(proposition.offre);
    setPartie(true);
  };

  // Sur ordinateur, le focus entre dans la fenêtre (la fenêtre elle-même : elle
  // s'ouvre sans qu'on l'ait demandée), Tab y reste, Échap la ferme, et la page
  // ne défile plus derrière elle.
  useFenetreModale(carte, ouverte && grand, fermer, 'fenetre');
  useEffect(() => {
    if (!ouverte || !grand) return;
    // La barre de défilement s'en va : sa place reste, pour que la page ne bouge pas d'un pixel.
    const barre = window.innerWidth - document.documentElement.clientWidth;
    const racine = document.documentElement.style;
    const corps = document.body.style;
    const avant = [racine.overflow, corps.paddingRight] as const;
    racine.overflow = 'hidden';
    if (barre > 0) corps.paddingRight = `${barre}px`;
    return () => {
      [racine.overflow, corps.paddingRight] = avant;
    };
  }, [ouverte, grand]);

  const demanderLAdresse = () => {
    // La carte garde sa hauteur : l'image cède la place au champ, rien ne saute.
    const element = carte.current;
    if (element) element.style.minHeight = `${element.offsetHeight}px`;
    flushSync(() => setEtape('adresse'));
    // Dans le geste du lecteur, pour que le clavier s'ouvre. L'adresse du compte
    // déjà là, il reste fermé : le focus se pose sur la carte.
    (adresseDuCompte ? carte : champ).current?.focus({ preventScroll: true });
  };

  const remercier = (texte: string) => {
    setMessage(texte);
    setEtape('merci');
    setTimeout(() => setPartie(true), 5000);
  };

  return (
    <>
      {grand && <div className={styles.voile} data-vue={vue ? 'oui' : 'non'} onClick={vue ? fermer : undefined} aria-hidden="true" />}
      <div
        ref={carte}
        tabIndex={-1}
        role="dialog"
        aria-modal={grand || undefined}
        aria-labelledby="fenetre-article-titre"
        inert={!vue}
        className={styles.carte}
        data-vue={vue ? 'oui' : 'non'}
        data-image={image}
        data-etape={etape}
        data-clavier={clavier ? 'oui' : 'non'}
        onKeyDown={(e) => {
          if (!grand && e.key === 'Escape') fermer();
        }}
      >
        <div className={`${styles.vue} ${nfiPlus ? styles.noire : ''}`}>
          {image === 'fleuve' && <PhotoDuFleuve photo={reglages.photo} priority taillesLarge="(min-width: 440px) 416px, 100vw" taillesHaut="480px" className={styles.photo!} />}
          {image === 'telephone' && <TelephoneSite articles={apercu} className={styles.telephone!} />}
          {image === 'membre' && <CarteDuLecteur />}
        </div>
        <button type="button" onClick={fermer} aria-label="Fermer" className={styles.croix}>
          <X strokeWidth={1.75} aria-hidden="true" />
        </button>

        <div className={styles.mots}>
          {nfiPlus ? (
            <>
              <h2 id="fenetre-article-titre" className={`${styles.titre} ${styles.signature}`}>
                <DeuxTons haut="La connaissance," bas="votre meilleur capital." />
              </h2>
              <p className={styles.phrase}>{souder(`Dès ${prixFr(PRIX_UN_MOIS)} pour un mois`)}</p>
              {/* Partir voir l'offre vaut une réponse : la fenêtre n'y revient pas avant 7 jours. */}
              <Link href="/plus/tarifs" onClick={fermer} className={`${styles.bouton} ${styles.rond}`}>
                Rejoindre NFI+
              </Link>
            </>
          ) : etape === 'merci' ? (
            <h2 id="fenetre-article-titre" role="status" className={`${styles.titre} ${styles.merci}`}>
              {message}
            </h2>
          ) : (
            <>
              <h2 id="fenetre-article-titre" className={styles.titre}>
                <Phrases texte={reglages.titre.replace(NOM_NEWSLETTER, NOM_NEWSLETTER.replace(/ /g, '\u00a0'))} />
              </h2>
              {(grand || etape === 'invitation') && (
                <p className={styles.phrase}>
                  {reglages.phrase === REGLAGES_D_ORIGINE.phrase ? <TitreNewsletter /> : <Phrases texte={reglages.phrase} />}
                </p>
              )}
              {etape === 'invitation' ? (
                <button type="button" onClick={demanderLAdresse} className={styles.bouton}>
                  {reglages.bouton}
                </button>
              ) : (
                // Le champ touché en grand reste là si le téléphone est redressé ensuite.
                <div onFocus={() => setEtape((e) => (e === 'invitation' ? 'adresse' : e))}>
                  <FormulaireNewsletterCourt source="popup_scroll" action="newsletter-fenetre" bouton={reglages.bouton} champ={champ} onFin={remercier} />
                  <p className={styles.petit}>
                    Gratuit. <span className="whitespace-nowrap">Désinscription à tout moment.</span>
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}

/** La carte de membre de la fenêtre NFI+, au nom du lecteur s'il est connecté. */
function CarteDuLecteur() {
  const { isSignedIn, profile } = useAuth();
  const nom = isSignedIn ? profile?.full_name?.trim() : '';
  return (
    <div className={styles.membre}>
      <CarteMembre surNoir libelle={nom ? 'Au nom de' : 'Membre'} valeur={nom || 'Votre nom'} />
    </div>
  );
}
