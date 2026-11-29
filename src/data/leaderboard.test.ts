import { rankBoard } from '@/data/leaderboard';

const me = { initials: 'AP', streak: 5, collected: 600 };

describe('rankBoard', () => {
  it('ranks everyone by words collected, the learner included', () => {
    const board = rankBoard('all', me);
    expect(board.map((r) => r.rank)).toEqual(board.map((_, i) => i + 1));
    const scores = board.map((r) => r.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(board.filter((r) => r.me)).toEqual([expect.objectContaining({ name: 'You', initials: 'AP', streak: 5, score: 600 })]);
  });

  it('puts the learner first once they have the most words', () => {
    expect(rankBoard('all', { ...me, collected: 99999 })[0]).toMatchObject({ rank: 1, me: true });
  });

  it("ranks the week by this week's words", () => {
    const week = rankBoard('week', me);
    expect(week.find((r) => r.me)?.score).not.toBe(600);
    const scores = week.map((r) => r.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it('shows only friends and the learner on the friends board', () => {
    const friends = rankBoard('friends', me);
    expect(friends.length).toBeLessThan(rankBoard('all', me).length);
    expect(friends.some((r) => r.me)).toBe(true);
    expect(friends.map((r) => r.name)).not.toContain('Mia');
  });
});
