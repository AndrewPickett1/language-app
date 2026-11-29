import { splitForm, type Conjugation } from '@/data/conjugations';
import { Pronouns } from '@/data/pronouns';
import { buildVerbLesson, isVerbModule, verbDrill, withPronoun } from '@/data/verb-lesson';
import { ofKind, word } from '@/test/fixtures';

const French = Pronouns.FR;

/** A present tense from six spellings, or fewer with gaps (undefined). */
function present(infinitive: string, forms: (string | undefined)[]): Conjugation {
  return { forms: { present: forms.map((f) => (f ? splitForm(f, infinitive) : undefined)) } };
}

const verb = (infinitive: string, meaning: string) => word({ word: infinitive, meaning, type: 'Verb', kind: 'Verb' });

describe('withPronoun', () => {
  it("elides je before a vowel or h and nothing else", () => {
    expect(withPronoun('je', 'aime')).toBe("j'aime");
    expect(withPronoun('Je', 'habite')).toBe("J'habite");
    expect(withPronoun('je', 'parle')).toBe('je parle');
    expect(withPronoun('tu', 'aimes')).toBe('tu aimes');
  });
});

describe('isVerbModule', () => {
  it('is true only for a module of verbs', () => {
    expect(isVerbModule([])).toBe(false);
    expect(isVerbModule([verb('Parler', 'to speak'), verb('Manger', 'to eat')])).toBe(true);
    expect(isVerbModule([verb('Parler', 'to speak'), word()])).toBe(false);
  });
});

describe('verbDrill', () => {
  const parler = verb('Parler', 'to speak');
  const forms = present('parler', ['parle', 'parles', 'parle', 'parlons', 'parlez', 'parlent']);

  it('turns each present form into a lesson item that counts toward the verb', () => {
    const drill = verbDrill(parler, forms, French);
    expect(drill).toHaveLength(6);
    for (const f of drill) {
      expect(f.word.formOf).toBe(parler.id);
      expect(f.word.kind).toBe('Conjugation');
      expect(f.word.gender).toBeUndefined();
    }
    expect(drill.map((f) => f.word.id)).toEqual(['1sg', '2sg', '3sg', '1pl', '2pl', '3pl'].map((p) => `${parler.id}-${p}`));
    expect(drill.map((f) => f.form)).toEqual(['parle', 'parles', 'parle', 'parlons', 'parlez', 'parlent']);
  });

  it('writes the English, telling the two yous apart', () => {
    const meanings = verbDrill(parler, forms, French).map((f) => f.word.meaning);
    expect(meanings[0]).toBe('I speak');
    expect(meanings[1]).toBe('you speak (casual)');
    expect(meanings[2]).toMatch(/^(he|she) speaks$/);
    expect(meanings[3]).toBe('we speak');
    expect(meanings[4]).toBe('you speak (polite / plural)');
    expect(meanings[5]).toBe('they speak');
  });

  it('pairs the English pronoun with the French one it picked', () => {
    for (let i = 0; i < 10; i++) {
      const third = verbDrill(parler, forms, French)[2];
      expect(third.word.meaning.startsWith(third.pronoun === 'il' ? 'he' : 'she')).toBe(true);
    }
  });

  it('conjugates irregular and spelling-change English verbs', () => {
    const etre = present('être', ['suis', 'es', 'est', 'sommes', 'êtes', 'sont']);
    const be = verbDrill(verb('Être', 'to be'), etre, French).map((f) => f.word.meaning);
    expect(be[0]).toBe('I am');
    expect(be[2]).toMatch(/^(he|she) is$/);
    expect(be[3]).toBe('we are');
    expect(verbDrill(verb('Aller', 'to go'), forms, French)[2].word.meaning).toMatch(/ goes$/);
    expect(verbDrill(verb('Étudier', 'to study'), forms, French)[2].word.meaning).toMatch(/ studies$/);
    expect(verbDrill(verb('Avoir', 'to have; to own'), forms, French)[2].word.meaning).toMatch(/ has$/);
  });

  it("elides je and keeps the pronoun apart from the form", () => {
    const aimer = present('aimer', ['aime', 'aimes', 'aime', 'aimons', 'aimez', 'aiment']);
    const [first] = verbDrill(verb('Aimer', 'to love'), aimer, French);
    expect(first.word.word).toBe("J'aime");
    expect(first.pronoun).toBe("j'");
    expect(first.form).toBe('aime');
  });

  it("is empty with fewer than four forms, so the module runs as a word lesson", () => {
    expect(verbDrill(parler, present('parler', ['parle', undefined, 'parle', undefined, undefined, 'parlent']), French)).toEqual([]);
    expect(verbDrill(parler, undefined, French)).toEqual([]);
    expect(verbDrill(parler, present('parler', ['parle', undefined, 'parle', 'parlons', 'parlez']), French)).toHaveLength(4);
  });
});

describe('buildVerbLesson', () => {
  const parler = verb('Parler', 'to speak');
  const manger = verb('Manger', 'to eat');
  const drills = [
    { verb: parler, forms: verbDrill(parler, present('parler', ['parle', 'parles', 'parle', 'parlons', 'parlez', 'parlent']), French) },
    { verb: manger, forms: verbDrill(manger, present('manger', ['mange', 'manges', 'mange', 'mangeons', 'mangez', 'mangent']), French) },
  ];

  it('opens on each verb, then meaning, form, pick, listen and match', () => {
    const steps = buildVerbLesson(drills);
    expect(steps.slice(0, 2)).toEqual([expect.objectContaining({ kind: 'verb', verb: parler }), expect.objectContaining({ kind: 'verb', verb: manger })]);
    const counts = (kind: Parameters<typeof ofKind>[1]) => ofKind(steps, kind).length;
    expect(counts('meaning')).toBe(6);
    expect(counts('form')).toBe(4);
    expect(counts('pick')).toBe(4);
    expect(counts('listen')).toBe(3);
    expect(counts('match')).toBe(1);
    const order = ['verb', 'meaning', 'form', 'pick', 'listen', 'match'];
    const kinds = steps.map((s) => order.indexOf(s.kind));
    expect(kinds).toEqual([...kinds].sort((a, b) => a - b));
  });

  it("fills in a form from the same verb's other spellings", () => {
    const drilled = new Map(drills.flatMap((d) => d.forms.map((f) => [f.form, d.verb.id])));
    for (const step of ofKind(buildVerbLesson(drills), 'form')) {
      expect(step.options).toContain(step.form);
      expect(new Set(step.options).size).toBe(step.options.length);
      for (const option of step.options) expect(drilled.get(option)).toBe(step.word.formOf);
    }
  });

  it('asks quizzes on the forms, never on the verbs themselves', () => {
    const verbIds = new Set([parler.id, manger.id]);
    for (const kind of ['meaning', 'pick', 'listen'] as const) {
      for (const step of ofKind(buildVerbLesson(drills), kind)) {
        expect(verbIds).toContain(step.word.formOf);
        expect(step.options).toContain(step.word);
        for (const option of step.options) expect(option.formOf).toBeDefined();
      }
    }
  });
});
