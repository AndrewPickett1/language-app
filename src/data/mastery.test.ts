import { decodeRecent, hasMastered, masteryRules, masteryTip, recentRight, reviewCaption, stageA11y, stageSubLabel } from '@/data/mastery';
import { progress } from '@/test/fixtures';

describe('decodeRecent', () => {
  it('lists answers oldest first, with bit 0 the newest', () => {
    expect(decodeRecent(0b110, 3)).toEqual([true, true, false]);
    expect(decodeRecent(0b001, 3)).toEqual([false, false, true]);
    expect(decodeRecent(0, 0)).toEqual([]);
  });
});

describe('recentRight', () => {
  it('counts right answers among the last 8 only', () => {
    expect(recentRight(0b1011)).toBe(3);
    expect(recentRight(0b1_1111_1111)).toBe(8);
    expect(recentRight(0)).toBe(0);
  });
});

describe('hasMastered', () => {
  it('holds for mastered and rusty words', () => {
    expect(hasMastered('mastered')).toBe(true);
    expect(hasMastered('rusty')).toBe(true);
    expect(hasMastered('strong')).toBe(false);
  });
});

describe('masteryRules and masteryTip', () => {
  it('reports how far the word is with each rule', () => {
    const rules = masteryRules(progress('1', { strength: 92, daysCorrect: 3, hardCorrect: 1, recentResults: 0b1111_1110 }));
    expect(rules.map((r) => [r.have, r.need, r.met])).toEqual([
      [92, 90, true],
      [3, 3, true],
      [1, 2, false],
      [7, 7, true],
    ]);
    expect(masteryTip(rules)).toBe('One step left: type or build it once more to master it!');
  });

  it('nudges differently with none or several rules left', () => {
    const met = masteryRules(progress('1', { strength: 95, daysCorrect: 3, hardCorrect: 2, recentResults: 0xff }));
    expect(masteryTip(met)).toBe('Answer it once more to master it!');
    expect(masteryTip(masteryRules(progress('1', { strength: 10 })))).toMatch(/^Keep practising/);
  });
});

describe('stage labels', () => {
  it('says what the ring shows', () => {
    expect(stageSubLabel({ stage: 'new', strength: 0 })).toBe('not tested yet');
    expect(stageSubLabel({ stage: 'rusty', strength: 40 })).toBe('review me');
    expect(stageSubLabel({ stage: 'strong', strength: 92 })).toBe('almost mastered');
    expect(stageSubLabel({ stage: 'strong', strength: 76 })).toBe('76 / 100');
  });

  it('reads the ring to a screen reader', () => {
    expect(stageA11y({ stage: 'strong', strength: 76 })).toBe('Strong, strength 76 of 100');
    expect(stageA11y({ stage: 'new', strength: 0 })).toBe('New, not tested yet');
  });
});

describe('reviewCaption', () => {
  const now = new Date(2026, 0, 10, 12).getTime();
  const on = (day: number, hour = 9) => new Date(2026, 0, day, hour);

  it('is empty with no review scheduled', () => {
    expect(reviewCaption(null, now)).toBeNull();
  });

  it('is ready once the review is due, or due later today', () => {
    expect(reviewCaption(on(9), now)).toBe('Ready to review');
    expect(reviewCaption(on(10, 18), now)).toBe('Ready to review');
  });

  it('counts days, then weeks', () => {
    expect(reviewCaption(on(11), now)).toBe('Next review tomorrow');
    expect(reviewCaption(on(13), now)).toBe('Next review in 3 days');
    expect(reviewCaption(on(23), now)).toBe('Next review in 13 days');
    expect(reviewCaption(on(24), now)).toBe('Next review in 2 weeks');
  });
});
