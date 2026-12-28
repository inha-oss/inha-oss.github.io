export type Fixed = { kind: 'fixed'; day: number; start: number; end: number };
export type Session = Fixed | { kind: 'async' } | { kind: 'tbd'; web?: number; zeroDay?: number };
export interface Section { sectionKey: string; sessions: Session[]; creditUnits?: number }
export interface Course { courseKey: string; required: boolean; creditUnits: number; sections: Section[] }
export interface Job { type: 'solve'; jobId: number; minUnits: number; maxUnits: number; courses: Course[] }
export interface Combination { sectionKeys: string[]; unverifiedKeys: string[] }
export type Conflict = { leftKey: string; rightKey: string } &
  ({ day: number; start: number; end: number } | { web: number } | { zeroDay: number });
export type Result = { jobId: number; combinations: Combination[]; attempts: number; conflict: Conflict | null } &
  ({ type: 'complete' } | { type: 'limited'; reason: 'attempts' | 'results' });
export type Reply = Result | { type: 'error'; jobId: number; code: 'invalid' | 'compute'; field?: string };
