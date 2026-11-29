import { PersonCodes, type PersonCode } from '@/data/conjugations';
import type { LessonWord, Step } from '@/data/lesson';
import type { StoredForm } from '@/utils/conjugations';
import type { WordProgress } from '@/utils/word-progress';

let nextId = 1;

/** A lesson word. Ids count up unless given, and the raw `kind` follows `type` unless given. */
export function word(over: Partial<LessonWord> = {}): LessonWord {
  const id = over.id ?? String(nextId++);
  return {
    id,
    word: `Mot${id}`,
    meaning: `meaning ${id}`,
    type: 'Noun',
    rarity: 'common',
    example: '',
    exampleMeaning: '',
    kind: over.kind ?? over.type ?? 'Noun',
    ...over,
  };
}

/** `count` words with distinct meanings, all built from `over`. */
export function words(count: number, over: Partial<LessonWord> = {}): LessonWord[] {
  return Array.from({ length: count }, () => word(over));
}

/** A tested, learning-stage word unless told otherwise. */
export function progress(wordId: string, over: Partial<WordProgress> = {}): WordProgress {
  return {
    wordId,
    strength: 50,
    stage: 'learning',
    timesSeen: 5,
    timesCorrect: 5,
    daysCorrect: 1,
    hardCorrect: 0,
    recentResults: 0,
    recentCount: 0,
    masteredAt: null,
    lastSeenAt: null,
    nextReviewAt: null,
    addedDaysAgo: 30,
    missedDaysAgo: null,
    ...over,
  };
}

/** Progress keyed by word id, as `get_word_progress` returns it. */
export function progressMap(...rows: WordProgress[]): Record<string, WordProgress> {
  return Object.fromEntries(rows.map((p) => [p.wordId, p]));
}

export function storedForm(person: PersonCode, tense: string, form: string): StoredForm {
  return { person, tense, form };
}

/** Every person in every tense of `tenses`, each spelled uniquely ("present-1sg"), so a form names its person and tense. */
export function syntheticForms(tenses: string[], prefix = ''): StoredForm[] {
  return tenses.flatMap((tense) => PersonCodes.map((person) => storedForm(person, tense, `${prefix}${tense}-${person}`)));
}

/** The steps of one kind, typed as that kind. */
export function ofKind<K extends Step['kind']>(steps: Step[], kind: K): (Step & { kind: K })[] {
  return steps.filter((s): s is Step & { kind: K } => s.kind === kind);
}

/** Every word a step asks about, for checking a round asks each word once. */
export function askedWords(steps: Step[]): LessonWord[] {
  return steps.flatMap((s) => {
    switch (s.kind) {
      case 'meet':
      case 'meaning':
      case 'pick':
      case 'listen':
      case 'form':
      case 'sentence':
        return [s.word];
      case 'gender':
        return [s.noun];
      case 'verb':
        return [s.verb];
      case 'match':
        return s.words;
      case 'conjugate':
        return [s.question.verb as LessonWord];
    }
  });
}
