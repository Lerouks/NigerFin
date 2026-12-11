import { describe, expect, it } from 'vitest';
import { cheminFactureCertifiee, DepotRefuse } from '@/lib/factures/certifiee';

// Le PDF certifié se range dans le dossier du compte : ni la référence ni le
// compte ne doivent pouvoir en faire sortir le fichier (revue de sécurité du
// 11/12/2026). La référence vient du serveur : NFI- et 16 signes hexadécimaux.
const compte = '3f2a9c1b-0d4e-4f60-8a1b-2c3d4e5f6a7b';

describe('le chemin d’une facture certifiée', () => {
  it('range la facture dans le dossier du compte', () => {
    expect(cheminFactureCertifiee(compte, 'NFI-3F2A9C1B0D4E5F60')).toBe(`${compte}/NFI-3F2A9C1B0D4E5F60.pdf`);
  });

  it.each(['../autre-compte/NFI-1', 'NFI-1/../../x', 'NFI 1', '', 'a'.repeat(65), 'NFI-1.pdf'])(
    'refuse la référence %j',
    (reference) => {
      expect(() => cheminFactureCertifiee(compte, reference)).toThrow(DepotRefuse);
    },
  );

  it.each(['../autre', '..', 'a/b', ''])('refuse le compte %j', (c) => {
    expect(() => cheminFactureCertifiee(c, 'NFI-3F2A9C1B0D4E5F60')).toThrow(DepotRefuse);
  });
});
