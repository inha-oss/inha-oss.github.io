export function eventPhase(start: number, end: number, cancelled: boolean, now: number) {
  if (cancelled) return { label: '취소', next: Infinity };
  if (now < start) return { label: '예정', next: start };
  if (now < end) return { label: '진행 중', next: end };
  return { label: '종료', next: Infinity };
}
