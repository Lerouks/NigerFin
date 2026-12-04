import { describe, it, expect } from 'vitest';
import { creditManquant, photosSansCredit } from '@/lib/credits-photos';

// Chaque photo d'un article publié porte son crédit (demande du 04/12/2026).

const avecCredit = '<figure data-type="image" data-source="AFP"><img src="a.jpg" alt=""><figcaption><span class="credit-photo">AFP</span></figcaption></figure>';
const sansCredit = '<figure data-type="image"><img src="b.jpg" alt=""><figcaption><span class="legende-photo">Niamey</span></figcaption></figure>';
const creditVide = '<figure data-source="  " data-type="image"><img src="c.jpg" alt=""></figure>';

describe('photosSansCredit', () => {
  it('compte les photos du texte sans crédit, quel que soit l’ordre des attributs', () => {
    expect(photosSansCredit(`<p>Texte</p>${avecCredit}${sansCredit}${creditVide}`)).toBe(2);
  });

  it('compte une image collée hors cadre, une seule fois chacune', () => {
    expect(photosSansCredit(`${avecCredit}<p>Texte <img src="d.jpg"></p><IMG SRC="e.jpg">`)).toBe(2);
    expect(creditManquant({ main_image_url: '', main_image_source: '', body: '<img src="d.jpg">' })).toMatch(/^Une photo du texte/);
  });

  it('ignore le reste du texte', () => {
    expect(photosSansCredit('<p>Un article sans photo</p><figure data-type="chart"></figure>')).toBe(0);
  });
});

describe('creditManquant', () => {
  it('demande le crédit de la photo principale', () => {
    expect(creditManquant({ main_image_url: 'https://x/photo.jpg', main_image_source: ' ', body: '' })).toMatch(/photo principale/);
  });

  it('demande le crédit des photos du texte, au singulier comme au pluriel', () => {
    expect(creditManquant({ main_image_url: '', main_image_source: '', body: sansCredit })).toMatch(/^Une photo du texte/);
    expect(creditManquant({ main_image_url: '', main_image_source: '', body: sansCredit + sansCredit })).toMatch(/^2 photos du texte/);
  });

  it('laisse publier quand tout est crédité', () => {
    expect(creditManquant({ main_image_url: 'https://x/photo.jpg', main_image_source: 'Reuters', body: avecCredit })).toBeNull();
  });
});
