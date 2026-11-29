import { buildLevelMap, currentUnit, unitProgress, unitStars, type ModuleRow } from '@/data/level-map';

let nextId = 1;

function row(level: number, position: number, over: Partial<ModuleRow> & { bestScore?: number | null; levelDone?: boolean } = {}): ModuleRow {
  const { bestScore, levelDone, ...rest } = over;
  return {
    id: nextId++,
    position,
    level: { number: level, title: `Level ${level}`, done: levelDone ? [{ completed_at: '2026-01-01' }] : [] },
    title: `Module ${level}.${position}`,
    description: null,
    module_type: 'Exercise',
    words: [{ count: 5 }],
    done: bestScore === undefined ? [] : [{ best_score: bestScore }],
    ...rest,
  };
}

describe('buildLevelMap', () => {
  it('groups modules by level, in level and position order', () => {
    const units = buildLevelMap([row(2, 1), row(1, 2), row(1, 1), row(2, 0)]);
    expect(units.map((u) => u.number)).toEqual([1, 2]);
    expect(units[0].modules.map((m) => m.name)).toEqual(['Module 1.1', 'Module 1.2']);
    expect(units[1].modules.map((m) => m.name)).toEqual(['Module 2.0', 'Module 2.1']);
    expect(units[1].title).toBe('Level 2');
  });

  it('marks finished modules done, the first unfinished one current and the rest locked', () => {
    const [unit1, unit2] = buildLevelMap([row(1, 1, { bestScore: 100 }), row(1, 2, { bestScore: 80 }), row(1, 3), row(2, 1)]);
    expect(unit1.modules.map((m) => m.status)).toEqual(['done', 'done', 'current']);
    expect(unit2.modules.map((m) => m.status)).toEqual(['locked']);
  });

  it('has no current module once everything is done', () => {
    const units = buildLevelMap([row(1, 1, { bestScore: 90 }), row(1, 2, { bestScore: 90 })]);
    expect(units[0].modules.every((m) => m.status === 'done')).toBe(true);
  });

  it('gives stars from best accuracy, and three for a scoreless lesson', () => {
    const scores = [100, 90, 89, 70, 69, 0, null];
    const [unit] = buildLevelMap(scores.map((s, i) => row(1, i, { bestScore: s })));
    expect(unit.modules.map((m) => m.stars)).toEqual([3, 3, 2, 2, 1, 1, 3]);
    expect(buildLevelMap([row(1, 1)])[0].modules[0].stars).toBeUndefined();
  });

  it('reads the level as completed from its user_levels row', () => {
    const [unit] = buildLevelMap([row(1, 1, { levelDone: true })]);
    expect(unit.completed).toBe(true);
    expect(buildLevelMap([row(1, 1)])[0].completed).toBe(false);
  });

  it('defaults a missing module type to Exercise and a missing word count to 0', () => {
    const [m] = buildLevelMap([row(1, 1, { module_type: null, words: [] })])[0].modules;
    expect(m.type).toBe('Exercise');
    expect(m.wordCount).toBe(0);
  });

  it('lays modules out bottom to top, numbered from 1', () => {
    const [unit] = buildLevelMap([row(1, 1), row(1, 2), row(1, 3)]);
    expect(unit.modules.map((m) => m.glyph)).toEqual(['1', '2', '3']);
    const ys = unit.modules.map((m) => m.y);
    expect(ys).toEqual([...ys].sort((a, b) => b - a));
    for (const m of unit.modules) {
      expect(m.y).toBeGreaterThan(0);
      expect(m.y).toBeLessThan(unit.height);
    }
  });
});

describe('unit helpers', () => {
  const units = buildLevelMap([row(1, 1, { bestScore: 100 }), row(1, 2, { bestScore: 75 }), row(1, 3), row(2, 1)]);

  it('counts modules done and stars earned', () => {
    expect(unitProgress(units[0])).toEqual({ done: 2, total: 3 });
    expect(unitStars(units[0])).toEqual({ stars: 5, max: 9 });
    expect(unitStars(units[1])).toEqual({ stars: 0, max: 3 });
  });

  it("finds the unit holding the learner's next module", () => {
    expect(currentUnit(units)).toBe(units[0]);
    const allDone = buildLevelMap([row(1, 1, { bestScore: 90 }), row(2, 1, { bestScore: 90 })]);
    expect(currentUnit(allDone)).toBe(allDone[0]);
    expect(currentUnit([])).toBeUndefined();
  });
});
