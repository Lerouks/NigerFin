/**
 * Mention de protection des cours, mot pour mot (choix du propriétaire, 25/11/2026).
 * Chaque phrase commence en début de ligne, et ses quatre derniers mots restent
 * ensemble : mesuré de 320 à 1 440 px, aucune ligne ne finit sur un début de
 * phrase et aucune phrase ne finit sur une ligne de trois mots. Elle ferme la
 * liste « Sources » des cours du jour de Finance et l'encadré de l'accueil et
 * des articles : partout où ces chiffres s'affichent (la page Marchés, qui
 * l'affichait aussi, est supprimée le 02/12/2026).
 */
export function MentionCours() {
  return (
    <>
      <span className="block">
        Ces cours sont donnés à titre <span className="inline-block max-w-full">indicatif, sans garantie d’exactitude.</span>
      </span>
      <span className="block">
        Ils ne constituent <span className="inline-block max-w-full">pas un conseil d’investissement.</span>
      </span>
    </>
  );
}
