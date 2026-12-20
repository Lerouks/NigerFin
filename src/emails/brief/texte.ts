/**
 * Version texte du Relevé NFI : essentielle pour la délivrabilité (filtres anti-spam) et pour
 * les messageries sans HTML. Pour un abonné gratuit, elle s'arrête au même endroit que le
 * HTML : l'info de la semaine, les titres de la suite, puis l'invitation à rejoindre NFI+.
 */
import { PRIX_UN_MOIS, prixFr } from '@/components/nfi-plus/offre';
import type { NewsletterIssue } from '../types';
import type { BriefContenu } from './types';
import { brevesParRubrique, tuilesAffichees, titresDeLaSuite, variationFr } from './rendu';

const rempli = (s: string | undefined | null): s is string => !!s && s.trim().length > 0;
const SEP = '-----------------';

export function renderBriefText(issue: NewsletterIssue & { brief: BriefContenu }, siteUrl: string, audience: 'premium' | 'free' = 'premium', unsubscribeUrl?: string): string {
  const b = issue.brief;
  const l: string[] = [];
  const bloc = (...x: Array<string | false | undefined>) => { l.push(...x.filter((y): y is string => typeof y === 'string')); l.push(''); };

  bloc('LE RELEVÉ NFI', `${issue.issueDateLabel} · Numéro ${issue.number}`);
  if (rempli(b.citation.texte)) bloc('LA CITATION DE LA SEMAINE', `“${b.citation.texte.trim()}”`, rempli(b.citation.auteur) && b.citation.auteur.trim(), rempli(b.citation.commentaire) && b.citation.commentaire.trim());
  bloc('Bonjour.', rempli(b.bonjour) && b.bonjour.trim());

  const info = () => {
    if (!rempli(b.info.titre)) return;
    l.push(SEP, '');
    bloc('L’INFO DE LA SEMAINE', b.info.titre.trim());
    for (const x of b.info.parties) if (rempli(x.texte)) bloc(rempli(x.intertitre) && `${x.intertitre.trim()} :`, x.texte.trim());
  };

  if (audience === 'free') {
    info();
    const suite = titresDeLaSuite(b);
    if (suite.length) bloc('DANS LA SUITE DE CE NUMÉRO', ...suite.map((x) => `- ${x}`));
    l.push(SEP, '');
    bloc('La suite de cette newsletter est réservée aux membres NFI+.', `Rejoindre NFI+, dès ${prixFr(PRIX_UN_MOIS)} pour un mois : ${siteUrl}/plus/tarifs?ref=newsletter_paywall`);
  } else {
    const programme = b.programme.filter(rempli);
    if (programme.length) bloc('AU PROGRAMME', ...programme.map((x) => `- ${x.trim()}`));
    const tuiles = tuilesAffichees(b);
    if (tuiles.length) {
      l.push(SEP, '');
      bloc('LES MARCHÉS, DU NIGER À WALL STREET', ...tuiles.map((m) => `${m.nom}${rempli(m.sous) ? ` (${m.sous})` : ''} : ${m.valeur}${m.variation !== null && Number.isFinite(m.variation) ? `, ${variationFr(m.variation)}` : ''}`));
      bloc(rempli(b.marches.resume) && b.marches.resume.trim(), rempli(b.marches.note) && b.marches.note.trim(), `Ce que signifient ces chiffres : ${siteUrl}/bourse`);
    }
    info();
    // Les trois rubriques de brèves, du Niger au monde, comme dans le HTML.
    for (const g of brevesParRubrique(b)) {
      l.push(SEP, '');
      l.push(`${g.noir} ${g.gris}`.toUpperCase(), '');
      for (const x of g.items) bloc(x.titre.trim(), rempli(x.texte) && x.texte.trim());
    }
    const agenda = b.agenda.filter((a) => rempli(a.titre));
    if (agenda.length) {
      l.push(SEP, '');
      l.push('CE QUI ARRIVE CETTE SEMAINE', '');
      for (const a of agenda) bloc(`${a.jours.trim()} ${a.mois.trim()} : ${a.titre.trim()}`, rempli(a.texte) && a.texte.trim());
    }
    if (b.mot && rempli(b.mot.mot)) {
      l.push(SEP, '');
      bloc(`LE MOT DE LA SEMAINE : ${b.mot.mot.trim()}`, rempli(b.mot.definition) && b.mot.definition.trim(), rempli(b.mot.actualite) && b.mot.actualite.trim());
    }
  }

  l.push(SEP, '');
  bloc('Cet e-mail vous a été transféré ? Inscrivez-vous, c’est gratuit :', `${siteUrl}/newsletter`);
  bloc('Vous recevez ce message parce que cette adresse est inscrite au Relevé NFI, la newsletter de NFI REPORT.', !!unsubscribeUrl && `Se désabonner du Relevé NFI : ${unsubscribeUrl}`, `NFI REPORT, Quartier Plateau, 8001 Niamey, Niger. ${siteUrl}`);
  return l.join('\n').replace(/[\u00a0\u202f]/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}
