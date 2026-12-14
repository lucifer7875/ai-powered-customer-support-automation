// Expectations follow the default `APP` settings (en-US, USD, UTC); update them if you change those.
import {
  formatCurrency,
  formatDateTime,
  formatDayMonth,
  formatDecimal,
  formatHour,
  formatNumber,
  formatPercent,
  formatPercentValue,
  zonedToday,
} from './format';

describe('format', () => {
  it('should format money in the app currency and locale', () => {
    expect(formatCurrency(123456)).toBe('$123,456.00');
    expect(formatNumber(1234567)).toBe('1,234,567');
  });

  it('should format a ratio as a percentage', () => {
    expect(formatPercent(0.425)).toBe('42.5%');
  });

  it('should format server values with at most one decimal', () => {
    expect(formatDecimal(4)).toBe('4');
    expect(formatDecimal(12.345)).toBe('12.3');
    expect(formatPercentValue(66.66)).toBe('66.7%');
    expect(formatPercentValue(0)).toBe('0%');
  });

  it('should format hours in the app time zone', () => {
    expect(formatHour('2026-11-06T08:30:00Z')).toBe('8 AM');
    expect(formatHour(new Date('2026-11-06T20:30:00Z'))).toBe('8 PM');
  });

  it('should format dates as dd MMM yyyy, hh:mm a', () => {
    expect(formatDayMonth('2026-11-05T20:00:00Z')).toBe('05 Nov');
    expect(formatDateTime('2026-11-05T20:00:00Z')).toBe('05 Nov 2026, 08:00 PM');
  });

  it("should give today's date in the app time zone", () => {
    expect(zonedToday(new Date('2026-11-05T23:30:00Z'))).toBe('2026-11-05');
  });
});
