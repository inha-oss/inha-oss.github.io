import { koreanDate } from './status.ts';

// The end instant is exclusive, including when it falls at midnight KST.
export function lastEventDay(endAt: string) {
  return koreanDate(new Date(Date.parse(endAt) - 1));
}

export function shiftMonth(month: string, delta: number) {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + delta);
  return date.toISOString().slice(0, 7);
}

export function monthDays(month: string) {
  const date = new Date(`${month}-01T00:00:00Z`);
  const offset = date.getUTCDay();
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  const count = date.getUTCDate();
  return Array.from({ length: Math.ceil((offset + count) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const day = week * 7 + weekday - offset + 1;
      return day < 1 || day > count ? '' : `${month}-${String(day).padStart(2, '0')}`;
    }));
}

export function eventPhase(start: number, end: number, cancelled: boolean, now: number) {
  if (cancelled) return { label: '취소', next: Infinity };
  if (now < start) return { label: '예정', next: start };
  if (now < end) return { label: '진행 중', next: end };
  return { label: '종료', next: Infinity };
}
