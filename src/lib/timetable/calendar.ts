import type { Occurrence } from './ical';

const dayMs = 86_400_000;
export interface Meeting { title: string; day: number; start: string; end: string }
export class CalendarError extends Error {}

// ISO dates represent Korean calendar days. Do date arithmetic without the device's timezone.
function dateValue(value: string) {
  const date = Date.parse(value);
  if (!/^20\d\d-\d\d-\d\d$/.test(value) || !Number.isFinite(date) || new Date(date).toISOString().slice(0,10) !== value) {
    throw new CalendarError('학기 날짜는 2000~2099년의 실제 날짜로 입력하세요.');
  }
  return date;
}
const iso = (date: number) => new Date(date).toISOString().slice(0,10);
const time = /^([01]\d|2[0-3]):[0-5]\d$/;
export function weeklySchedule(from: string, through: string, meetings: readonly Meeting[]) {
  const begin = dateValue(from), end = dateValue(through);
  if (end < begin) throw new CalendarError('학기 종료일이 시작일보다 빠릅니다.');
  const weekday = new Date(begin).getUTCDay();
  const events: Occurrence[] = [];
  const outside: string[] = [];
  const scheduled: Meeting[] = [];
  for (const row of meetings) {
    const { day, title, start, end: finish } = row;
    if (!time.test(start) || !time.test(finish) || start >= finish) {
      throw new CalendarError(`${title}: 같은 날의 시작과 종료 시각을 확인하세요.`);
    }
    const first = begin + ((day - weekday + 7) % 7) * dayMs;
    if (first > end) {
      outside.push(title);
      continue;
    }
    for (const other of scheduled) {
      if (other.day === day && start < other.end && other.start < finish) {
        throw new CalendarError(`${other.title} 수업과 ${title} 수업의 시각이 겹칩니다.`);
      }
    }
    scheduled.push(row);
    const weeks = Math.floor((end - first) / (7 * dayMs));
    events.push({title, first:iso(first), last:iso(first + weeks * 7 * dayMs), start, end:finish, count:weeks + 1});
  }
  return {events, outside};
}
