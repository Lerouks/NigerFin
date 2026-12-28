/**
 * L'offre NFI+ décidée par le propriétaire le 07/12/2026 : ce qu'elle ouvre, ses trois
 * durées (prix TVA comprise de src/config/pricing.ts) et les réponses aux
 * questions des lecteurs. Les pages /plus, /plus/tarifs, le mur des contenus
 * réservés et la page de paiement lisent tous ce fichier.
 */
import { BILLING_OPTIONS, PREMIUM_MONTHLY_PRICE, type BillingCycle } from '@/config/pricing';
import { nombreFr } from '@/lib/typographie-fr';

/** « 50 000 FCFA », jamais coupé entre le nombre et la monnaie. */
export const prixFr = (n: number) => `${nombreFr(n)} FCFA`;

export interface Duree {
  cycle: BillingCycle;
  /** « 1 mois », « 3 mois », « 1 an ». */
  libelle: string;
  prix: number;
  mois: number;
  /** Prix ramené au mois, arrondi au franc. */
  mensuel: number;
  /** Économie face au même nombre de mois payés un par un ; 0 pour un mois. */
  economie: number;
}

export const DUREES: Duree[] = BILLING_OPTIONS.map((o) => ({
  cycle: o.cycle,
  libelle: o.durationLabel,
  prix: o.price,
  mois: o.durationMonths,
  mensuel: Math.round(o.price / o.durationMonths),
  economie: Math.max(0, PREMIUM_MONTHLY_PRICE * o.durationMonths - o.price),
}));

/** La durée d'un cycle ; l'année quand le cycle est absent ou inconnu. */
export function dureeDe(cycle: string | null | undefined): Duree {
  return DUREES.find((d) => d.cycle === cycle) ?? DUREES.find((d) => d.cycle === 'yearly')!;
}

/** Le prix d'entrée, celui d'un mois. */
export const PRIX_UN_MOIS = PREMIUM_MONTHLY_PRICE;

/** La durée dans une phrase : « un mois », « 3 mois », « un an ». */
function dureeEnLettres(d: Duree): string {
  if (d.mois === 12) return 'un an';
  if (d.mois === 1) return 'un mois';
  return `${d.mois}\u00a0mois`;
}

/**
 * Les prix des trois durées en une phrase (description de la page Tarifs),
 * lus dans DUREES, jamais recopiés à la main (23/12/2026).
 */
export const PHRASE_DES_PRIX = `NFI+ coûte ${DUREES.map((d) => `${prixFr(d.prix)} pour ${dureeEnLettres(d)}`).join(', ')}.`;

/**
 * Ce que NFI+ ouvre : les mêmes mots que le mail de paiement validé le
 * 07/12/2026. Les articles réservés se lisent « en entier » : le quota du
 * compte gratuit, retiré le 01/12/2026, ne laisse plus de « limite de
 * lecture » à lever (sans NFI+, ils ne s'ouvrent pas).
 *
 * La newsletter porte son nom, « Le Relevé NFI » (19/12/2026), comme dans le
 * mail de bienvenue de la newsletter, et sa phrase ne redit plus « en entier »
 * (23/12/2026). « compte gratuit » et « budget familial » ne se coupent jamais.
 */
export const OUVRE = [
  { titre: 'Les articles réservés', texte: 'Nos analyses de l’économie du Niger, en entier.' },
  { titre: 'Le Relevé NFI en entier', texte: 'Vous le recevez complet, là\u00a0où un compte\u00a0gratuit n’en lit que le début.' },
  { titre: 'Les simulateurs avancés', texte: 'Salaire net, intérêts composés et budget\u00a0familial : chaque résultat se télécharge en PDF, même dans un simulateur gratuit.' },
  { titre: 'Les leçons réservées', texte: 'Toutes les leçons d’éducation\u00a0financière publiées sur le site.' },
];

/**
 * Les moyens de paiement que la page d'iPayMoney propose vraiment à nos lecteurs,
 * relevés sur le compte NFI le 27/12/2026 : n'en annoncer aucun autre. C'est la
 * seule liste du site : les pages, les questions et l'aperçu de partage la lisent.
 */
export const MOYENS_DE_PAIEMENT = [
  ['Airtel Money', 'Moov Money', 'Zamani Cash'],
  ['Nita', 'Amanata', 'Coris Money'],
  ['Visa', 'Mastercard'],
] as const;

const [MOBILE, TRANSFERT, CARTES] = MOYENS_DE_PAIEMENT;

/** La même liste en une phrase. */
export const PHRASE_DES_MOYENS = `Vous payez avec ${[...MOBILE, ...TRANSFERT.slice(0, -1)].join(', ')} ou ${TRANSFERT.at(-1)}, ou par carte ${CARTES.join(' ou ')}.`;

/** Les questions des pages NFI+ : paiement, prélèvement, ouverture, facture, remboursement, panne. */
export const QUESTIONS = [
  {
    q: 'Comment je paie ?',
    r: `${PHRASE_DES_MOYENS} Le paiement passe par iPayMoney, sur sa page sécurisée.`,
  },
  {
    q: 'Serai-je prélevé chaque mois ?',
    r: 'Non : vous payez une fois pour la durée choisie, et rien n’est prélevé ensuite. Avant la fin de votre accès, un mail vous propose de le prolonger.',
  },
  {
    q: 'Quand mon accès s’ouvre-t-il ?',
    r: 'Il s’ouvre aussitôt que votre paiement est confirmé. Un mail vous l’annonce, avec la date de fin de votre accès.',
  },
  {
    q: 'Est-ce que je reçois une facture ?',
    r: 'Oui : votre facture certifiée vous est envoyée par mail, et elle reste disponible dans votre compte.',
  },
  {
    q: 'Et si j’ai payé sans recevoir mon accès ?',
    r: 'Écrivez-nous à contact@nfireport.com : vous êtes remboursé par le moyen de paiement utilisé ou par Mobile Money sous 7 jours.',
  },
  {
    q: 'Et si le site tombe en panne ?',
    r: 'Au-delà de 24 heures, les jours perdus sont ajoutés à votre accès. Au-delà de 3 jours, vous pouvez vous les faire rembourser au lieu de les garder.',
  },
];
