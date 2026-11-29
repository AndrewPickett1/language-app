import { parseTimestamp, toGuarantee } from '@/utils/lotto';

describe('parseTimestamp', () => {
  it("reads Postgres's text timestamps, trimming microseconds", () => {
    expect(parseTimestamp('2026-10-19 08:00:00.123456+00')?.toISOString()).toBe('2026-10-19T08:00:00.123Z');
    expect(parseTimestamp('2026-10-19 08:00:00+02')?.toISOString()).toBe('2026-10-19T06:00:00.000Z');
    expect(parseTimestamp(' 2026-10-19 08:00:00-05 ')?.toISOString()).toBe('2026-10-19T13:00:00.000Z');
  });

  it('reads ISO timestamps as they are', () => {
    expect(parseTimestamp('2026-10-19T08:00:00.000Z')?.toISOString()).toBe('2026-10-19T08:00:00.000Z');
    expect(parseTimestamp('2026-10-19T08:00:00+05:30')?.toISOString()).toBe('2026-10-19T02:30:00.000Z');
  });

  it("is null for nothing or something it can't read", () => {
    expect(parseTimestamp(null)).toBeNull();
    expect(parseTimestamp(undefined)).toBeNull();
    expect(parseTimestamp('')).toBeNull();
    expect(parseTimestamp('soon')).toBeNull();
  });
});

describe('toGuarantee', () => {
  it("maps the database's rarity label, keeping no guarantee as null", () => {
    expect(toGuarantee('super_rare')).toBe('superRare');
    expect(toGuarantee('Rare')).toBe('rare');
    expect(toGuarantee(null)).toBeNull();
    expect(toGuarantee(undefined)).toBeNull();
    expect(toGuarantee('')).toBeNull();
  });
});
