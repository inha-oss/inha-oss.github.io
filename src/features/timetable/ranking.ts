import type { Slot } from './model';

export type FixedSlot = Extract<Slot, { kind: 'fixed' }>;

interface Ranked {
  gaps: number;
  streak: number;
  campus: number;
  unknown: boolean;
  credits: number;
  original: number;
}

// 겹침이 없는 고정 수업을 요일·시작 교시 순으로 정렬해 지표를 계산한다
export function metrics(fixed: FixedSlot[], owners?: ReadonlyMap<FixedSlot, string>): {
  minutes: number;
  longest: number;
  days: number;
  periods: number;
  gaps: number;
  streak: number;
  campus: number;
} {
  fixed.sort((a, b) => a.day - b.day || a.start - b.start);

  let days = 0, campus = 0, lastCampus = 0;
  let periods = 0;
  let gaps = 0;
  let streak = 0;
  let run = 0;
  let minutes = 0, continuous = 0, longest = 0;
  let prev: FixedSlot | undefined;

  for (const s of fixed) {
    const len = s.end - s.start + 1;
    // The original viewer counts periods 1–30 and deducts 15 minutes per contiguous section.
    if (s.start <= 30) {
      const adjacent = prev?.day === s.day && prev.end + 1 === s.start ? prev : undefined;
      const sameSection = adjacent && owners && owners.has(s) && owners.get(adjacent) === owners.get(s);
      const duration = (Math.min(s.end, 30) - s.start + 1) * 30 - (sameSection ? 0 : 15);
      minutes += duration;
      continuous = adjacent ? continuous + duration : duration;
      longest = Math.max(longest, continuous);
    }
    if (!s.online && lastCampus !== s.day) {
      campus++;
      lastCampus = s.day;
    }
    periods += len;

    if (prev && prev.day === s.day) {
      // 같은 요일: 앞 수업과의 빈 교시를 공강으로 더한다
      const gap = s.start - prev.end - 1;
      gaps += gap;
      run = gap === 0 ? run + len : len;
    } else {
      days++;
      run = len;
    }
    if (run > streak) streak = run;
    prev = s;
  }

  return { days, periods, gaps, streak, campus, minutes, longest };
}

// 시간이 확정된 조합 우선, 선택 지표가 작은 순, 학점이 많은 순, 원래 순서
export function comparePreference(
  a: Ranked,
  b: Ranked,
  by: 'gaps' | 'streak' | 'campus',
): number {
  if (a.unknown !== b.unknown) return a.unknown ? 1 : -1;
  return a[by] - b[by] || b.credits - a.credits || a.original - b.original;
}
