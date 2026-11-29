import { buildDailyReview, ReviewPlan } from '@/data/daily-review';
import { getLanguage } from '@/data/languages';
import { askedWords, ofKind, syntheticForms, word, words } from '@/test/fixtures';
import type { StoredForm } from '@/utils/conjugations';

const French = getLanguage('FR');
const noForms = new Map<string, StoredForm[]>();
const plain = (count: number) => words(count, { type: 'Adjective', kind: 'Adjective' });
const deck = () => plain(20);

describe('buildDailyReview', () => {
  it('asks each word once per round, match finale included', () => {
    const pool = plain(17);
    const steps = buildDailyReview(pool, deck(), {}, French, noForms);
    const asked = askedWords(steps).map((w) => w.id);
    expect(asked.sort()).toEqual(pool.map((w) => w.id).sort());
  });

  it('runs the blocks in plan order', () => {
    const pool = [...plain(9), ...words(4, { gender: 'M' }), ...words(4, { type: 'Verb', kind: 'Verb' })];
    const verbForms = new Map(pool.filter((w) => w.type === 'Verb').map((w) => [w.id, syntheticForms(['present'])]));
    const steps = buildDailyReview(pool, deck(), {}, French, verbForms);
    const order = ReviewPlan.map((b) => b.exercise as string);
    const positions = steps.map((s) => order.indexOf(s.kind));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('gives Gender gendered nouns and Conjugate verbs with stored forms', () => {
    const nouns = words(4, { gender: 'F' });
    const verbs = words(4, { type: 'Verb', kind: 'Verb' });
    const pool = [...plain(9), ...nouns, ...verbs];
    const verbForms = new Map(verbs.slice(0, 3).map((w) => [w.id, syntheticForms(['present'])]));
    const steps = buildDailyReview(pool, deck(), {}, French, verbForms);

    const gender = ofKind(steps, 'gender');
    expect(gender).toHaveLength(2);
    for (const step of gender) expect(nouns).toContain(step.noun);

    const conjugate = ofKind(steps, 'conjugate');
    expect(conjugate).toHaveLength(2);
    for (const step of conjugate) expect(verbForms.has(step.question.verb.id)).toBe(true);
  });

  it('skips Gender and Conjugate with no words that fit them', () => {
    const steps = buildDailyReview(plain(17), deck(), {}, French, noForms);
    expect(ofKind(steps, 'gender')).toHaveLength(0);
    expect(ofKind(steps, 'conjugate')).toHaveLength(0);
  });

  it('skips Conjugate when the verb forms failed to load', () => {
    const steps = buildDailyReview([...plain(10), ...words(4, { type: 'Verb', kind: 'Verb' })], deck(), {}, French, noForms);
    expect(ofKind(steps, 'conjugate')).toHaveLength(0);
  });

  it('fills the plan with 17 words: 3 meaning, 2 listen, 2 gender, 2 conjugate, 3 pick and 5 pairs', () => {
    const verbs = words(2, { type: 'Verb', kind: 'Verb' });
    const pool = [...plain(13), ...words(2, { gender: 'M' }), ...verbs];
    const steps = buildDailyReview(pool, deck(), {}, French, new Map(verbs.map((w) => [w.id, syntheticForms(['present'])])));
    expect(steps.map((s) => s.kind)).toEqual([
      'meaning', 'meaning', 'meaning',
      'listen', 'listen',
      'gender', 'gender',
      'conjugate', 'conjugate',
      'pick', 'pick', 'pick',
      'match',
    ]);
    expect(ofKind(steps, 'match')[0].words).toHaveLength(5);
  });

  it('drops the match finale with fewer than three words left for it', () => {
    const pool = plain(6);
    const steps = buildDailyReview(pool, deck(), {}, French, noForms);
    expect(ofKind(steps, 'match')).toHaveLength(0);
    expect(askedWords(steps)).toHaveLength(6);
  });

  it('gives each question four options including the answer', () => {
    const steps = buildDailyReview(plain(17), deck(), {}, French, noForms);
    for (const kind of ['meaning', 'listen', 'pick'] as const) {
      for (const step of ofKind(steps, kind)) {
        expect(step.options).toHaveLength(4);
        expect(step.options).toContain(step.word);
      }
    }
  });

  it("asks a French noun that elides with un/une", () => {
    const ami = word({ word: 'Ami', gender: 'M' });
    const [step] = ofKind(buildDailyReview([...plain(8), ami], deck(), {}, French, noForms), 'gender');
    expect(step).toMatchObject({ noun: ami, indefinite: true });
  });

  it('returns no steps for an empty pool', () => {
    expect(buildDailyReview([], deck(), {}, French, noForms)).toEqual([]);
  });
});
