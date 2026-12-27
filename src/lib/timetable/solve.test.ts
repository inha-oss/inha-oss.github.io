import { describe, it, expect } from 'vitest';
import { solve } from './solve';
import { creditUnits, invalidField } from './validate';
import type { Course, Job, Section, Session } from './types';

const fixed = (start: number, end: number, day = 1): Session => ({ kind: 'fixed', day, start, end });
const tbd: Session = { kind: 'tbd' }, asyncTime: Session = { kind: 'async' };
const section = (sectionKey: string, ...sessions: Session[]): Section => ({ sectionKey, sessions });
const course = (courseKey: string, ...sections: Section[]): Course => ({ courseKey, required: true, creditUnits: 6, sections });
const job = (...courses: Course[]): Job => ({ jobId: 1, type: 'solve', courses, minUnits: 0, maxUnits: 12 });
const a = course('a', section('a1', fixed(2, 3)));

it('uses the chosen section credit for both bounds and validates the maximum feasible sum', () => {
  const mixed = course('x', {...section('x1',fixed(1,2)),creditUnits:0},
    {...section('x2',fixed(1,2)),creditUnits:5}, section('x3',fixed(1,2)));
  for (const [index,units] of [0,5,6].entries()) {
    const exact = {...job(mixed),minUnits:units,maxUnits:units};
    expect(solve(exact).combinations.map(c=>c.sectionKeys)).toEqual([[`x${index+1}`]]);
  }
  mixed.sections[0].creditUnits = -1;
  expect(invalidField(job(mixed))).toContain('sections.0.creditUnits');
  mixed.sections[0].creditUnits = Number.MAX_SAFE_INTEGER;
  expect(invalidField(job(mixed,a))).toMatch(/creditUnits/);
});
const b = course('b', section('b1', fixed(3, 4)), section('b2', fixed(4, 5)));
const clash = { leftKey: 'a1', rightKey: 'b1', day: 1, start: 3, end: 3 };

describe('분반 조합', () => {
  it('끝 교시 충돌은 대체 분반을 막지 않는다', () => {
    expect(solve({ ...job(a,b), minUnits: 12 })).toMatchObject({ type: 'complete', conflict: clash, combinations: [{ sectionKeys: ['a1','b2'] }] });
    expect(solve(job(a, course('b',b.sections[0])))).toMatchObject({ conflict: clash, combinations: [] });
  });
  it('같은 토요일 교시의 서로 다른 분반, 고정 수업, 비동기와 미정', () => {
    const sat = course('x', section('x1', fixed(1,2,6)), section('x2', fixed(1,2,6)));
    const withB = (slot: Session) => solve(job(sat, course('y', section('y1', slot)))).combinations;
    expect(solve(job(sat)).combinations.map(c => c.sectionKeys)).toEqual([['x1'], ['x2']]);
    expect(withB(fixed(2,2,6))).toEqual([]);
    expect(withB(asyncTime).map(c => c.sectionKeys)).toEqual([['x1','y1'],['x2','y1']]);
    expect(withB(tbd).map(c => c.unverifiedKeys)).toEqual([['y1'],['y1']]);
  });
  it('미정이 섞여도 알려진 충돌부터 제외한다', () => {
    const mixed = course('b',section('b1',tbd,fixed(3,4)),section('b2',asyncTime,tbd));
    expect(solve(job(a,mixed))).toMatchObject({ conflict: clash, combinations: [{sectionKeys:['a1','b2'],unverifiedKeys:['b2']}] });
  });
  it('선택 분반 시도 후 미선택을 시도하고 공집합은 제외한다', () => {
    const optional = { ...course('b',b.sections[0]), required:false };
    expect(solve(job(a,optional))).toMatchObject({attempts:3,conflict:null,combinations:[{sectionKeys:['a1']}]});
    expect(solve(job(optional)).combinations.map(c => c.sectionKeys)).toEqual([['b1']]);
  });
  it('반 학점 경계, 학점 부족과 충돌을 구분한다', () => {
    const input = job({ ...a, creditUnits:creditUnits('1.5') }, course('b',b.sections[1]));
    expect(solve({ ...input, minUnits:9, maxUnits:9 }).combinations).toHaveLength(1);
    expect(solve({ ...input, minUnits:10 })).toMatchObject({ combinations:[],conflict:null });
    for (const value of ['0.25','-1','1.500000000000001','4503599627370496','']) expect(creditUnits(value)).toBeNaN();
  });
  it('빈 입력·중복 키·학점 초과·분반 내부 오류 위치를 알린다', () => {
    expect(invalidField(job())).toBe('courses');
    expect(invalidField(job(a,a))).toMatch(/courseKey/);
    expect(invalidField(job(a,course('b',...a.sections)))).toMatch(/sectionKey/);
    expect(invalidField(job(a,{...b,creditUnits:Number.MAX_SAFE_INTEGER}))).toMatch(/creditUnits/);
    const invalid = (...times: Session[]) => invalidField(job(course('a',section('x',...times))));
    expect(invalid({kind:'async',day:1} as Session)).toMatch(/kind/);
    expect(invalid(fixed(2,3),fixed(3,4))).toMatch(/overlap/);
    expect(invalid(fixed(3,1))).toMatch(/end/);
  });
});

