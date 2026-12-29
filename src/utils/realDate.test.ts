import { describe, expect, it } from 'vitest';
import { getOnboardingNotepadText } from '../engine/contentBank';
import {
  formatRealLongDate,
  formatRealShortMonthDay,
  formatRealTaskbarDate,
} from './realDate';

describe('realDate formatting', () => {
  it('formats long, taskbar, and short month-day strings from a local Date', () => {
    const sample = new Date(2026, 11, 25, 9, 0, 0);
    expect(formatRealLongDate(sample)).toBe('Friday, December 25, 2026');
    expect(formatRealTaskbarDate(sample)).toBe('Fri 12/25/2026');
    expect(formatRealShortMonthDay(sample)).toBe('Dec 25');

    const spring = new Date(2026, 3, 5, 14, 30, 0);
    expect(formatRealLongDate(spring)).toBe('Sunday, April 5, 2026');
    expect(formatRealTaskbarDate(spring)).toBe('Sun 4/5/2026');
    expect(formatRealShortMonthDay(spring)).toBe('Apr 5');
  });

  it('injects the real date into onboarding notepad text', () => {
    const sample = new Date(2026, 6, 4, 9, 0, 0);
    const text = getOnboardingNotepadText(sample);
    expect(text).toContain('cleared Jul 4, 01:18 AM');
    expect(text).not.toContain('Dec 25');
  });
});
