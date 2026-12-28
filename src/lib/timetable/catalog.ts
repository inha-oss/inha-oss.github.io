import { creditUnits } from './validate';
import type { Session } from './types';

export interface Offering {
  code: string;
  name: string;
  creditUnits: number;
  sections: {
    name: string;
    sessions: Session[];
    creditUnits?: number;
    listings: { departments: string[]; categories: string[] }[];
  }[];
}
export interface Catalog {
  term: string;
  source: string;
  date: string;
  courses: Offering[];
}
export class CatalogError extends Error {}

const headings = ['학수번호', '과목명', '학점', '학과', '교시'];
const weekdays = '월화수목금토';
function field(value: unknown, length: number, label: string) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > length || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new CatalogError(`${label} 형식을 확인하세요.`);
  }
  return value.trim();
}

// Keep web codes separate from actual periods. Identical codes conflict even if the time is unknown.
function times(value: unknown): Session[] {
  const sessions: Session[] = [];
  const tokens = field(value, 512, '교시').split(',');
  if (tokens.length > 64) throw new CatalogError('한 분반에 교시가 너무 많습니다.');
  for (const raw of tokens) {
    const token = raw.trim();
    if (token === '미정' || token === '비동기') {
      sessions.push({kind: token === '미정' ? 'tbd' : 'async'});
      continue;
    }
    const match = /^([월화수목금토셀])(\d+)$/.exec(token);
    if (!match || !Number.isSafeInteger(Number(match[2]))) throw new CatalogError('요일과 교시를 월1,월2처럼 적어 주세요.');
    const period = Number(match[2]);
    if (match[1] === '셀') {
      if (!sessions.some(s => s.kind === 'tbd' && s.web === period)) sessions.push({kind:'tbd', web:period});
      continue;
    }
    const day = weekdays.indexOf(match[1]) + 1;
    // Legacy weekday zero is an opaque conflict code, not a clock time or a web course.
    if (!period) {
      if (!sessions.some(s => s.kind === 'tbd' && s.zeroDay === day)) sessions.push({kind:'tbd', zeroDay:day});
      continue;
    }
    if (sessions.some(s => s.kind === 'fixed' && s.day === day && s.start <= period && period <= s.end)) continue;
    const last = sessions.at(-1);
    if (last?.kind === 'fixed' && last.day === day && last.end + 1 === period) last.end = period;
    else sessions.push({ kind:'fixed', day, start:period, end:period });
  }
  return sessions;
}

function labels(value: unknown, fieldName: string) {
  if (value == null || value === '') return [];
  return field(value, 512, fieldName).split(' · ').map(s => s.trim()).filter(Boolean);
}

function parseRows(text: string, tsv: boolean): unknown[] {
  if (tsv) {
    const [header, ...rows] = text.replace(/[\r\n]+$/, '').split(/\r?\n/);
    const base = headings.join('\t');
    const categorized = header === `${base}\t이수구분`;
    if (!categorized && header !== base) throw new CatalogError(`TSV 첫 줄에는 ${headings.join(' · ')} 순서로 탭을 넣고 마지막에 이수구분을 추가할 수 있습니다.`);
    return rows.map((row, i) => {
      const fields = row.split('\t');
      if (fields.length !== headings.length + Number(categorized)) throw new CatalogError(`TSV ${i + 2}행의 열 수를 확인하세요.`);
      const [sno, subject, credit, deptName, time, category] = fields;
      return { sno, subject, credit, deptName, time, category };
    });
  }
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) throw new CatalogError('강의 JSON에는 분반 배열이 필요합니다.');
  return parsed;
}

export function parseCatalog(files: {name: string; text: string}[], meta: Omit<Catalog, 'courses'>, today: string): Catalog {
  const source = field(meta.source, 60, '자료 출처');
  if (!/^\d{4}학년도 (1학기|2학기|여름학기|겨울학기)$/.test(meta.term)) throw new CatalogError('학년도와 학기를 확인하세요.');
  const courses = new Map<string, Offering>();
  const sections = new Map<string, Offering['sections'][number]>();
  let date = meta.date;
  let metadataSeen = false;
  for (const { name, text } of files) {
    if (name.toLowerCase() === 'metadata.json') {
      const info = JSON.parse(text);
      if (metadataSeen || typeof info?.date !== 'string' || (date && date !== info.date) || (info.term != null && info.term !== meta.term)) {
        throw new CatalogError('자료의 기준일 또는 학기가 일치하지 않습니다.');
      }
      date = info.date;
      metadataSeen = true;
      continue;
    }
    if (!/\.(tsv|json)$/i.test(name)) throw new CatalogError('TSV 또는 JSON만 열 수 있습니다.');
    const rows = parseRows(text, /\.tsv$/i.test(name));
    if (!rows.length) throw new CatalogError('빈 강의 파일은 사용할 수 없습니다.');
    for (const item of rows) {
      if (!item || typeof item !== 'object') throw new CatalogError('분반 행을 확인하세요.');
      const row = item as Record<string, unknown>;
      const sno = field(row.sno, 48, '학수번호').toUpperCase();
      const parts = /^([A-Z0-9_]{1,23})-([A-Z0-9_]{1,24})$/.exec(sno);
      if (!parts) throw new CatalogError('학수번호에 분반을 포함하세요. 예: LAB101-001');
      const [, code, section] = parts;
      const title = field(row.subject, 60, '과목명');
      const units = creditUnits(typeof row.credit === 'number' ? String(row.credit) : field(row.credit, 24, '학점'));
      if (!Number.isSafeInteger(units)) throw new CatalogError('학점은 0 이상, 0.5 단위로 적어 주세요.');
      const sessions = times(row.time);
      let course = courses.get(code);
      if (!course) {
        course = { code, name:title, creditUnits:units, sections:[] };
        courses.set(code, course);
      }
      if (title !== course.name) throw new CatalogError('같은 학수번호의 과목명이 다릅니다.');
      const listing = {departments:labels(row.deptName,'학과'), categories:labels(row.category,'이수 구분')};
      const existing = sections.get(sno);
      if (existing) {
        if ((existing.creditUnits ?? course.creditUnits) !== units) throw new CatalogError('같은 분반의 학점이 다릅니다.');
        if (JSON.stringify(existing.sessions) !== JSON.stringify(sessions)) throw new CatalogError('같은 분반의 교시가 다릅니다.');
        existing.listings.push(listing);
      } else {
        const item = {name:section, sessions, creditUnits:units === course.creditUnits ? undefined : units, listings:[listing]};
        course.sections.push(item);
        sections.set(sno, item);
      }
    }
  }
  if (!courses.size) throw new CatalogError('강의 목록 파일을 선택하세요.');
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date || date > today) {
    throw new CatalogError('실제 자료 기준일을 오늘(한국 시각) 이전 또는 오늘로 입력하세요.');
  }
  return { term:meta.term, source, date, courses:[...courses.values()] };
}
