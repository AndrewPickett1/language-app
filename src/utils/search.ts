import { bareWord, type Word } from '@/data/words';

/** Lower case without accents, so "arbol" finds "árbol". */
export function normalize(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * Add a word's search: `q` (already `normalize`d) starts the word (with or without its article) or the
 * English meaning (with or without "to"/"the").
 */
export function matchesPrefix(w: Word, q: string) {
  const meaning = normalize(w.meaning);
  return [normalize(w.word), normalize(bareWord(w.word)), meaning, meaning.replace(/^(to|the|a|an) /, '')].some((s) => s.startsWith(q));
}

/** Lowercases and strips accents one character at a time, so indexes still line up with the original text. */
export function fold(s: string) {
  return s
    .split('')
    .map((c) => c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().charAt(0) || c)
    .join('');
}

/** A meaning as My words shows it: "the cat" → "cat". */
export function shownMeaning(meaning: string) {
  return meaning.replace(/^the /, '');
}

/** My words' search: `needle` (already `fold`ed) appears anywhere in the shown word or meaning. */
export function containsMatch(w: Word, needle: string) {
  return fold(bareWord(w.word)).includes(needle) || fold(shownMeaning(w.meaning)).includes(needle);
}
