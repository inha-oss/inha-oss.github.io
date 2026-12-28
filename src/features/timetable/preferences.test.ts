import { describe, it, expect } from 'vitest';
import { metrics, comparePreference, type FixedSlot } from './ranking';
import { exclude, wholeDay } from './blocks';
import { examples, forWorker } from './model';
import { backup, parsePlan, BackupError, type Plan } from './backup';
import { decodeRange } from './credits';

const slot = (day:number,start:number,end:number,online=false): FixedSlot => ({kind:'fixed',day,start,end,online});
const plan = (): Plan => ({subjects:examples(),minUnits:3,maxUnits:38,blocks:[],order:'gaps',sample:true});

it('손상된 학점 범위와 역전·소수·문자·추가 필드를 무시한다', () => {
  for (const text of [null, 'bad', 'null', '[0,1,2]', '[2,1]', '["1",2]', '[0,1.2]', '[-1,2]', '[1,1e30]']) {
    expect(decodeRange(text)).toBeNull();
  }
  expect(decodeRange('[13,39]')).toEqual([13,39]);
});

describe('선호 조건과 제외 시간',()=>{
  it('대면 수업만 등교일로 세고 고정 온라인 연강과 요일 경계, 격자 밖 공강을 구분한다',()=>{
    expect(metrics([slot(6,11,12,true),slot(1,4,6),slot(1,1,3,true),slot(6,15,16,true),slot(2,7,8)]))
      .toEqual({days:3,periods:12,campus:2,streak:6,gaps:2,minutes:285,longest:150});
    expect(metrics([])).toEqual({days:0,periods:0,campus:0,streak:0,gaps:0,minutes:0,longest:0});
    expect(metrics([slot(6,1,1),slot(6,999999,1000000)])).toMatchObject({gaps:999997,streak:2});
  });
  it('기존 분 단위로 같은 분반의 붙은 교시를 합치고 30교시 뒤는 빼되 교시 수는 유지한다', () => {
    const a = slot(2,1,1), b = slot(2,2,3), c = slot(2,4,4);
    const owners = new Map([[a,'A'],[b,'A'],[c,'B']]);
    expect(metrics([b,c,a,slot(6,29,32),slot(6,33,34)], owners))
      .toMatchObject({minutes:135,longest:90,periods:10,streak:6});
  });
  it.each(['campus','gaps','streak'] as const)('미정 제외 우선, %s, 학점, 최초 생성 순서로 추천한다', by=>{
    const row = {original:1,gaps:1,campus:2,streak:3,credits:6,unknown:false};
    const candidates = [row,{...row,original:2,credits:9},{...row,original:3,unknown:true,[by]:0},
      {...row,original:4,[by]:row[by]-1},{...row,original:0}];
    expect(candidates.sort((a,b)=>comparePreference(a,b,by)).map(x=>x.original)).toEqual([4,2,0,1,3]);
  });
  it('교시의 양 끝과 온라인도 제외하고 선택 과목의 모든 분반이 빠져도 다른 과목을 남긴다',()=>{
    const courses = examples().map(forWorker);
    const result = exclude(courses,[slot(1,3,3),slot(4,3,4),slot(5,1,wholeDay),slot(6,1,wholeDay)]);
    expect(result.map(c=>c.sections.map(s=>s.sectionKey))).toEqual([['1-1'],[],['4-0','4-1']]);
  });
});

describe('내 과목 파일',()=>{
  it('선택 해제, 분반 학점 0, 웹 코드, 온라인 교시, 학기와 조건을 보존한다',async()=>{
    const original = plan();
    const first = original.subjects[0];
    first.code = 'LAB'; first.term = '2025학년도 여름학기';
    first.sections[0].enabled = false;
    first.sections[1].creditUnits = 0;
    first.sections[1].sessions.push({kind:'tbd',web:0},{kind:'tbd',zeroDay:6});
    original.blocks.push({kind:'fixed',day:6,start:1,end:wholeDay});
    const text = await backup(original).text();
    expect(text).not.toMatch(/courseKey|sectionKey/);
    expect(parsePlan(text)).toEqual(original);
  });
  it('복원 시 잘못된 조건·혼합 학기·중복 이름·숨은 분반 충돌·추가 필드를 거부한다',async()=>{
    const doc = JSON.parse(await backup(plan()).text());
    const [a,b] = doc.subjects;
    const time = {kind:'fixed',day:1,start:2,end:4};
    for (const patch of [{format:'future'},{order:'unknown'},{sample:'false'},{minUnits:41},{blocks:[time,time]},
      {blocks:[{...time,day:7}]},{subjects:[a,a]}, {subjects:[{...a,term:'가상 학기',code:'ABC'},{...b,term:'2025학년도 1학기',code:'DEF'}]},
      {subjects:[{...a,sections:[{...a.sections[0],enabled:false,sessions:[time,time]}]}]},
      {subjects:[{...a,sections:[{...a.sections[0],sessions:[{...time,online:'false'}]}]}]},
      {subjects:[{...a,source:'비공개'}]}, {subjects:[{...a,sections:Array(2049).fill(a.sections[0])}]}]) {
      expect(()=>parsePlan(JSON.stringify({...doc,...patch}))).toThrow(BackupError);
    }
  });
});
