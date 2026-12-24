import { Fragment } from 'react';
import { groupeEnPhrase, NOM_NEWSLETTER, TITRE_NEWSLETTER } from '@/lib/newsletter/phrases';

/**
 * Le titre de la newsletter, en trois groupes qui ne se coupent jamais : la
 * ligne ne se brise qu'entre « La finance », « du Niger à Wall Street » et
 * « dans votre boîte mail ». Dans une phrase (enPhrase), il commence par une
 * minuscule : « Recevoir la newsletter de NFI REPORT : la finance… ».
 * Avec son nom (avecNom : le bloc d'inscription de l'accueil et de la page
 * Newsletter, 23/12/2026), il s'ouvre sur « Le Relevé NFI : », seul sur sa
 * ligne sur tous les écrans, et le titre suit en minuscule, coupé comme
 * avant : « Le Relevé NFI : / la finance du Niger à Wall Street / dans votre
 * boîte mail » sur téléphone et sur la page Newsletter.
 */
export function TitreNewsletter({ enPhrase = false, avecNom = false }: { enPhrase?: boolean; avecNom?: boolean }) {
  const groupes = TITRE_NEWSLETTER.map((groupe, i) => ((enPhrase || avecNom) && i === 0 ? groupeEnPhrase(groupe) : groupe));
  return (
    <>
      {/* L'espace qui suit garde les mots séparés quand le titre est lu d'un trait (lecteur d'écran, copie). */}
      {avecNom ? <span className="block">{`${NOM_NEWSLETTER}\u00a0:`}</span> : null}
      {avecNom ? ' ' : null}
      {groupes.map((groupe, i) => (
        <Fragment key={groupe}>
          {i > 0 ? ' ' : null}
          <span className="inline-block">{groupe}</span>
        </Fragment>
      ))}
    </>
  );
}
