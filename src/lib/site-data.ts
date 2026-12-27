import { createClient } from '@supabase/supabase-js';
import { unstable_cache } from 'next/cache';
import { PRE_LANCEMENT_PAR_DEFAUT } from '@/lib/pre-lancement';
import { RESEAUX_SOCIAUX } from '@/lib/reseaux-sociaux';
export interface SocialLinks {
  facebook?: string;
  twitter?: string;
  linkedin?: string;
  instagram?: string;
  youtube?: string;
  tiktok?: string;
}

export interface FlashBannerItem {
  tag: string;
  text: string;
}

export interface FlashBannerData {
  enabled: boolean;
  items: FlashBannerItem[];
}

export const defaultSocialLinks: SocialLinks = {
  ...RESEAUX_SOCIAUX,
  twitter: '',
  linkedin: '',
};

export const defaultContactEmail = 'contact@nfireport.com';

const EMPTY_BANNER: FlashBannerData = { enabled: false, items: [] };

export interface SiteFeatures {
  /** Bandeau marche defilant en haut de la home */
  marketTickerEnabled: boolean;
  /** Mode pre-lancement : le public voit la page « Prochainement », les admins voient le site complet. */
  prelaunchEnabled: boolean;
}

/**
 * Repli utilise quand la base ne repond pas. Le mode pre-lancement retombe sur
 * PRE_LANCEMENT_PAR_DEFAUT (src/lib/pre-lancement.ts), que le proxy partage :
 * porte fermee tant que le site n'est pas lance, a repasser a false le jour de
 * l'ouverture.
 */
const FALLBACK_FEATURES: SiteFeatures = {
  marketTickerEnabled: true,
  prelaunchEnabled: PRE_LANCEMENT_PAR_DEFAUT,
};

/**
 * Derniere valeur lue avec succes, gardee le temps de vie de l'instance. La
 * connexion coupe regulierement : mieux vaut rejouer le dernier etat connu que
 * retomber sur un repli qui contredit ce que la direction a regle dans l'admin.
 */
let lastKnownFeatures: SiteFeatures | null = null;

/**
 * La base du site, ou null quand elle est absente ou factice : le build de
 * contrôle tourne avec l'adresse « placeholder.supabase.co ». Sans base
 * réelle, aucune requête ne part : le repli est rendu tout de suite.
 */
function baseDuSite(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || key === 'placeholder') return null;
  try {
    if (new URL(url).hostname === 'placeholder.supabase.co') return null;
  } catch {
    return null;
  }
  return { url, key };
}

/**
 * Après un échec, une minute sans redemander à la base : pendant une panne,
 * chaque page ne paie pas le délai d'une requête qui échoue.
 */
const PAUSE_APRES_ECHEC_MS = 60_000;
let echecReglages = 0;
let echecBandeau = 0;
let echecNfiPlus = 0;

/**
 * Lecture de la ligne unique de site_features (id = 1), gardée une heure et
 * invalidée à chaque enregistrement par l'admin (revalidateTag('site-features')
 * et revalidatePath('/', 'layout')). Une durée courte ferait recalculer toutes
 * les pages gardées en cache, car le layout racine lit ce réglage. Elle lève
 * quand la base ne répond pas : depuis le 23/12/2026, une panne passagère
 * n'est plus gardée une heure en cache à la place du vrai réglage.
 */
const lireReglages = unstable_cache(
  async (): Promise<SiteFeatures> => {
    const base = baseDuSite();
    if (!base) throw new Error('site_features : base non configurée');
    const supabase = createClient(base.url, base.key, { auth: { persistSession: false } });
    const { data, error } = await supabase
      .from('site_features')
      .select('market_ticker_enabled, prelaunch_enabled')
      .eq('id', 1)
      .maybeSingle();
    if (error) throw new Error(`site_features : lecture impossible (${error.message})`, { cause: error });
    if (!data) throw new Error('site_features : réglage absent');

    return {
      marketTickerEnabled: data.market_ticker_enabled !== false,
      prelaunchEnabled: data.prelaunch_enabled === true,
    };
  },
  ['site-features-v1'],
  { revalidate: 3600, tags: ['site-features'] },
);

/**
 * Réglages du site (bandeau des marchés, pré-lancement), lus côté serveur.
 * Si la base ne répond pas, le dernier état connu de l'instance est rejoué,
 * sinon le repli : voir FALLBACK_FEATURES.
 */
