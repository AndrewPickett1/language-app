import { rankWords, selectStudyWords, sessionSize } from '@/data/study-words';
import { progress, progressMap, word, words } from '@/test/fixtures';

const ids = (list: { id: string }[]) => list.map((w) => w.id);

describe('rankWords', () => {
  it('orders the tiers: recent miss, fresh, often wrong, learning, rusty, then mastered', () => {
    const [mastered, rusty, learning, oftenWrong, fresh, recentMiss] = words(6);
    const p = progressMap(
      progress(mastered.id, { stage: 'mastered', strength: 95 }),
      progress(rusty.id, { stage: 'rusty', strength: 50 }),
      progress(learning.id),
      progress(oftenWrong.id, { timesSeen: 5, timesCorrect: 2 }),
      progress(fresh.id, { stage: 'new', timesSeen: 0, timesCorrect: 0, addedDaysAgo: 3 }),
      progress(recentMiss.id, { missedDaysAgo: 2 })
    );
    expect(ids(rankWords([mastered, rusty, learning, oftenWrong, fresh, recentMiss], p))).toEqual(ids([recentMiss, fresh, oftenWrong, learning, rusty, mastered]));
  });

  it("doesn't count a miss from today or from more than 3 days ago as recent", () => {
    const [today, old, recent] = words(3);
    const p = progressMap(progress(today.id, { missedDaysAgo: 0 }), progress(old.id, { missedDaysAgo: 4 }), progress(recent.id, { missedDaysAgo: 3 }));
    expect(rankWords([today, old, recent], p)[0]).toBe(recent);
  });

  it('treats a word with no progress row as fresh', () => {
    const [known, unseen] = words(2);
    expect(rankWords([known, unseen], progressMap(progress(known.id)))).toEqual([unseen, known]);
  });

  it('orders within a tier: older misses later, more misses first, weaker rusty words first', () => {
    const [a, b] = words(2);
    expect(rankWords([a, b], progressMap(progress(a.id, { missedDaysAgo: 3 }), progress(b.id, { missedDaysAgo: 1 })))).toEqual([b, a]);
    expect(rankWords([a, b], progressMap(progress(a.id, { timesSeen: 6, timesCorrect: 4 }), progress(b.id, { timesSeen: 6, timesCorrect: 2 })))).toEqual([b, a]);
    expect(rankWords([a, b], progressMap(progress(a.id, { stage: 'rusty', strength: 55 }), progress(b.id, { stage: 'rusty', strength: 20 })))).toEqual([b, a]);
  });

  it('needs at least two misses and a 30% miss rate to count as often wrong', () => {
    const [oneMiss, lowRate, fresh] = words(3);
    const p = progressMap(
      progress(oneMiss.id, { timesSeen: 2, timesCorrect: 1 }),
      progress(lowRate.id, { timesSeen: 10, timesCorrect: 8 }),
      progress(fresh.id, { stage: 'new', timesSeen: 0, timesCorrect: 0, addedDaysAgo: 30 })
    );
    // None of them are often wrong (and the old untested word isn't fresh), so all three are learning: any order.
    expect(rankWords([oneMiss, lowRate, fresh], p)).toHaveLength(3);
    const oftenWrong = word();
    p[oftenWrong.id] = progress(oftenWrong.id, { timesSeen: 6, timesCorrect: 4 });
    expect(rankWords([oneMiss, lowRate, fresh, oftenWrong], p)[0]).toBe(oftenWrong);
  });
});

describe('sessionSize', () => {
  it("reads each exercise's count", () => {
    expect(sessionSize('flashcards')).toBe(10);
    expect(sessionSize('matching')).toBe(5);
    expect(sessionSize('gender')).toBe(10);
    expect(sessionSize('conjugate')).toBe(10);
    expect(sessionSize('review')).toBe(17);
  });
});

describe('selectStudyWords', () => {
  it('asks at most the session size', () => {
    expect(selectStudyWords('review', words(30), {})).toHaveLength(17);
    expect(selectStudyWords('gender', words(30), {})).toHaveLength(10);
  });

  it('leaves mastered words out when there are enough others', () => {
    const pool = words(6);
    const mastered = pool.slice(0, 2);
    const p = progressMap(...mastered.map((w) => progress(w.id, { stage: 'mastered' })));
    const picked = selectStudyWords('review', pool, p);
    expect(picked).toHaveLength(4);
    for (const w of mastered) expect(picked).not.toContain(w);
  });

  it("tops up with mastered words when there aren't enough to run", () => {
    const pool = words(3);
    const p = progressMap(progress(pool[1].id, { stage: 'mastered', strength: 95 }), progress(pool[2].id, { stage: 'mastered', strength: 92 }));
    // Matching needs 2 words: the unmastered one and the weakest mastered one.
    expect(ids(selectStudyWords('matching', pool, p)).sort()).toEqual(ids([pool[0], pool[2]]).sort());
  });

  it('asks only the picked words, mastered ones too', () => {
    const pool = words(5);
    const p = progressMap(progress(pool[0].id, { stage: 'mastered' }));
    const picked = selectStudyWords('gender', pool, p, { onlyIds: [pool[0].id, pool[1].id] });
    expect(ids(picked).sort()).toEqual(ids(pool.slice(0, 2)).sort());
  });

  it("ignores picked ids the learner doesn't own", () => {
    expect(selectStudyWords('gender', words(3), {}, { onlyIds: ['nope'] })).toHaveLength(3);
  });

  it('asks the focus word first, even when mastered', () => {
    const pool = words(12);
    const focus = pool[7];
    const picked = selectStudyWords('gender', pool, progressMap(progress(focus.id, { stage: 'mastered' })), { focusId: focus.id });
    expect(picked[0]).toBe(focus);
    expect(picked).toHaveLength(10);
    expect(picked.filter((w) => w === focus)).toHaveLength(1);
  });

  it('gives Matching one word per meaning, keeping the focus word', () => {
    const pool = [...words(3, { meaning: 'the cat' }), ...words(3)];
    const focus = pool[1];
    const picked = selectStudyWords('matching', pool, {}, { focusId: focus.id });
    expect(picked[0]).toBe(focus);
    expect(picked).toHaveLength(4);
    expect(new Set(picked.map((w) => w.meaning)).size).toBe(4);
  });

  it('repeats words to fill a short Flashcards session', () => {
    const pool = words(3);
    const picked = selectStudyWords('flashcards', pool, {});
    expect(picked).toHaveLength(6);
    for (const w of pool) expect(picked.filter((p) => p === w)).toHaveLength(2);
    expect(selectStudyWords('flashcards', words(7), {})).toHaveLength(10);
  });

  it('fills a Conjugate round of 10 from a single verb', () => {
    const verb = word({ type: 'Verb', kind: 'Verb' });
    expect(selectStudyWords('conjugate', [verb], {})).toEqual(Array(10).fill(verb));
  });

  it('returns nothing for an empty pool', () => {
    expect(selectStudyWords('flashcards', [], {})).toEqual([]);
  });
});
