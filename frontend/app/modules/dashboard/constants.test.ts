import { presetStart, readRange } from './constants';

describe('dashboard › presetStart', () => {
  it.each([
    ['today', '2026-10-30', '2026-10-30'],
    ['7d', '2026-10-30', '2026-10-24'],
    ['30d', '2026-10-30', '2026-10-01'],
    ['month', '2026-10-30', '2026-10-01'],
    ['quarter', '2026-10-30', '2026-10-01'],
    ['quarter', '2026-08-15', '2026-07-01'],
    ['quarter', '2026-02-10', '2026-01-01'],
  ] as const)('%s ending %s should start on %s', (preset, today, expected) => {
    expect(presetStart(preset, today)).toBe(expected);
  });

  it.each([
    [1, '2026-10-30', '2026-01-01'],
    [4, '2026-10-30', '2026-04-01'],
    [4, '2026-02-10', '2025-04-01'],
    [10, '2026-10-01', '2026-10-01'],
  ] as const)(
    'year starting in month %i, ending %s, should start on %s',
    (month, today, expected) => {
      expect(presetStart('year', today, month)).toBe(expected);
    },
  );
});

describe('dashboard › readRange', () => {
  const today = '2026-10-30';
  const read = (query: string) => readRange(new URLSearchParams(query), today);

  it('should read a valid preset range from the URL', () => {
    expect(read('range=7d&from=2026-10-24&to=2026-10-30')).toEqual({
      range: { preset: '7d', from: '2026-10-24', to: '2026-10-30' },
      valid: true,
    });
  });

  it('should treat an unknown range name with valid dates as custom', () => {
    expect(read('range=weird&from=2026-09-01&to=2026-09-07').range.preset).toBe('custom');
  });

  it.each([
    ['no dates', ''],
    ['a broken date', 'from=2026-13-xx&to=2026-10-30'],
    ['from after to', 'from=2026-10-30&to=2026-10-01'],
  ])('should fall back to the 30-day default for %s', (_case, query) => {
    expect(read(query)).toEqual({
      range: { preset: '30d', from: '2026-10-01', to: today },
      valid: false,
    });
  });
});
