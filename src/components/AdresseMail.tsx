/**
 * Une adresse mail trop longue pour sa ligne se coupe avant « @ » ; ailleurs
 * seulement si l'une de ses deux moitiés ne tient pas. Avec `break-all`, elle se
 * coupait n'importe où (« …@exemple.inv ⏎ alid » sur un téléphone de 360 px,
 * vu le 31/12/2026).
 */
export function AdresseMail({ adresse }: { adresse: string }) {
  const arobase = adresse.indexOf('@');
  return (
    <span className="[overflow-wrap:anywhere]">
      {arobase > 0 ? <>{adresse.slice(0, arobase)}<wbr />{adresse.slice(arobase)}</> : adresse}
    </span>
  );
}
