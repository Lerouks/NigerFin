import { PHRASE_NEWSLETTER } from '@/lib/newsletter/phrases';

/**
 * Le public de NFI tel que le dit la promesse de nos profils, reprise par la
 * newsletter : « pour les jeunes qui veulent savoir, agir et investir ». Lu
 * dans cette phrase, jamais recopié, pour que les pages qui disent à qui
 * s'adressent nos contenus (bloc Simulateurs de l'accueil, page Newsletter)
 * ne s'en écartent plus. Avant le 23/12/2026, elles visaient « les
 * investisseurs et professionnels » ou « tous ceux qui veulent suivre
 * l'économie du Niger ».
 */
export const PUBLIC_NFI: string = /\bpour les jeunes [^.]+/.exec(PHRASE_NEWSLETTER)?.[0] ?? '';
