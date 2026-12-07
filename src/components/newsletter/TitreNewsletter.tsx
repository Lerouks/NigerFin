import { Fragment } from 'react';
import { TITRE_NEWSLETTER } from '@/lib/newsletter/phrases';

/**
 * Le titre de la newsletter, en trois groupes qui ne se coupent jamais : la
 * ligne ne se brise qu'entre « La finance », « du Niger à Wall Street » et
 * « dans votre boîte mail ». Dans une phrase (enPhrase), il commence par une
 * minuscule : « Recevoir la newsletter de NFI Report : la finance… ».
 */
export function TitreNewsletter({ enPhrase = false }: { enPhrase?: boolean }) {
  return (
    <>
      {TITRE_NEWSLETTER.map((groupe, i) => (
        <Fragment key={groupe}>
          {i > 0 ? ' ' : null}
          <span className="inline-block">
            {enPhrase && i === 0 ? groupe.charAt(0).toLowerCase() + groupe.slice(1) : groupe}
          </span>
        </Fragment>
      ))}
    </>
  );
}
