export interface Occurrence {
  title: string;
  first: string;
  last: string;
  start: string;
  end: string;
  count: number;
}

const encoder = new TextEncoder();

const TIMEZONE = [
  'BEGIN:VTIMEZONE',
  'TZID:Asia/Seoul',
  'BEGIN:STANDARD',
  'DTSTART:19890101T000000',
  'TZOFFSETFROM:+0900',
  'TZOFFSETTO:+0900',
  'TZNAME:KST',
  'END:STANDARD',
  'END:VTIMEZONE',
] as const;

const compact = (value: string): string => value.replace(/[-:]/g, '');

const localDateTime = (date: string, time: string): string =>
  `${compact(date)}T${compact(time)}00`;

function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '');
}

function fold(line: string): string {
  let folded = '';
  let octets = 0;
  for (const char of line) {
    const code = char.codePointAt(0)!;
    const size = code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
    if (octets + size > 75) {
      folded += '\r\n ';
      octets = 1;
    }
    folded += char;
    octets += size;
  }
  return `${folded}\r\n`;
}

async function uid(key: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(key));
  const hex = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex}@inha-oss.github.io`;
}

export async function serializeCalendar(rows: readonly Occurrence[], now = new Date()): Promise<string> {
  const stamp = now.toISOString().replace(/\.\d{3}/, '').replace(/[-:]/g, '');

  const schedules = new Map<string, Occurrence>();
  for (const row of rows) {
    const key = JSON.stringify([row.title, row.first, row.last, row.start, row.end, row.count]);
    if (!schedules.has(key)) schedules.set(key, row);
  }

  const events = await Promise.all(
    Array.from(schedules, async ([key, row]) => [
      'BEGIN:VEVENT',
      `UID:${await uid(key)}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=Asia/Seoul:${localDateTime(row.first, row.start)}`,
      `DTEND;TZID=Asia/Seoul:${localDateTime(row.first, row.end)}`,
      `RRULE:FREQ=WEEKLY;COUNT=${row.count}`,
      `SUMMARY:${escapeText(row.title)}`,
      'END:VEVENT',
    ]),
  );

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//inha-oss//Timetable//KO',
    'CALSCALE:GREGORIAN',
    ...TIMEZONE,
    ...events.flat(),
    'END:VCALENDAR',
  ]
    .map(fold)
    .join('');
}
