import { bareWord, getWord, Words } from '@/data/words';

describe('bareWord', () => {
  it('drops a Spanish article', () => {
    expect(bareWord('el gato')).toBe('gato');
    expect(bareWord('La casa')).toBe('casa');
    expect(bareWord('los perros')).toBe('perros');
    expect(bareWord('las flores')).toBe('flores');
  });

  it('leaves other words alone', () => {
    expect(bareWord('comer')).toBe('comer');
    expect(bareWord('elefante')).toBe('elefante');
    expect(bareWord('lavar')).toBe('lavar');
  });
});

describe('getWord', () => {
  it('finds a deck word by id', () => {
    expect(getWord('gato')).toBe(Words.find((w) => w.id === 'gato'));
    expect(getWord('nope')).toBeUndefined();
  });

  it('has unique ids across the deck', () => {
    expect(new Set(Words.map((w) => w.id)).size).toBe(Words.length);
  });
});
