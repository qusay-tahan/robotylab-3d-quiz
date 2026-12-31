import { describe, expect, it } from 'vitest';
import { calculateScore, getTitleByCorrectCount } from '@/lib/scoring';

describe('calculateScore', () => {
  it('returns zero for incorrect and expired answers', () => {
    expect(
      calculateScore({
        isCorrect: false,
        remainingSec: 10,
        timeLimitSec: 20,
        isFinal: false,
      }),
    ).toBe(0);
    expect(
      calculateScore({
        isCorrect: true,
        remainingSec: -0.01,
        timeLimitSec: 20,
        isFinal: false,
      }),
    ).toBe(0);
  });

  it('applies the time bonus and doubles final-question points', () => {
    expect(
      calculateScore({
        isCorrect: true,
        remainingSec: 10,
        timeLimitSec: 20,
        isFinal: false,
      }),
    ).toBe(110);
    expect(
      calculateScore({
        isCorrect: true,
        remainingSec: 10,
        timeLimitSec: 20,
        isFinal: true,
      }),
    ).toBe(220);
  });
});

describe('getTitleByCorrectCount', () => {
  it.each([
    [0, 'Yeni Tasarımcı'],
    [5, 'Yeni Tasarımcı'],
    [6, 'Genç Tasarımcı'],
    [8, 'Genç Tasarımcı'],
    [9, 'Yaratıcı Mühendis'],
    [11, 'Yaratıcı Mühendis'],
    [12, '3B Tasarım Ustası'],
    [14, '3B Tasarım Ustası'],
    [15, 'SolidWorks Efsanesi'],
  ])('returns the Turkish title for %i correct answers', (count, title) => {
    expect(getTitleByCorrectCount(count, 'tr')).toBe(title);
  });

  it('returns the localized Arabic title', () => {
    expect(getTitleByCorrectCount(6, 'ar')).toBe('مصمم شاب');
  });
});
