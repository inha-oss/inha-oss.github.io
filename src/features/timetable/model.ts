import type { Course, Section, Session } from '../../lib/timetable/types';

export type Slot = Session & { online?: boolean };
export interface Choice extends Section { name: string; enabled: boolean; sessions: Slot[] }
export interface Subject extends Course { name: string; sections: Choice[]; code?: string; term?: string }
export function subjectName(subject: Subject) {
  return subject.code ? `${subject.name} (${subject.code})` : subject.name;
}
export function creditRange(course: { creditUnits: number; sections: {creditUnits?: number}[] }) {
  let min = Infinity, max = 0;
  for (const section of course.sections) {
    const units = section.creditUnits ?? course.creditUnits;
    min = Math.min(min, units);
    max = Math.max(max, units);
  }
  return { max, label: min === max ? `${max / 2}학점` : `${min / 2}–${max / 2}학점` };
}
export const days = '월화수목금토';
export const warning = '시간 미정 · 검증 미완료';
export function describe(slot: Slot) {
  if (slot.kind === 'async') return '비동기';
  if (slot.kind === 'tbd') {
    if (slot.zeroDay !== undefined) return `${days[slot.zeroDay - 1]}0 · ${warning}`;
    return slot.web === undefined ? warning : `셀${slot.web} · ${warning}`;
  }
  const range = slot.start === slot.end ? slot.start : `${slot.start}–${slot.end}`;
  return `${days[slot.day - 1]} ${range}교시${slot.online ? ' (온라인)' : ''}`;
}
export function gridPeriods(items: { section: Choice }[]) {
  let last = 10;
  for (const {section} of items) {
    for (const slot of section.sessions) {
      if (slot.kind === 'fixed' && slot.start <= 30) last = Math.max(last, Math.min(slot.end, 30));
    }
  }
  return last;
}
export function forWorker(subject: Subject): Course {
  const { courseKey, creditUnits, required, sections } = subject;
  return { courseKey, creditUnits, required, sections: sections.filter(s => s.enabled).map(s => ({
    sectionKey: s.sectionKey, creditUnits: s.creditUnits, sessions: s.sessions.map(({ online, ...time }) => time),
  })) };
}
export const normalize = (value: string) => value.normalize('NFKC').toLowerCase().replace(/\s/g, '');

export function examples(): Subject[] {
  const fixed = (day: number, start: number, end: number, online = false): Slot => ({kind: 'fixed', day, start, end, online});
  function course(name: string, id: number, required: boolean, choices: Slot[][]): Subject {
    return { name, courseKey: String(id), creditUnits: 6, required,
      sections: choices.map((sessions, i) => ({ name: String(i + 1).padStart(2, '0'), enabled: true,
        sectionKey: `${id}-${i}`, sessions })) };
  }
  return [
    course('자료구조', 1, true, [[fixed(1, 2, 3), fixed(3, 2, 3)], [fixed(2, 4, 6)]]),
    course('웹 프로그래밍', 2, true, [[fixed(1, 3, 5)], [fixed(2, 2, 3), fixed(4, 2, 3, true)]]),
    course('디자인 실습', 3, false, [[fixed(5, 5, 7)], [fixed(6, 3, 5)]]),
    course('오픈소스 세미나', 4, false, [[fixed(3, 7, 8), {kind: 'async'}], [{kind: 'tbd'}]]),
  ];
}