function many(key: string, count: number, slot: (n: number) => Session) {
  return course(key,...Array.from({length:count},(_,i) => section(key+i,slot(i))));
}
describe('탐색 한도 순서', () => {
  it('최소 학점에 못 미치는 분기를 잘라 뒤쪽 유효 분반까지 탐색한다', () => {
    const low = { ...section('zero',asyncTime),creditUnits:0 };
    const enough = { ...section('half',asyncTime),creditUnits:3 };
    const extras = Array.from({length:20},(_,i) => ({
      ...course(`c${i}`,section(`s${i}`,asyncTime)),required:false,creditUnits:1,
    }));
    const input = {...job(course('a',low,enough),...extras),minUnits:23,maxUnits:23};
    expect(solve(input)).toMatchObject({type:'complete',combinations:[{sectionKeys:['half',...extras.map(c=>c.sections[0].sectionKey)]}]});
  });
  it.each([4999,5000,5001])('%i개 유효 후보', n => {
    const result = solve(job(many('a',n,()=>asyncTime)));
    expect(result.type).toBe(n > 5000 ? 'limited' : 'complete');
    expect(result.attempts).toBe(n);
    expect(result.combinations).toHaveLength(Math.min(n,5000));
    expect(result.combinations.at(-1)?.sectionKeys).toEqual(['a'+(Math.min(n,5000)-1)]);
  });
  it.each([[999,1000,999999],[1000,999,1000000],[1001,999,1000000]])('분기 %i × (1+%i)',(x,y,attempts) => {
    const same = () => fixed(1,1);
    const result = solve(job(many('a',x,same),many('b',y,same)));
    expect(result).toMatchObject({attempts,combinations:[],...(x>1000 ? {type:'limited',reason:'attempts'} : {type:'complete'})});
  });
  it('백만 번째 시도에서 5001번째 결과가 우선한다', () => {
    const left = many('a',500,i=>i<497 ? fixed(1,1) : fixed(2,2));
    const right = many('b',1999,i=>i<332 ? fixed(1,2) : fixed(1,1));
    const result=solve(job(left,right));
    expect(result).toMatchObject({type:'limited',reason:'results',attempts:1000000});
    expect(result.combinations.at(-1)?.sectionKeys).toEqual(['a499','b1997']);
  });
  it('5000개를 찾은 뒤 시도 한도가 남은 분기를 차단한다', () => {
    const result = solve(job(many('a',1001,()=>fixed(1,1)),many('b',999,i=>i<5 ? asyncTime : fixed(1,1))));
    expect(result).toMatchObject({type:'limited',reason:'attempts',attempts:1000000});
    expect(result.combinations).toHaveLength(5000);
  });
});
