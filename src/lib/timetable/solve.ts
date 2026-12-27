import type { Combination, Conflict, Job, Result, Session, Section } from './types';

const MAX_ATTEMPTS = 1_000_000;
const MAX_RESULTS = 5000;

export function overlaps(a: Session, b: Session): boolean {
  if (a.kind !== 'fixed' || b.kind !== 'fixed') return false;
  // 같은 요일에서 양 끝을 포함하는 구간으로 판정
  return a.day === b.day && a.start <= b.end && b.start <= a.end;
}

export function solve(job: Job): Result {
  const courses = job.courses;
  const n = courses.length;
  const maxUnits = job.maxUnits;
  const minUnits = job.minUnits;

  // 과목별 선택한 분반 번호, -1은 선택하지 않음
  const chosen = new Int32Array(n).fill(-1);
  const combinations: Combination[] = [];
  let attempts = 0;
  let conflict: Conflict | null = null;
  let stop: 'attempts' | 'results' | null = null;

  const fits = (depth: number, candidate: Section): boolean => {
    const candRequired = courses[depth].required;
    let ok = true;
    for (let d = 0; d < depth; d++) {
      const k = chosen[d];
      if (k < 0) continue;
      const placed = courses[d].sections[k];
      pairs: for (const a of placed.sessions) {
        if (a.kind !== 'fixed') continue;
        for (const b of candidate.sessions) {
          if (b.kind !== 'fixed' || !overlaps(a, b)) continue;
          if (conflict === null && candRequired && courses[d].required) {
            // 필수 분반끼리 처음 실제로 만난 충돌만 정확한 교집합으로 기록
            conflict = {
              leftKey: placed.sectionKey,
              rightKey: candidate.sectionKey,
              day: a.day,
              start: a.start > b.start ? a.start : b.start,
              end: a.end < b.end ? a.end : b.end,
            };
            return false;
          }
          // 더 기록할 충돌이 없으면 바로 거절
          if (conflict !== null || !candRequired) return false;
          // 선택 과목과의 충돌: 거절은 확정이지만 뒤의 필수 충돌을 찾기 위해 계속 확인
          ok = false;
          break pairs;
        }
      }
    }
    return ok;
  };

  const acceptLeaf = (total: number, count: number): void => {
    if (count === 0 || total < minUnits) return;
    if (combinations.length === MAX_RESULTS) {
      stop = 'results';
      return;
    }
    const sectionKeys: string[] = [];
    const unverifiedKeys: string[] = [];
    for (let d = 0; d < n; d++) {
      const k = chosen[d];
      if (k < 0) continue;
      const section = courses[d].sections[k];
      sectionKeys.push(section.sectionKey);
      if (section.sessions.some(slot => slot.kind === 'tbd')) unverifiedKeys.push(section.sectionKey);
    }
    combinations.push({ sectionKeys, unverifiedKeys });
  };

  const visit = (depth: number, total: number, count: number): void => {
    if (depth === n) {
      acceptLeaf(total, count);
      return;
    }
    const sections = courses[depth].sections;
    const next = total + courses[depth].creditUnits;
    // 다음 분기가 실제로 존재할 때만 예산 소진으로 판정한다.
    const branches = sections.length + (courses[depth].required ? 0 : 1);
    for (let k = 0; k < branches; k++) {
      if (attempts === MAX_ATTEMPTS) {
        stop = 'attempts';
        return;
      }
      attempts++;
      if (k === sections.length) {
        visit(depth + 1, total, count);
      } else if (next <= maxUnits && fits(depth, sections[k])) {
        chosen[depth] = k;
        visit(depth + 1, next, count + 1);
        chosen[depth] = -1;
      }
      if (stop !== null) return;
    }
  };

  visit(0, 0, 0);
  const summary = { jobId: job.jobId, combinations, attempts, conflict };
  return stop === null ? { ...summary, type: 'complete' } : { ...summary, type: 'limited', reason: stop };
}
