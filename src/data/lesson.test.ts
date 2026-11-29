import { getLanguage } from '@/data/languages';
import { articleFor, buildLesson, display, distractors, elides, gloss, lowerFirst, shuffle, withoutListening, type Step } from '@/data/lesson';
import { ofKind, word, words } from '@/test/fixtures';

const French = getLanguage('FR');
const Spanish = getLanguage('ES');
const German = getLanguage('DE');

describe('shuffle', () => {
  it('keeps every item and leaves the input alone', () => {
    const items = [1, 2, 3, 4, 5, 6];
    const out = shuffle(items);
    expect(out).not.toBe(items);
    expect([...out].sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('lowerFirst', () => {
  it('lower-cases only the first letter', () => {
    expect(lowerFirst('Maison')).toBe('maison');
    expect(lowerFirst('New York')).toBe('new York');
    expect(lowerFirst('')).toBe('');
  });
});

describe('gloss', () => {
  it('keeps the first sense', () => {
    expect(gloss(word({ meaning: 'Hello; good morning' }))).toBe('Hello');
  });

  it("keeps an article's gender note so un and une differ", () => {
    expect(gloss(word({ kind: 'Article', meaning: 'a; one (masculine)' }))).toBe('a (masculine)');
    expect(gloss(word({ kind: 'Article', meaning: 'the (feminine)' }))).toBe('the (feminine)');
  });

  it('adds no note to other words', () => {
    expect(gloss(word({ kind: 'Noun', meaning: 'bank; shore (river)' }))).toBe('bank');
  });
});

describe('elides and articleFor', () => {
  it("drops le/la to l' before a vowel or a silent h", () => {
    expect(elides(word({ word: 'Ami' }))).toBe(true);
    expect(elides(word({ word: 'Hôtel' }))).toBe(true);
    expect(elides(word({ word: 'Maison' }))).toBe(false);
  });

  it('keeps le/la before an aspirated h', () => {
    expect(elides(word({ word: 'Haricot' }))).toBe(false);
    expect(articleFor(word({ word: 'Hibou', gender: 'M' }))).toBe('le');
  });

  it('picks the article from the gender', () => {
    expect(articleFor(word({ word: 'Maison', gender: 'F' }))).toBe('la');
    expect(articleFor(word({ word: 'Chat', gender: 'M' }))).toBe('le');
    expect(articleFor(word({ word: 'Ami', gender: 'M' }))).toBe("l'");
    expect(articleFor(word({ word: 'Ami', gender: 'M' }), true)).toBe('un');
    expect(articleFor(word({ word: 'Maison', gender: 'F' }), true)).toBe('une');
  });
});

describe('display', () => {
  it('adds the French article to a gendered noun', () => {
    expect(display(word({ word: 'Maison', gender: 'F' }), French)).toBe('la maison');
    expect(display(word({ word: 'Ami', gender: 'M' }), French)).toBe("l'ami");
    expect(display(word({ word: 'Maison', gender: 'F' }), French, true)).toBe('une maison');
  });

  it("uses the other languages' articles", () => {
    expect(display(word({ word: 'Perro', gender: 'M' }), Spanish)).toBe('el perro');
    expect(display(word({ word: 'Hund', gender: 'M' }), German)).toBe('der Hund');
  });

  it('lower-cases words with no gender, except German nouns', () => {
    expect(display(word({ word: 'Bonjour', kind: 'Phrase' }), French)).toBe('bonjour');
    expect(display(word({ word: 'Mädchen', kind: 'Noun' }), German)).toBe('Mädchen');
  });
});

describe('distractors', () => {
  const text = (w: { word: string }) => w.word;

  it('gives three wrong answers, never the answer and never the same text twice', () => {
    const answer = word({ word: 'Chat' });
    const deck = [word({ word: 'chat' }), word({ word: 'Chien' }), word({ word: 'Chien' }), word({ word: 'Lapin' }), word({ word: 'Oiseau' })];
    const out = distractors(answer, [answer], deck, text);
    expect(out).toHaveLength(3);
    const texts = out.map((w) => w.word.toLowerCase());
    expect(texts).not.toContain('chat');
    expect(new Set(texts).size).toBe(3);
  });

  it("prefers the lesson's own words of the same kind", () => {
    const answer = word({ kind: 'Verb', type: 'Verb' });
    const lesson = [answer, ...words(3, { kind: 'Verb', type: 'Verb' })];
    const deck = words(10, { kind: 'Verb', type: 'Verb' });
    expect(distractors(answer, lesson, deck, text).map((w) => w.id).sort()).toEqual(lesson.slice(1).map((w) => w.id).sort());
  });

  it('falls back to other kinds when the same kind runs out', () => {
    const answer = word({ kind: 'Verb', type: 'Verb' });
    const deck = words(3, { kind: 'Adjective', type: 'Adjective' });
    expect(distractors(answer, [answer], deck, text)).toHaveLength(3);
  });

  it('returns fewer when there are not enough words', () => {
    const answer = word();
    expect(distractors(answer, [answer, word()], [], text)).toHaveLength(1);
  });
});

describe('withoutListening', () => {
  it('turns Listen & pick into Pick the word from the given step on', () => {
    const w = word();
    const steps: Step[] = [
      { key: 'listen-0', kind: 'listen', word: w, options: [w] },
      { key: 'meet-1', kind: 'meet', word: w },
      { key: 'listen-2', kind: 'listen', word: w, options: [w] },
    ];
    const out = withoutListening(steps, 1);
    expect(out.map((s) => s.kind)).toEqual(['listen', 'meet', 'pick']);
    expect(out[2]).toMatchObject({ key: 'listen-2-pick', word: w, options: [w] });
    expect(out[1]).toBe(steps[1]);
  });
});

describe('buildLesson', () => {
  const nouns = (count: number) => words(count, { gender: 'F' });

  it('meets words three at a time, each group followed by its meaning quiz', () => {
    const lessonWords = nouns(6);
    const steps = buildLesson(lessonWords, words(10), French);
    const kinds = steps.map((s) => s.kind);
    expect(kinds.slice(0, 12)).toEqual(['meet', 'meet', 'meet', 'meaning', 'meaning', 'meaning', 'meet', 'meet', 'meet', 'meaning', 'meaning', 'meaning']);
    expect(ofKind(steps, 'meet').map((s) => s.word.id)).toEqual(lessonWords.map((w) => w.id));
    // The quiz after a group asks that group's words.
    expect(ofKind(steps, 'meaning').slice(0, 3).map((s) => s.word.id).sort()).toEqual(lessonWords.slice(0, 3).map((w) => w.id).sort());
  });

  it('then picks the word, listens, practises gender and ends on match pairs', () => {
    const steps = buildLesson(nouns(6), words(10), French);
    const kinds = steps.slice(12).map((s) => s.kind);
    expect(kinds).toEqual(['pick', 'pick', 'pick', 'pick', 'listen', 'listen', 'listen', 'gender', 'gender', 'gender', 'gender', 'match']);
    expect(ofKind(steps, 'match')[0].words).toHaveLength(5);
  });

  it('gives every quiz four distinct options including the answer', () => {
    const steps = buildLesson(nouns(6), words(10), French);
    for (const kind of ['meaning', 'pick', 'listen'] as const) {
      for (const step of ofKind(steps, kind)) {
        expect(step.options).toHaveLength(4);
        expect(step.options).toContain(step.word);
        expect(new Set(step.options.map((o) => o.id)).size).toBe(4);
      }
    }
  });

  it('gives every step a unique key', () => {
    const steps = buildLesson(nouns(6), words(10), French);
    expect(new Set(steps.map((s) => s.key)).size).toBe(steps.length);
  });

  it('skips gender for a lesson with no gendered nouns', () => {
    const steps = buildLesson(words(4, { type: 'Verb', kind: 'Verb' }), words(10), French);
    expect(ofKind(steps, 'gender')).toHaveLength(0);
  });

  it('uses un/une before a vowel, where le and la both read l\'', () => {
    const steps = buildLesson([word({ word: 'Ami', gender: 'M' }), ...nouns(3)], words(10), French);
    for (const step of ofKind(steps, 'gender')) expect(step.indefinite).toBe(step.noun.word === 'Ami');
  });

  it('practises an articles module on deck nouns, alternating le/la and un/une', () => {
    const articles = [word({ kind: 'Article', meaning: 'the (masculine)' }), word({ kind: 'Article', meaning: 'the (feminine)' }), word({ kind: 'Article', meaning: 'a (masculine)' })];
    const deck = nouns(8);
    const gender = ofKind(buildLesson(articles, deck, French), 'gender');
    expect(gender).toHaveLength(6);
    for (const step of gender) expect(deck).toContain(step.noun);
    expect(gender.map((s) => s.indefinite)).toEqual([false, true, false, true, false, true]);
  });

  it('gives match pairs one word per meaning, and skips it with fewer than three', () => {
    const same = words(4, { meaning: 'hello; hi' });
    expect(ofKind(buildLesson(same, words(10), French), 'match')).toHaveLength(0);

    const mixed = [...same, ...words(2)];
    const match = ofKind(buildLesson(mixed, words(10), French), 'match');
    expect(match).toHaveLength(1);
    expect(match[0].words).toHaveLength(3);
  });
});
