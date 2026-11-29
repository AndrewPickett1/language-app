import type { Language } from '@/data/languages';
import { lowerFirst, shuffle, type LessonWord } from '@/data/lesson';

/** An approved sentence that uses one of the learner's words, from `sentences` (through `sentence_words`). */
export type Sentence = { id: string; text: string; translation: string };

/** Build the sentence: the English to translate, and tiles to put in order. */
export type SentenceQuestion = {
  sentence: Sentence;
  /** The sentence's tiles in order ("L'", "homme", "est", "grand"). */
  answer: string[];
  /** The answer's tiles and a few wrong ones, shuffled. */
  bank: string[];
};

/** A sentence is worth building with at least this many tiles, and fits on screen with at most this many. */
const MinTiles = 2;
const MaxTiles = 8;
const WrongTiles = 3;

const Letters = 'A-Za-z0-9À-ÖØ-öø-ÿŒœ';
/** Punctuation at either end of a word ("grand.", "¿Dónde", "«Oui»"). Apostrophes stay, so "l'" keeps its own. */
const Edges = new RegExp(`^[^${Letters}']+|[^${Letters}']+$`, 'g');
/** French elisions get a tile of their own ("L'homme" → "L'", "homme"). aujourd'hui and quelqu'un stay whole. */
const Elision = new RegExp(`^(l|j|c|d|m|t|s|n|qu|jusqu|lorsqu|puisqu)'(?=[${Letters}])`, 'i');

/** The tiles of `text`, in order: one per word, elisions split off, punctuation dropped. */
export function sentenceTiles(text: string): string[] {
  return text
    .replace(/’/g, "'")
    .split(/\s+/)
    .flatMap((raw) => {
      const token = raw.replace(Edges, '');
      if (!token) return [];
      const elided = token.match(Elision)?.[0];
      return elided ? [elided, token.slice(elided.length)] : [token];
    });
}

/** Whether `text` makes a good Build the sentence question. */
export function buildable(sentence: Sentence) {
  const n = sentenceTiles(sentence.text).length;
  return n >= MinTiles && n <= MaxTiles && sentence.translation.trim().length > 0;
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Whether the tiles the learner placed spell the answer. Case doesn't count, so a repeated tile can go either way. */
export function isRightBuild(placed: string[], answer: string[]) {
  return placed.length === answer.length && placed.every((tile, i) => same(tile, answer[i]));
}

/** Articles a wrong tile can swap in for: le for la, un for une. */
function articleSwaps(language: Language): [string, string][] {
  const swaps: [string, string][] = [[language.articles.M, language.articles.F]];
  if (language.code === 'FR') swaps.push(['un', 'une']);
  return swaps;
}

const capitalLike = (tile: string, model: string) => (model[0] === model[0].toUpperCase() ? tile.charAt(0).toUpperCase() + tile.slice(1) : tile);

/**
 * Up to three wrong tiles for `answer`: the other article for one it uses (la for le), then other words, from the
 * review's own words first and preferring the same kind of word as `word`. None reads like a tile of the answer.
 */
function wrongTiles(word: LessonWord, answer: string[], review: LessonWord[], deck: LessonWord[], language: Language) {
  const out: string[] = [];
  const taken = (tile: string) => [...answer, ...out].some((t) => same(t, tile));

  for (const tile of shuffle(answer)) {
    const swap = articleSwaps(language).find((pair) => pair.some((a) => same(a, tile)));
    const other = swap?.find((a) => !same(a, tile));
    if (other && !taken(other)) {
      out.push(capitalLike(other, tile));
      break;
    }
  }

  // German nouns keep their capital; every other word reads lower-case inside a sentence.
  const text = (w: LessonWord) => (language.code === 'DE' && w.kind === 'Noun' ? w.word : lowerFirst(w.word));
  const others = [...review, ...deck].filter((w) => w.id !== word.id && !/\s/.test(w.word.trim()));
  const pool = [...shuffle(others.filter((w) => w.kind === word.kind)), ...shuffle(others)];
  for (const w of pool) {
    if (out.length >= WrongTiles) break;
    const tile = text(w).trim();
    if (tile && !taken(tile)) out.push(tile);
  }
  return out;
}

/**
 * A Build the sentence question on `word`, from one of its `sentences` picked at random, or undefined when none is
 * buildable. `review` (the round's words) and `deck` (the language's) supply the wrong tiles.
 */
export function buildSentenceQuestion(
  word: LessonWord,
  sentences: Sentence[],
  review: LessonWord[],
  deck: LessonWord[],
  language: Language
): SentenceQuestion | undefined {
  const [sentence] = shuffle(sentences.filter(buildable));
  if (!sentence) return undefined;
  const answer = sentenceTiles(sentence.text);
  return { sentence, answer, bank: shuffle([...answer, ...wrongTiles(word, answer, review, deck, language)]) };
}
