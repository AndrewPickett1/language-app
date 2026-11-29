import { hasChanged, masteryRewards } from '@/data/mastery';
import type { WordChange } from '@/utils/word-stats';

describe('masteryRewards', () => {
  it('gives the first pullsGranted words a pull, in order', () => {
    const rewards = masteryRewards(['a', 'b', 'c'], { pullsGranted: 2, guaranteesGranted: 0, masteredTotal: 3 });
    expect(rewards).toEqual({
      a: { pull: true, guarantee: false, total: 1 },
      b: { pull: true, guarantee: false, total: 2 },
      c: { pull: false, guarantee: false, total: 3 },
    });
  });

  it('gives the guaranteed Rare to the word that reached a multiple of 10', () => {
    const rewards = masteryRewards(['a', 'b', 'c'], { pullsGranted: 3, guaranteesGranted: 1, masteredTotal: 11 });
    expect([rewards.a.total, rewards.b.total, rewards.c.total]).toEqual([9, 10, 11]);
    expect([rewards.a.guarantee, rewards.b.guarantee, rewards.c.guarantee]).toEqual([false, true, false]);
  });

  it('gives no guarantee when the server granted none', () => {
    const rewards = masteryRewards(['a'], { pullsGranted: 1, guaranteesGranted: 0, masteredTotal: 10 });
    expect(rewards.a).toEqual({ pull: true, guarantee: false, total: 10 });
  });

  it('is empty with nothing mastered', () => {
    expect(masteryRewards([], { pullsGranted: 0, guaranteesGranted: 0, masteredTotal: 4 })).toEqual({});
  });
});

describe('hasChanged', () => {
  const same: WordChange = { wordId: '1', oldStage: 'learning', newStage: 'learning', oldStrength: 30, newStrength: 30, newlyMastered: false };

  it('is false when nothing moved', () => {
    expect(hasChanged(same)).toBe(false);
  });

  it('is true when the strength, the stage or mastery changed', () => {
    expect(hasChanged({ ...same, newStrength: 35 })).toBe(true);
    expect(hasChanged({ ...same, newStage: 'familiar' })).toBe(true);
    expect(hasChanged({ ...same, newlyMastered: true })).toBe(true);
  });
});
