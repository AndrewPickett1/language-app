import { toRarity, toWord, type WordRow } from '@/utils/word-rows';

const row = (over: Partial<WordRow> = {}): WordRow => ({
  id: 42,
  word: 'Maison',
  meaning: 'house',
  rarity: 'Common',
  word_type: 'Noun',
  gender: 'F',
  example_sentence: 'La maison est grande.',
  example_sentence_translation: 'The house is big.',
  language: { name: 'French' },
  ...over,
});

describe('toRarity', () => {
  it('reads any spelling of a rarity', () => {
    expect(toRarity('Super Rare')).toBe('superRare');
    expect(toRarity('super_rare')).toBe('superRare');
    expect(toRarity('SuperRare')).toBe('superRare');
    expect(toRarity('ultra-rare')).toBe('ultraRare');
    expect(toRarity('UNCOMMON')).toBe('uncommon');
    expect(toRarity('rare')).toBe('rare');
  });

  it('falls back to common for anything unknown', () => {
    expect(toRarity('legendary')).toBe('common');
    expect(toRarity('')).toBe('common');
  });
});

describe('toWord', () => {
  it('maps a row to an app word', () => {
    expect(toWord(row())).toEqual({
      id: '42',
      word: 'Maison',
      meaning: 'house',
      type: 'Noun',
      gender: 'F',
      rarity: 'common',
      example: 'La maison est grande.',
      exampleMeaning: 'The house is big.',
      language: 'French',
    });
  });

  it('flattens word types to Noun, Verb or Adjective', () => {
    expect(toWord(row({ word_type: 'Verb' })).type).toBe('Verb');
    expect(toWord(row({ word_type: 'verb (irregular)' })).type).toBe('Verb');
    expect(toWord(row({ word_type: 'Adjective' })).type).toBe('Adjective');
    expect(toWord(row({ word_type: 'adj' })).type).toBe('Adjective');
    for (const type of ['Phrase', 'Article', 'Adverb', 'Noun']) expect(toWord(row({ word_type: type })).type).toBe('Noun');
  });

  it('reads genders by their first letter and drops the rest', () => {
    expect(toWord(row({ gender: 'masculine' })).gender).toBe('M');
    expect(toWord(row({ gender: ' f ' })).gender).toBe('F');
    expect(toWord(row({ gender: 'N' })).gender).toBeUndefined();
    expect(toWord(row({ gender: null })).gender).toBeUndefined();
  });

  it('fills missing examples and language', () => {
    const w = toWord(row({ example_sentence: null, example_sentence_translation: null, language: null }));
    expect(w.example).toBe('');
    expect(w.exampleMeaning).toBe('');
    expect(w.language).toBeNull();
  });
});
