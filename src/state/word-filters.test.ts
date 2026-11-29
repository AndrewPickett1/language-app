import { applyWordFilters, isFiltered, nextColumnSort, NoFilters, type WordFilters } from '@/state/word-filters';
import { progress, progressMap, word } from '@/test/fixtures';

const filters = (over: Partial<WordFilters>): WordFilters => ({ ...NoFilters, ...over });
const ids = (list: { id: string }[]) => list.map((w) => w.id);

const gato = word({ id: 'gato', word: 'el gato', meaning: 'the cat', type: 'Noun', gender: 'M', rarity: 'superRare' });
const casa = word({ id: 'casa', word: 'la casa', meaning: 'the house', type: 'Noun', gender: 'F', rarity: 'common' });
const comer = word({ id: 'comer', word: 'comer', meaning: 'to eat', type: 'Verb', rarity: 'common' });
const arbol = word({ id: 'arbol', word: 'el árbol', meaning: 'the tree', type: 'Noun', gender: 'M', rarity: 'rare' });
const feliz = word({ id: 'feliz', word: 'feliz', meaning: 'happy', type: 'Adjective', rarity: 'ultraRare' });
const all = [gato, casa, comer, arbol, feliz];
/** Won in this order, so "Newest" is the reverse. */
const collected = ['casa', 'gato', 'comer', 'feliz', 'arbol'];

describe('isFiltered', () => {
  it('counts filters that hide words, not sorting', () => {
    expect(isFiltered(NoFilters)).toBe(false);
    expect(isFiltered(filters({ sort: 'az', column: { column: 'word', dir: 'desc' } }))).toBe(false);
    expect(isFiltered(filters({ types: ['Verb'] }))).toBe(true);
    expect(isFiltered(filters({ rarities: ['rare'] }))).toBe(true);
    expect(isFiltered(filters({ stages: ['mastered'] }))).toBe(true);
    expect(isFiltered(filters({ gender: 'F' }))).toBe(true);
  });
});

describe('applyWordFilters', () => {
  it('keeps everything with no filters', () => {
    expect(applyWordFilters(all, NoFilters, collected, {})).toHaveLength(5);
  });

  it('filters by type, rarity and gender, combining them', () => {
    expect(ids(applyWordFilters(all, filters({ types: ['Noun'] }), collected, {})).sort()).toEqual(['arbol', 'casa', 'gato']);
    expect(ids(applyWordFilters(all, filters({ rarities: ['common', 'rare'] }), collected, {})).sort()).toEqual(['arbol', 'casa', 'comer']);
    expect(ids(applyWordFilters(all, filters({ gender: 'F' }), collected, {}))).toEqual(['casa']);
    expect(ids(applyWordFilters(all, filters({ types: ['Noun'], rarities: ['common'] }), collected, {}))).toEqual(['casa']);
  });

  it('filters by progress stage, reading words with no progress as new', () => {
    const p = progressMap(progress('gato', { stage: 'mastered' }), progress('casa', { stage: 'rusty' }));
    expect(ids(applyWordFilters(all, filters({ stages: ['mastered', 'rusty'] }), collected, p)).sort()).toEqual(['casa', 'gato']);
    expect(ids(applyWordFilters(all, filters({ stages: ['new'] }), collected, p)).sort()).toEqual(['arbol', 'comer', 'feliz']);
  });

  it('sorts newest first, A to Z ignoring the article, or rarest first', () => {
    expect(ids(applyWordFilters(all, filters({ sort: 'new' }), collected, {}))).toEqual(['arbol', 'feliz', 'comer', 'gato', 'casa']);
    expect(ids(applyWordFilters(all, filters({ sort: 'az' }), collected, {}))).toEqual(['arbol', 'casa', 'comer', 'feliz', 'gato']);
    expect(ids(applyWordFilters(all, filters({ sort: 'rarity' }), collected, {}))).toEqual(['feliz', 'gato', 'arbol', expect.any(String), expect.any(String)]);
  });

  it('lets a column sort win over the sort, flipping with dir', () => {
    const byWord = filters({ sort: 'rarity', column: { column: 'word', dir: 'asc' } });
    expect(ids(applyWordFilters(all, byWord, collected, {}))).toEqual(['arbol', 'casa', 'comer', 'feliz', 'gato']);
    expect(ids(applyWordFilters(all, { ...byWord, column: { column: 'word', dir: 'desc' } }, collected, {}))).toEqual(['gato', 'feliz', 'comer', 'casa', 'arbol']);
  });

  it('sorts meanings without "the"', () => {
    const f = filters({ column: { column: 'meaning', dir: 'asc' } });
    expect(ids(applyWordFilters(all, f, collected, {}))).toEqual(['gato', 'feliz', 'casa', 'comer', 'arbol']);
  });

  it('sorts by type, then word', () => {
    const f = filters({ column: { column: 'type', dir: 'asc' } });
    expect(ids(applyWordFilters(all, f, collected, {}))).toEqual(['feliz', 'arbol', 'casa', 'gato', 'comer']);
  });

  it('keeps words with no gender at the bottom both ways', () => {
    const asc = ids(applyWordFilters(all, filters({ column: { column: 'gender', dir: 'asc' } }), collected, {}));
    const desc = ids(applyWordFilters(all, filters({ column: { column: 'gender', dir: 'desc' } }), collected, {}));
    expect(asc).toEqual(['casa', 'arbol', 'gato', expect.any(String), expect.any(String)]);
    expect(desc).toEqual(['gato', 'arbol', 'casa', expect.any(String), expect.any(String)]);
    expect(asc.slice(3).sort()).toEqual(['comer', 'feliz']);
    expect(desc.slice(3).sort()).toEqual(['comer', 'feliz']);
  });
});

describe('nextColumnSort', () => {
  it('sorts a new column A to Z and flips the same one', () => {
    expect(nextColumnSort(null, 'word')).toEqual({ column: 'word', dir: 'asc' });
    expect(nextColumnSort({ column: 'word', dir: 'asc' }, 'word')).toEqual({ column: 'word', dir: 'desc' });
    expect(nextColumnSort({ column: 'word', dir: 'desc' }, 'word')).toEqual({ column: 'word', dir: 'asc' });
    expect(nextColumnSort({ column: 'word', dir: 'desc' }, 'type')).toEqual({ column: 'type', dir: 'asc' });
  });
});
