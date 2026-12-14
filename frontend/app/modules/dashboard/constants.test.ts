import { presetStart } from './constants';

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
