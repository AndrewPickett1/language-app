import { word } from '@/test/fixtures';
import { containsMatch, fold, matchesPrefix, normalize, shownMeaning } from '@/utils/search';

describe('normalize', () => {
  it('lower-cases, strips accents and trims', () => {
    expect(normalize('  Árbol ')).toBe('arbol');
    expect(normalize('Ñandú')).toBe('nandu');
    expect(normalize('Être')).toBe('etre');
  });
});

describe('matchesPrefix', () => {
  const gato = word({ word: 'el gato', meaning: 'the cat' });
  const arbol = word({ word: 'el árbol', meaning: 'the tree' });
  const comer = word({ word: 'comer', meaning: 'to eat; to have lunch' });

  it('matches the start of the word, with or without its article', () => {
    expect(matchesPrefix(gato, 'el g')).toBe(true);
    expect(matchesPrefix(gato, 'ga')).toBe(true);
    expect(matchesPrefix(gato, 'ato')).toBe(false);
  });

  it('ignores accents, given a normalized query', () => {
    expect(matchesPrefix(arbol, normalize('Arb'))).toBe(true);
    expect(matchesPrefix(arbol, normalize('árb'))).toBe(true);
  });

  it('matches the start of the meaning, with or without to/the', () => {
    expect(matchesPrefix(gato, 'the c')).toBe(true);
    expect(matchesPrefix(gato, 'cat')).toBe(true);
    expect(matchesPrefix(comer, 'eat')).toBe(true);
    expect(matchesPrefix(comer, 'to e')).toBe(true);
    expect(matchesPrefix(comer, 'lunch')).toBe(false);
  });
});

describe('fold', () => {
  it('strips accents without changing the length, so match indexes line up', () => {
    for (const text of ['el árbol', 'Ñandú', 'crème brûlée', 'straße']) expect(fold(text)).toHaveLength(text.length);
    expect(fold('Crème Brûlée')).toBe('creme brulee');
    expect(fold('el árbol').indexOf('arb')).toBe('el árbol'.indexOf('árb'));
  });
});

describe('shownMeaning', () => {
  it('drops a leading "the"', () => {
    expect(shownMeaning('the cat')).toBe('cat');
    expect(shownMeaning('to eat')).toBe('to eat');
    expect(shownMeaning('weather')).toBe('weather');
  });
});

describe('containsMatch', () => {
  const arbol = word({ word: 'el árbol', meaning: 'the tree' });

  it('finds the folded needle anywhere in the shown word or meaning', () => {
    expect(containsMatch(arbol, 'bol')).toBe(true);
    expect(containsMatch(arbol, fold('ÁRB'))).toBe(true);
    expect(containsMatch(arbol, 'ree')).toBe(true);
  });

  it("doesn't search the article or the dropped 'the'", () => {
    expect(containsMatch(arbol, 'el ')).toBe(false);
    expect(containsMatch(arbol, 'the')).toBe(false);
  });
});
