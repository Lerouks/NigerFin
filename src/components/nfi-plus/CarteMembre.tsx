/**
 * La carte de membre NFI+, la même partout : au moment de payer (« Accès ouvert
 * jusqu'au… »), au mur d'un article réservé et dans la fenêtre qui propose
 * NFI+ (« Membre, Votre nom », ou le nom du lecteur connecté). Dessinée le
 * 07/12/2026 pour la page de paiement, étendue au mur et à la fenêtre par le
 * propriétaire le 27/12/2026.
 */
export function CarteMembre({
  libelle,
  valeur,
  duree,
  surNoir = false,
  className = '',
}: {
  libelle: string;
  valeur: string;
  /** « 1 an », en bas à droite, sur la page de paiement. */
  duree?: string;
  /** Posée sur un fond noir : plus claire, pour s'en détacher. */
  surNoir?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`aspect-[1.586] w-full rounded-[1.4rem] text-left ${
        surNoir
          ? 'bg-[linear-gradient(135deg,#7b7e85_0%,#3a3b3f_45%,#55575c_100%)] p-[1.5px] shadow-[0_26px_50px_-14px_#000]'
          : 'bg-[linear-gradient(135deg,#5a5a5a_0%,#1a1a1a_40%,#2a2a2a_100%)] p-[3px] shadow-[0_40px_80px_-28px_rgba(0,0,0,0.55),0_14px_30px_-12px_rgba(0,0,0,0.25)]'
      } ${className}`}
    >
      <div
        className={`flex h-full w-full flex-col justify-between px-6 py-5 text-white ${
          surNoir
            ? 'rounded-[1.32rem] bg-[linear-gradient(150deg,#3b3c40_0%,#18181a_55%,#26272a_100%)]'
            : 'rounded-[1.25rem] bg-[linear-gradient(150deg,#2b2b2b_0%,#111_55%,#1c1c1c_100%)]'
        }`}
      >
        <div className="flex items-start justify-between">
          <span className="font-[family-name:var(--font-playfair)] text-[17px] font-bold tracking-[0.01em]">NFI&nbsp;REPORT</span>
          <span className="text-[17px] font-bold">NFI+</span>
        </div>
        <div className="flex items-end justify-between gap-4 max-[319px]:gap-2">
          <div className="min-w-0">
            <p className={`text-[12px] ${surNoir ? 'text-[#b3b6bd]' : 'text-white/55'}`}>{libelle}</p>
            {duree ? (
              <p className="mt-1 whitespace-nowrap text-[20px] font-semibold max-[319px]:text-[17px] min-[380px]:text-[22px]">{valeur}</p>
            ) : (
              // Un nom, parfois long : deux lignes au plus, jamais coupé au milieu d'un mot.
              <p className="mt-0.5 line-clamp-2 text-[17px] font-semibold leading-[1.25] [overflow-wrap:anywhere] [text-wrap:balance]">{valeur}</p>
            )}
          </div>
          {duree ? <p className="whitespace-nowrap text-[15px] font-semibold text-white/70">{duree}</p> : null}
        </div>
      </div>
    </div>
  );
}
