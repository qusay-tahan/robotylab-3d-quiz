import type { Language } from '../types/quiz';

export function calculateScore(params: {
  isCorrect: boolean;
  remainingSec: number;
  timeLimitSec: number;
  isFinal: boolean;
}): number {
  const { isCorrect, remainingSec, timeLimitSec, isFinal } = params;

  if (!isCorrect || remainingSec < 0) {
    return 0;
  }

  if (timeLimitSec <= 0) {
    throw new RangeError('timeLimitSec must be greater than 0.');
  }

  const score = 100 + Math.round((remainingSec / timeLimitSec) * 20);
  return isFinal ? score * 2 : score;
}

export function getTitleByCorrectCount(
  correctCount: number,
  lang: Language,
): string {
  const titles = {
    tr: [
      'Yeni Tasarımcı',
      'Genç Tasarımcı',
      'Yaratıcı Mühendis',
      '3B Tasarım Ustası',
      'SolidWorks Efsanesi',
    ],
    ar: [
      'مصمم جديد',
      'مصمم شاب',
      'مهندس مبدع',
      'خبير التصميم ثلاثي الأبعاد',
      'أسطورة SolidWorks',
    ],
    en: [
      'New Designer',
      'Junior Designer',
      'Creative Engineer',
      '3D Design Master',
      'SolidWorks Legend',
    ],
  } satisfies Record<Language, string[]>;

  const tier =
    correctCount <= 5
      ? 0
      : correctCount <= 8
        ? 1
        : correctCount <= 11
          ? 2
          : correctCount <= 14
            ? 3
            : 4;

  return titles[lang][tier];
}
