import { buildConjugateRound } from '@/data/conjugate';
import type { Language } from '@/data/languages';
import { display, distractors, elides, gloss, isGendered, MatchPairs, shuffle, type LessonWord, type Step } from '@/data/lesson';
import { Pronouns } from '@/data/pronouns';
import { buildable, buildSentenceQuestion, type Sentence } from '@/data/sentence-builder';
import type { StoredForm } from '@/utils/conjugations';

/** The exercises a Daily Review can use. Each is a lesson step type, drawn by the same components. */
export type ReviewExercise = 'meaning' | 'listen' | 'gender' | 'conjugate' | 'pick' | 'sentence' | 'match';

type Block = {
  exercise: ReviewExercise;
  /** Questions of this exercise, or pairs for `match`. */
  count: number;
};

/**
 * Which exercises a Daily Review uses, and in what order. Change a review by editing this list: blocks run
 * top to bottom, and each asks `count` questions. `match` is a finale on the review's own words.
 */
export const ReviewPlan: Block[] = [
  { exercise: 'meaning', count: 3 },
  { exercise: 'listen', count: 2 },
  { exercise: 'gender', count: 2 },
  { exercise: 'conjugate', count: 2 },
  { exercise: 'pick', count: 3 },
  { exercise: 'sentence', count: 2 },
  { exercise: 'match', count: MatchPairs },
];

const AnyWord = () => true;

/**
 * Which words an exercise can ask. Gender needs a masculine or feminine noun, Conjugate a verb with stored forms,
 * and Build the sentence a word with a sentence to build.
 */
function fitsFor(verbForms: Map<string, StoredForm[]>, sentences: Map<string, Sentence[]>): Record<ReviewExercise, (word: LessonWord) => boolean> {
  return {
    meaning: AnyWord,
    listen: AnyWord,
    gender: isGendered,
    conjugate: (word) => word.type === 'Verb' && verbForms.has(word.id),
    pick: AnyWord,
    sentence: (word) => (sentences.get(word.id) ?? []).some(buildable),
    match: AnyWord,
  };
}

/** A match finale needs at least this many pairs. */
const MinPairs = 3;

/**
 * Plans one round of the Daily Review on `words`, the learner's words already picked for it by
 * `selectStudyWords('review', …)` (rusty, recently missed and weaker words first). `ReviewPlan` decides the exercises
 * and their order. Every word is asked once per round (only a wrong answer brings it back, at the end), match
 * finale included. Exercises with rules (Gender, Conjugate, Build the sentence) get their words first, the other
 * questions share the rest, then the match finale takes words no question asked. Any word still left over is asked
 * in the first exercise every word fits, so a word with no sentence is asked another way. A plan block with no
 * words to ask is skipped.
 * `deck` is the language's whole word list, for wrong answers, `verbForms` the stored forms of the learner's
 * verbs (`fetchVerbForms`), for Conjugate, and `sentences` the round's words' sentences (`fetchSentences`), for
 * Build the sentence. Without them those blocks are skipped.
 */
export function buildDailyReview(
  words: LessonWord[],
  deck: LessonWord[],
  language: Language,
  verbForms: Map<string, StoredForm[]>,
  sentences: Map<string, Sentence[]>
): Step[] {
  const Fits = fitsFor(verbForms, sentences);
  const used = new Set<string>();
  const unused = () => words.filter((w) => !used.has(w.id));
  const take = (exercise: ReviewExercise, count: number) => {
    const out = unused()
      .filter(Fits[exercise])
      .slice(0, count);
    for (const word of out) used.add(word.id);
    return out;
  };

  const questions = ReviewPlan.filter((b) => b.exercise !== 'match');
  const picked = new Map<Block, LessonWord[]>();
  const open = (b: Block) => Fits[b.exercise] === AnyWord;
  for (const block of [...questions.filter((b) => !open(b)), ...questions.filter(open)]) {
    picked.set(block, take(block.exercise, block.count));
  }
  const finale = ReviewPlan.find((b) => b.exercise === 'match');
  let pairs = finale ? matchPairs(unused(), finale.count) : [];
  if (pairs.length < MinPairs) pairs = [];
  for (const word of pairs) used.add(word.id);
  const spill = questions.find(open);
  if (spill) picked.set(spill, [...(picked.get(spill) ?? []), ...unused()]);

  const steps: Step[] = [];
  let n = 0;
  const key = (kind: string) => `${kind}-${n++}`;
  for (const block of ReviewPlan) {
    if (block.exercise === 'match') {
      if (pairs.length > 0) steps.push({ key: key('match'), kind: 'match', words: pairs });
      continue;
    }
    if (block.exercise === 'conjugate') {
      for (const question of buildConjugateRound(picked.get(block) ?? [], verbForms, Pronouns[language.code])) {
        steps.push({ key: key('conjugate'), kind: 'conjugate', question });
      }
      continue;
    }
    if (block.exercise === 'sentence') {
      for (const word of shuffle(picked.get(block) ?? [])) {
        const question = buildSentenceQuestion(word, sentences.get(word.id) ?? [], words, deck, language);
        if (question) steps.push({ key: key('sentence'), kind: 'sentence', word, question });
      }
      continue;
    }
    for (const word of shuffle(picked.get(block) ?? [])) {
      if (block.exercise === 'gender') {
        // le/la can't be told apart before a vowel (l'ami), so those use un/une.
        steps.push({ key: key('gender'), kind: 'gender', noun: word, indefinite: language.code === 'FR' && elides(word) });
      } else {
        const text = block.exercise === 'meaning' ? gloss : (w: LessonWord) => display(w, language);
        const options = shuffle([word, ...distractors(word, words, deck, text)]);
        steps.push({ key: key(block.exercise), kind: block.exercise, word, options });
      }
    }
  }
  return steps;
}

/** Up to `count` of the review's words, one per meaning, so no two English tiles read the same. */
function matchPairs(words: LessonWord[], count: number) {
  const pairs: LessonWord[] = [];
  for (const word of shuffle(words)) {
    if (pairs.length < count && !pairs.some((w) => gloss(w).toLowerCase() === gloss(word).toLowerCase())) pairs.push(word);
  }
  return pairs;
}
