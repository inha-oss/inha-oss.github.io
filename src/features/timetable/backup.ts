import type { Fixed } from '../../lib/timetable/types';
import { invalidField } from '../../lib/timetable/validate';
import { overlaps } from '../../lib/timetable/solve';
import { maxBlocks } from './blocks';
import { normalize, type Subject, type Slot } from './model';

export interface Plan {
  subjects: Subject[];
  minUnits: number;
  maxUnits: number;
  blocks: Fixed[];
  order: string;
  sample: boolean;
}
export class BackupError extends Error {}
export const fileLimit = 8 * 1024 * 1024;
const format = 'inha-oss/timetable-v1';
const orders = ['original','days','credits','periods','campus','gaps','streak','ascending','minutes','longest'];
function check(ok: unknown, message = '백업의 과목·분반·교시 또는 조건이 올바르지 않습니다.'): asserts ok {
  if (!ok) throw new BackupError(message);
}
function record(value: unknown, keys: string[]): asserts value is Record<string, unknown> {
  check(value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).every(k => keys.includes(k)));
}
function label(value: unknown, limit: number) {
  check(typeof value === 'string' && value.length <= limit && value.trim() && !/[\u0000-\u001f\u007f]/.test(value));
  return value.trim();
}
function int(value: unknown) {
  check(typeof value === 'number' && Number.isSafeInteger(value) && value >= 0);
  return value;
}
function fixed(value: unknown): Fixed {
  record(value, ['kind','day','start','end','online']);
  check(value.kind === 'fixed');
  return {kind:'fixed',day:int(value.day),start:int(value.start),end:int(value.end)};
}
function session(value: unknown): Slot {
  check(value && typeof value === 'object' && 'kind' in value);
  if (value.kind === 'fixed') {
    const slot = fixed(value);
    if (!('online' in value)) return slot;
    check(typeof value.online === 'boolean');
    return {...slot,online:value.online};
  }
  if ('zeroDay' in value) {
    record(value, ['kind','zeroDay']);
    check(value.kind === 'tbd');
    return {kind:'tbd',zeroDay:int(value.zeroDay)};
  }
  record(value, ['kind','web']);
  if (value.kind === 'tbd') return 'web' in value ? {kind:'tbd',web:int(value.web)} : {kind:'tbd'};
  check(value.kind === 'async' && !('web' in value));
  return {kind:'async'};
}

// Rebuild keys rather than trusting DOM identifiers or worker keys from a file.
export function parsePlan(text: string): Plan {
  const doc: unknown = JSON.parse(text);
  record(doc,['format','subjects','minUnits','maxUnits','blocks','order','sample']);
  check(doc.format === format, '이 도구에서 저장한 v1 백업 파일을 선택하세요.');
  check(Array.isArray(doc.subjects) && doc.subjects.length && doc.subjects.length <= 64);
  check(typeof doc.order === 'string' && orders.includes(doc.order) && typeof doc.sample === 'boolean');
  const minUnits = int(doc.minUnits), maxUnits = int(doc.maxUnits);
  const subjects: Subject[] = [];
  let semester: string | undefined;
  let sectionCount = 0;
  for (const entry of doc.subjects) {
    record(entry,['name','code','term','required','creditUnits','sections']);
    const name = label(entry.name,60);
    check(typeof entry.required === 'boolean' && Array.isArray(entry.sections));
    sectionCount += entry.sections.length;
    check(sectionCount <= 2048, '백업은 전체 2,048개 분반까지 지원합니다.');
    const courseKey = String(subjects.length+1);
    const code = entry.code === undefined ? undefined : label(entry.code,23);
    const term = entry.term === undefined ? undefined : label(entry.term,24);
    if (code) {
      check(/^[A-Z0-9_]+$/.test(code) && term && /^(?:가상 학기|\d{4}학년도 (?:[12]학기|여름학기|겨울학기))$/.test(term));
      check(!semester || semester === term, '서로 다른 학기가 섞여 있습니다.');
      semester = term;
    } else check(!term);
    check(!subjects.some(s => code && s.code ? s.code === code : normalize(s.name) === normalize(name)));
    const names = new Set<string>();
    const sections = entry.sections.map((section: unknown, i: number) => {
      record(section,['name','enabled','creditUnits','sessions']);
      const name = label(section.name,24);
      check(!names.has(normalize(name)));
      names.add(normalize(name));
      check(typeof section.enabled === 'boolean' && Array.isArray(section.sessions) && section.sessions.length <= 256);
      const creditUnits = section.creditUnits === undefined ? undefined : int(section.creditUnits);
      return {name, sectionKey:`${courseKey}-${i}`, enabled:section.enabled, creditUnits, sessions:section.sessions.map(session)};
    });
    subjects.push({courseKey,name,code,term,creditUnits:int(entry.creditUnits),required:entry.required,sections});
  }
  check(!invalidField({type:'solve',jobId:1,courses:subjects,minUnits,maxUnits}));
  check(Array.isArray(doc.blocks) && doc.blocks.length <= maxBlocks);
  const blocks: Fixed[] = [];
  for (const b of doc.blocks) {
    const slot = fixed(b);
    check(!('online' in b) && slot.day >= 1 && slot.day <= 6 && slot.start >= 1 && slot.start <= slot.end);
    check(!blocks.some(other => overlaps(slot,other)));
    blocks.push(slot);
  }
  return {subjects,minUnits,maxUnits,blocks,order:doc.order,sample:doc.sample};
}

export function backup(plan: Plan) {
  check(plan.subjects.length, '백업할 과목을 먼저 추가하세요.');
  check(plan.subjects.reduce((n,s) => n+s.sections.length,0) <= 2048, '백업은 전체 2,048개 분반까지 지원합니다.');
  check(!invalidField({type:'solve',jobId:1,courses:plan.subjects,minUnits:plan.minUnits,maxUnits:plan.maxUnits}),
    '학점 범위와 과목 정보를 확인한 뒤 백업하세요.');
  check(plan.subjects.every(s => s.sections.every(c => c.sessions.length <= 256)), '분반당 수업 256개까지 백업할 수 있습니다.');
  const text = JSON.stringify({format,...plan}, (key, value) => key === 'courseKey' || key === 'sectionKey' ? undefined : value);
  const file = new Blob([text], {type:'application/json;charset=utf-8'});
  check(file.size <= fileLimit, '백업 용량이 8 MiB를 넘습니다.');
  return file;
}