export async function getSiteFeatures(): Promise<SiteFeatures> {
  if (!baseDuSite() || Date.now() - echecReglages < PAUSE_APRES_ECHEC_MS) {
    return lastKnownFeatures ?? FALLBACK_FEATURES;
  }
  try {
    const features = await lireReglages();
    lastKnownFeatures = features;
    return features;
  } catch {
    echecReglages = Date.now();
    return lastKnownFeatures ?? FALLBACK_FEATURES;
  }
}

/** Dernier bandeau flash lu avec succès, gardé le temps de vie de l'instance. */
let lastKnownBanner: FlashBannerData | null = null;

/**
 * Lecture du bandeau flash avec la clé publique (sans cookies), partagée entre
 * les requêtes. Gardée une heure, invalidée à chaque enregistrement par l'admin
 * (revalidateTag('flash-banner', 'max')) ; le layout racine la lit. Aucune
 * ligne veut dire « pas de bandeau » ; une erreur lève, pour ne pas garder une
 * heure un bandeau vide à cause d'une panne passagère.
 */
const lireBandeau = unstable_cache(
  async (): Promise<FlashBannerData> => {
    const base = baseDuSite();
    if (!base) throw new Error('flash_banner : base non configurée');
    const supabase = createClient(base.url, base.key, { auth: { persistSession: false } });
    const { data, error } = await supabase
      .from('flash_banner')
      .select('enabled, items')
      .order('id')
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(`flash_banner : lecture impossible (${error.message})`, { cause: error });
    if (!data) return EMPTY_BANNER;

    const enabled = data.enabled === true;
    const rawItems = Array.isArray(data.items) ? data.items : [];
    const items: FlashBannerItem[] = rawItems
      .filter((it: unknown): it is FlashBannerItem => {
        if (!it || typeof it !== 'object') return false;
        const obj = it as Record<string, unknown>;
        // Un flash sans texte ne s'affiche pas : il laisserait une étiquette seule.
        return typeof obj.tag === 'string' && typeof obj.text === 'string' && obj.text.trim() !== '';
      })
      .map((it) => ({ tag: it.tag, text: it.text }));

    return { enabled, items };
  },
  ['flash-banner-v1'],
  { revalidate: 3600, tags: ['flash-banner'] },
);

/** Bandeau flash du site ; en cas de panne, le dernier connu ou aucun. */
export async function getFlashBanner(): Promise<FlashBannerData> {
  if (!baseDuSite() || Date.now() - echecBandeau < PAUSE_APRES_ECHEC_MS) {
    return lastKnownBanner ?? EMPTY_BANNER;
  }
  try {
    const banner = await lireBandeau();
    lastKnownBanner = banner;
    return banner;
  } catch {
    echecBandeau = Date.now();
    return lastKnownBanner ?? EMPTY_BANNER;
  }
}

/** Étiquette du cache des réglages « Fenêtres et murs », vidée à chaque enregistrement. */
export const ETIQUETTE_NFI_PLUS = 'reglages-nfi-plus';

let derniersReglagesNfiPlus: Record<string, unknown> = {};

/**
 * Ce que l'administration a changé aux fenêtres et aux murs, gardé une heure.
 * Lu à part du pré-lancement : une panne ici ne touche jamais la porte du site.
 */
const lireNfiPlus = unstable_cache(
  async (): Promise<Record<string, unknown>> => {
    const base = baseDuSite();
    if (!base) throw new Error('fenetres_et_murs : base non configurée');
    const supabase = createClient(base.url, base.key, { auth: { persistSession: false } });
    const { data, error } = await supabase.from('site_features').select('fenetres_et_murs').eq('id', 1).maybeSingle();
    if (error) throw new Error(`fenetres_et_murs : lecture impossible (${error.message})`, { cause: error });
    return (data?.fenetres_et_murs as Record<string, unknown> | null) ?? {};
  },
  ['fenetres-et-murs-v1'],
  { revalidate: 3600, tags: [ETIQUETTE_NFI_PLUS] },
);

/** Les réglages changés ; en cas de panne, les derniers connus, sinon ceux du code. */
export async function getReglagesNfiPlus(): Promise<Record<string, unknown>> {
  if (!baseDuSite() || Date.now() - echecNfiPlus < PAUSE_APRES_ECHEC_MS) return derniersReglagesNfiPlus;
  try {
    derniersReglagesNfiPlus = await lireNfiPlus();
  } catch {
    echecNfiPlus = Date.now();
  }
  return derniersReglagesNfiPlus;
}
