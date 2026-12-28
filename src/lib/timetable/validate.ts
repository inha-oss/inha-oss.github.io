import type { Job } from './types';
import { overlaps } from './solve';

export function creditUnits(value: string) {
  const text = value.trim();
  if (!/^(?:\d+(?:\.[05]0*)?|\.50*)$/.test(text)) return NaN;
  const units = Number(text) * 2;
  return Number.isSafeInteger(units) ? units : NaN;
}
const natural = (n: number) => Number.isSafeInteger(n) && n >= 0;

// The worker receives only structured clones from this page. Never echo input in errors.
export function invalidField(job: Job): string | undefined {
  if (job.type !== 'solve' || !natural(job.jobId) || !job.jobId) return 'jobId';
  if (!natural(job.minUnits)) return 'minUnits';
  if (!natural(job.maxUnits) || job.maxUnits < job.minUnits) return 'maxUnits';
  if (!job.courses.length || job.courses.length > 64) return 'courses';
  const courseKeys = new Set<string>(), sectionKeys = new Set<string>();
  let total = 0;
  for (const [i, course] of job.courses.entries()) {
    const field = `courses.${i}`;
    if (!course.courseKey || courseKeys.has(course.courseKey)) return `${field}.courseKey`;
    courseKeys.add(course.courseKey);
    if (typeof course.required !== 'boolean') return `${field}.required`;
    if (!natural(course.creditUnits)) return `${field}.creditUnits`;
    let largest = 0;
    if (!course.sections.length) return `${field}.sections`;
    for (const [s, section] of course.sections.entries()) {
      const key = `${field}.sections.${s}`;
      if (section.creditUnits !== undefined && !natural(section.creditUnits)) return `${key}.creditUnits`;
      largest = Math.max(largest, section.creditUnits ?? course.creditUnits);
      if (!section.sectionKey || sectionKeys.has(section.sectionKey)) return `${key}.sectionKey`;
      sectionKeys.add(section.sectionKey);
      if (!section.sessions.length) return `${key}.sessions`;
      for (const [k, slot] of section.sessions.entries()) {
        const location = `${key}.sessions.${k}`;
        if ('web' in slot && (slot.kind !== 'tbd' || !natural(slot.web!))) return `${location}.web`;
        if ('zeroDay' in slot && (slot.kind !== 'tbd' || 'web' in slot || !natural(slot.zeroDay!) || !slot.zeroDay || slot.zeroDay > 6)) return `${location}.zeroDay`;
        if (slot.kind === 'fixed') {
          if (!natural(slot.day) || !slot.day || slot.day > 6) return `${location}.day`;
          if (!natural(slot.start) || !slot.start) return `${location}.start`;
          if (!natural(slot.end) || slot.end < slot.start) return `${location}.end`;
          for (let n = 0; n < k; n++) if (overlaps(slot, section.sessions[n])) return `${location}.overlap`;
        } else if ((slot.kind !== 'async' && slot.kind !== 'tbd') || 'start' in slot || 'end' in slot || 'day' in slot) {
          return `${location}.kind`;
        }
      }
    }
    total += largest;
    if (!natural(total)) return `${field}.creditUnits`;
  }
}
