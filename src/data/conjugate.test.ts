import { buildConjugateRound } from '@/data/conjugate';
import { Pronouns } from '@/data/pronouns';
import { storedForm, syntheticForms, word } from '@/test/fixtures';
import type { StoredForm } from '@/utils/conjugations';

const French = Pronouns.FR;
const verb = () => word({ type: 'Verb', kind: 'Verb' });

describe('buildConjugateRound', () => {
  it('asks one question per verb, skipping verbs with no forms', () => {
    const [a, b, none] = [verb(), verb(), verb()];
    const forms = new Map([
      [a.id, syntheticForms(['present', 'futur'])],
      [b.id, syntheticForms(['present', 'futur'])],
    ]);
    const round = buildConjugateRound([a, none, b], forms, French);
    expect(round.map((q) => q.verb)).toEqual([a, b]);
  });

  it("gives four distinct options, the answer and three of the same verb's forms", () => {
    const v = verb();
    const forms = syntheticForms(['present', 'futur', 'passe_compose']);
    const spellings = forms.map((f) => f.form);
    for (let i = 0; i < 20; i++) {
      const [q] = buildConjugateRound([v], new Map([[v.id, forms]]), French);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.form);
      for (const option of q.options) expect(spellings).toContain(option);
    }
  });

  it('includes one form for the same person and one for the same tense', () => {
    const v = verb();
    const forms = syntheticForms(['present', 'futur', 'passe_compose']);
    const byForm = new Map(forms.map((f) => [f.form, f]));
    for (let i = 0; i < 20; i++) {
      const [q] = buildConjugateRound([v], new Map([[v.id, forms]]), French);
      const answer = byForm.get(q.form)!;
      const wrong = q.options.filter((o) => o !== q.form).map((o) => byForm.get(o)!);
      expect(wrong.some((f) => f.person === answer.person && f.tense !== answer.tense)).toBe(true);
      expect(wrong.some((f) => f.tense === answer.tense && f.person !== answer.person)).toBe(true);
    }
  });

  it('gives a repeated verb a new person and tense each time', () => {
    const v = verb();
    const round = buildConjugateRound(Array(6).fill(v), new Map([[v.id, syntheticForms(['present'])]]), French);
    expect(round).toHaveLength(6);
    expect(new Set(round.map((q) => q.form)).size).toBe(6);
    expect(new Set(round.map((q) => q.key)).size).toBe(6);
  });

  it("tops up a verb with too few forms from other verbs' forms in the same tense", () => {
    const [thin, full] = [verb(), verb()];
    const forms = new Map<string, StoredForm[]>([
      [thin.id, [storedForm('1sg', 'present', 'suis')]],
      [full.id, [...syntheticForms(['present'], 'x-'), ...syntheticForms(['futur'], 'x-')]],
    ]);
    const [q] = buildConjugateRound([thin], forms, French);
    expect(q.form).toBe('suis');
    expect(q.options).toHaveLength(4);
    for (const option of q.options.filter((o) => o !== 'suis')) expect(option).toMatch(/^x-present-/);
  });

  it("elides je before a vowel and keeps the pronoun apart from the form", () => {
    const v = verb();
    const [q] = buildConjugateRound([v], new Map([[v.id, [storedForm('1sg', 'present', 'aime')]]]), French);
    expect(q.phrase).toBe("j'aime");
    expect(q.pronoun).toBe("j'");
    expect(q.tense).toBe('present');
  });

  it('picks one of the pronouns a person covers', () => {
    const v = verb();
    const [q] = buildConjugateRound([v], new Map([[v.id, [storedForm('3sg', 'present', 'parle')]]]), French);
    expect(['il', 'elle']).toContain(q.pronoun);
    expect(q.phrase).toBe(`${q.pronoun} parle`);
  });
});
