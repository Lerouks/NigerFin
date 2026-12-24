/**
 * Les coordonnées de la page Contact, lues dans les sections de la base (page
 * « contact » du Cockpit) par leur intitulé, jamais par leur rang. Avant le
 * 23/12/2026, la page prenait la 1re section pour l'adresse, la 2e pour le
 * courriel et la 3e pour le téléphone : monter « Téléphone » au-dessus
 * d'« Email » dans l'admin donnait un lien mailto: vers le numéro et un lien
 * tel: vers l'adresse e-mail, et supprimer une section décalait tout.
 *
 * Une section dont le texte ne ressemble pas à ce que dit son intitulé (un
 * numéro sous « Email ») est écartée : la coordonnée écrite dans le code reste
 * affichée à sa place.
 */

export interface SectionContact {
  heading: string;
  text: string;
  display_order?: number;
}

export interface Coordonnees {
  adresse: string;
  email: string;
  telephone: string;
  /** « Jour : horaire | Jour : horaire » ; vide, la page n'affiche aucun horaire. */
  horaires: string;
}

type Nature = keyof Coordonnees;

/**
 * Les coordonnées écrites dans le code, quand la base ne répond pas ou qu'une
 * section manque. Aucun horaire : ils ont été retirés le 22/11/2026 (aucune
 * promesse au nom de NFI) ; le bloc n'apparaît que si une section « Horaires »
 * est saisie dans le Cockpit.
 */
export const COORDONNEES_PAR_DEFAUT: Readonly<Coordonnees> = {
  adresse: 'Quartier Plateau\n8001 Niamey, Niger',
  email: 'contact@nfireport.com',
  telephone: '+227 91 70 71 94',
  horaires: '',
};

/** L'intitulé sans accents, sans majuscules ni ponctuation : « Téléphone » donne « telephone ». */
function cle(intitule: string): string {
  return intitule
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, ' ')
    .trim();
}

/** Ce que désigne une section d'après son intitulé, ou null s'il n'en dit rien. */
export function natureDeLIntitule(intitule: string): Nature | null {
  const c = cle(intitule);
  // Le courriel avant l'adresse : « Adresse e-mail » est un courriel.
  if (/\b(?:e ?mail|courriel|mail)\b/.test(c)) return 'email';
  if (/\b(?:telephone|tel|phone|portable|mobile)\b/.test(c)) return 'telephone';
  if (/\b(?:horaires?|heures?)\b/.test(c)) return 'horaires';
  if (/\b(?:adresse|siege)\b/.test(c)) return 'adresse';
  return null;
}

const COURRIEL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NUMERO = /^\+?[\d \u00a0\u202f.()-]+$/;

/** Le texte a bien la forme de sa nature : un courriel sous « Email », un numéro sous « Téléphone ». */
const CONFORME: Record<Nature, (texte: string) => boolean> = {
  adresse: (t) => t.length > 0 && !t.includes('@'),
  email: (t) => COURRIEL.test(t),
  telephone: (t) => NUMERO.test(t) && (t.match(/\d/g)?.length ?? 0) >= 8,
  horaires: (t) => t.length > 0,
};

/**
 * Les coordonnées à afficher : pour chaque nature, la première section
 * conforme dans l'ordre de l'admin, sinon la coordonnée écrite dans le code.
 */
export function lireCoordonnees(sections: readonly SectionContact[]): Coordonnees {
  const lues: Coordonnees = { ...COORDONNEES_PAR_DEFAUT };
  const trouvees = new Set<Nature>();
  const rangees = [...sections].sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
  for (const s of rangees) {
    const nature = natureDeLIntitule(s.heading ?? '');
    const texte = (s.text ?? '').trim();
    if (!nature || trouvees.has(nature) || !CONFORME[nature](texte)) continue;
    lues[nature] = texte;
    trouvees.add(nature);
  }
  return lues;
}

/** Le lien d'appel d'un numéro : « tel: » suivi des seuls chiffres, « + » compris. */
export function lienDAppel(numero: string): string {
  return `tel:${numero.replace(/[^\d+]/g, '')}`;
}

/**
 * Les horaires « Jour : horaire | Jour : horaire », une ligne par jour. Seul
 * le premier deux-points sépare le jour de l'horaire : « 8:30 » reste entier.
 */
export function lignesHoraires(texte: string): { jour: string; horaire: string }[] {
  if (!texte.trim()) return [];
  return texte
    .split('|')
    .map((ligne) => {
      const deuxPoints = ligne.indexOf(':');
      return deuxPoints < 0
        ? { jour: ligne.trim(), horaire: '' }
        : { jour: ligne.slice(0, deuxPoints).trim(), horaire: ligne.slice(deuxPoints + 1).trim() };
    })
    .filter((l) => l.jour || l.horaire);
}
