import { eventPhase } from './schedule';

interface Slot { start: number; end: number; archive: boolean }

// Cancelled events are omitted before rendering. A commemorative date is never an open event.
export function featured<T extends Slot>(events: readonly T[], now: number) {
  let ongoing: T | undefined, upcoming: T | undefined, ended: T | undefined;
  let next = Infinity;
  for (const item of events) {
    const phase = item.archive ? { label: '종료', next: Infinity } : eventPhase(item.start, item.end, false, now);
    next = Math.min(next, phase.next);
    if (phase.label === '진행 중') {
      if (!ongoing || item.end < ongoing.end) ongoing = item;
    } else if (phase.label === '예정') {
      if (!upcoming || item.start < upcoming.start) upcoming = item;
    } else if (!ended || item.end > ended.end) ended = item;
  }
  return { item: ongoing ?? upcoming ?? ended, next,
    label: ongoing ? '진행 중' : upcoming ? '다가오는 행사' : '지난 행사' };
}
