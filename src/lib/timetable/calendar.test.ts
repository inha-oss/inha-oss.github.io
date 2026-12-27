import { it, expect } from 'vitest';
import { CalendarError, weeklySchedule } from './calendar';
import { serializeCalendar } from './ical';

const mon = {title:'월요일 수업', day:1, start:'09:00', end:'09:50'};
const sat = {...mon,title:'토요일 수업',day:6};
const both = [mon,sat];

it('한국 날짜로 첫 수업을 찾고 월·토 수업의 마지막 날을 포함한다', () => {
  expect(weeklySchedule('2026-03-03','2026-03-16',both).events).toMatchObject([
    {first:'2026-03-09', last:'2026-03-16', count:2},
    {first:'2026-03-07', last:'2026-03-14', count:2},
  ]);
  expect(weeklySchedule('2026-03-07','2026-03-07',both)).toMatchObject({
    events:[{title:sat.title,count:1}],outside:[mon.title],
  });
  expect(weeklySchedule('2026-03-08','2026-03-08',both).events).toEqual([]);
});

it('윤년과 연도 변경, 잘못된 날짜와 변경 후 수업 충돌을 구별한다',()=>{
  expect(weeklySchedule('2024-02-29','2024-03-01',[{...mon,day:4}]).events[0].first).toBe('2024-02-29');
  expect(weeklySchedule('2025-12-29','2026-01-05',[mon]).events[0].count).toBe(2);
  expect(()=>weeklySchedule('2025-02-29','2025-03-01',both)).toThrow(CalendarError);
  expect(()=>weeklySchedule('2026-03-02','2026-03-01',both)).toThrow(CalendarError);
  for (const end of ['08:30','09:00','24:00','09:64']) {
    expect(()=>weeklySchedule('2026-03-02','2026-03-02',[{...mon,end}])).toThrow(CalendarError);
  }
  const next = {...mon,title:'연강',start:'09:50', end:'10:50'};
  expect(()=>weeklySchedule('2026-03-02','2026-03-02',[mon,{...next,start:'09:49'}])).toThrow(/겹칩니다/);
  expect(weeklySchedule('2026-03-02','2026-03-02',[mon,next]).events).toHaveLength(2);
});

it('중복 없이 RFC 5545 텍스트를 저장하고 파일 생성 시각이 달라도 일정 ID를 유지한다',async()=>{
  const title = '한글𝄞'.repeat(18)+',;\\\r\nBEGIN:VEVENT';
  const [a,b] = weeklySchedule('2026-03-02','2026-03-09',[{...mon,title},sat]).events;
  const file = await serializeCalendar([a,b,a],new Date('2026-01-01T10:00:00+09:00'));
  expect(file.endsWith('END:VCALENDAR\r\n')).toBe(true);
  for (const line of file.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  const unfolded = file.replaceAll('\r\n ','');
  expect(unfolded.match(/^BEGIN:VEVENT$/gm)).toHaveLength(2);
  expect(unfolded).toContain('SUMMARY:'+'한글𝄞'.repeat(18)+'\\,\\;\\\\\\nBEGIN:VEVENT\r\n');
  expect(unfolded).toContain('DTSTAMP:20260101T010000Z');
  expect(unfolded).toContain('TZID:Asia/Seoul\r\nBEGIN:STANDARD');
  expect(unfolded).toContain('DTSTART;TZID=Asia/Seoul:20260302T090000');
  expect(unfolded).toContain('DTEND;TZID=Asia/Seoul:20260302T095000');
  expect(unfolded).toContain('RRULE:FREQ=WEEKLY;COUNT=2');
  const uids = unfolded.match(/^UID:.+$/gm)!;
  expect(new Set(uids).size).toBe(2);
  const another = await serializeCalendar([a],new Date('2026-02-02T12:30:00Z'));
  expect(another.replaceAll('\r\n ','')).toContain(uids[0]);
});
