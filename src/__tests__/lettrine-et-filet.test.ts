import { afterEach, describe, expect, it, vi } from 'vitest';
import { lignesACote, lireLettrine, poserPlage } from '@/lib/justifie/lettrine';
import { reglerSansRisque } from '@/lib/justifie/sans-risque';

const signalerErreur = vi.hoisted(() => vi.fn());
vi.mock('@/lib/sentry-navigateur', () => ({ signalerErreur }));

afterEach(() => {
  vi.unstubAllGlobals();
  signalerErreur.mockReset();
});

/**
 * Un paragraphe et sa grande lettre, vus par un navigateur : bord gauche à 29,
 * grande lettre de 48 px de haut, puis dix pixels par lettre. `decalage` : le
 * défaut de Safari 26.5, qui rend pour chaque rang la place d'une lettre
 * située plus loin, et rien pour les derniers.
 */
function navigateur(texte: string, grandes: number, decalage: number) {
  const noeud = { data: texte };
  const place = (i: number) => {
    const reel = i + decalage;
    if (reel >= noeud.data.length) return { left: 270, width: 0, height: 20 };
    if (reel < grandes) return { left: 29 + reel * 27, width: 27, height: 58 };
    return { left: 29 + grandes * 27 + 5 + (reel - grandes) * 10, width: 10, height: 20 };
  };
  vi.stubGlobal('NodeFilter', { SHOW_TEXT: 4 });
  vi.stubGlobal('getComputedStyle', (_: unknown, pseudo?: string) =>
    pseudo
      ? { float: 'left', marginRight: '4.8px', marginTop: '2.4px', lineHeight: '40.8px', fontSize: '48px' }
      : { fontSize: '17px', lineHeight: '29.75px', paddingLeft: '0px' },
  );
  vi.stubGlobal('document', {
    createTreeWalker: () => {
      let lu = false;
      return { nextNode: () => (lu ? null : ((lu = true), noeud)) };
    },
    createRange: () => {
      let a = 0;
      let b = 0;
      return {
        setStart: (_: unknown, i: number) => (a = i),
        setEnd: (_: unknown, i: number) => (b = i),
        getBoundingClientRect: () => {
          const debut = place(a);
          const fin = place(b - 1);
          return { left: debut.left, width: fin.left + fin.width - debut.left, height: Math.max(debut.height, fin.height) };
        },
      };
    },
  });
  const bloc = { getBoundingClientRect: () => ({ left: 29 }), clientLeft: 0 } as unknown as HTMLElement;
  return { noeud, bloc };
}

describe('la grande lettre d’un article', () => {
  it('se lit telle quelle, avec l’apostrophe qui la touche', () => {
    const simple = navigateur('La raffinerie Dangote', 1, 0);
    expect(lireLettrine(simple.bloc)).toMatchObject({ fin: 1, decalage: 0, lignes: 2 });
    expect(lireLettrine(simple.bloc)!.largeur).toBeCloseTo(31.8);

    const elision = navigateur('L’économie du Niger', 2, 0);
    expect(lireLettrine(elision.bloc)).toMatchObject({ fin: 2, decalage: 0 });
    expect(lireLettrine(elision.bloc)!.largeur).toBeCloseTo(58.8);
  });

  it('se retrouve quand Safari décale la lecture, sans changer le texte', () => {
    for (const [texte, grandes] of [['La raffinerie Dangote', 1], ['L’économie du Niger ', 2]] as const) {
      const { bloc, noeud } = navigateur(texte, grandes, grandes);
      expect(lireLettrine(bloc)).toMatchObject({ fin: grandes, decalage: grandes, lignes: 2 });
      expect(noeud.data).toBe(texte);
    }
  });

  it('compte une lettre et une largeur ordinaire si le navigateur ne la montre pas', () => {
    const { bloc } = navigateur('La raffinerie Dangote', 0, 0);
    expect(lireLettrine(bloc)).toMatchObject({ fin: 1, decalage: 0 });
    expect(lireLettrine(bloc)!.largeur).toBeCloseTo(33.6);
  });

  it('lit la suite au bon rang : décalée dans le nœud de la grande lettre, telle quelle ailleurs', () => {
    const { bloc, noeud } = navigateur('La raffinerie Dangote', 1, 1);
    const lettrine = lireLettrine(bloc)!;
    const plage = { setStart: vi.fn(), setEnd: vi.fn() } as unknown as Range;
    poserPlage(plage, noeud as unknown as Text, 3, 13, lettrine);
    expect([vi.mocked(plage.setStart).mock.lastCall![1], vi.mocked(plage.setEnd).mock.lastCall![1]]).toEqual([2, 12]);
    const autre = { data: 'la suite' } as unknown as Text;
    poserPlage(plage, autre, 3, 8, lettrine);
    expect(vi.mocked(plage.setStart).mock.lastCall).toEqual([autre, 3]);
  });

  it('raccourcit les lignes dont le haut est à côté d’elle', () => {
    expect(lignesACote(43.2, 29.75)).toBe(2);
    expect(lignesACote(29.8, 29.75)).toBe(1);
    expect(lignesACote(63, 30.6)).toBe(3);
  });
});

describe('le filet des fins de ligne', () => {
  const bloc = () => ({ setAttribute: vi.fn() }) as unknown as Element;

  it('rend le texte et signale l’erreur, sans jamais la relancer dans la page', () => {
    const erreur = new TypeError('finale est null');
    const annuler = vi.fn();
    const b = bloc();
    expect(() =>
      reglerSansRisque(
        b,
        () => {
          throw erreur;
        },
        annuler,
      ),
    ).not.toThrow();
    expect(annuler).toHaveBeenCalledExactlyOnceWith(b);
    expect(b.setAttribute).toHaveBeenCalledWith('data-reglage', 'repli : erreur');
    expect(signalerErreur).toHaveBeenCalledExactlyOnceWith(erreur, { tags: { context: 'reglage-lignes' } });
  });

  it('ne fait rien de plus quand tout va bien', () => {
    const annuler = vi.fn();
    const regler = vi.fn();
    reglerSansRisque(bloc(), regler, annuler);
    expect(regler).toHaveBeenCalledOnce();
    expect(annuler).not.toHaveBeenCalled();
    expect(signalerErreur).not.toHaveBeenCalled();
  });
});
