import { Fragment } from 'react';
import { TITRE_NEWSLETTER } from '@/lib/newsletter/phrases';

/** Le titre de l'invitation à la newsletter, en groupes qui ne se coupent pas (voir TITRE_NEWSLETTER). */
export function TitreNewsletter() {
  return (
    <>
      {TITRE_NEWSLETTER.map((groupe, i) => (
        <Fragment key={groupe}>
          {i > 0 ? ' ' : null}
          <span className="inline-block">{groupe}</span>
        </Fragment>
      ))}
    </>
  );
}
