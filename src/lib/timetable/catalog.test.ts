import { describe, expect, it } from 'vitest';
import { parseCatalog, CatalogError } from './catalog';
import { createSearch } from './search';
import { invalidField } from './validate';
import { solve } from './solve';

const row = { sno:'LAB101-01', subject:'자료 구조', deptName:'가상 컴퓨터공학과', time:'월1,월2,토3', credit:'3.0' };
const meta = { term:'2026학년도 2학기', source:'합성 자료', date:'2026-09-01' };
const file = (name:string, value:unknown) => ({name, text:JSON.stringify(value)});
const parse = (...rows:object[]) => parseCatalog([file('data.json',rows)], meta, '2026-09-01');

describe('학기별 목록', () => {
  it('과목과 분반을 합치고 공개 범위 밖의 필드는 버린다', () => {
    const {courses} = parse({...row,name_pf:'예시이름',bigo:'예시비고',place:'예시건물'},
      {...row,deptName:'소프트웨어학과'}, {...row,sno:'LAB101-02'});
    expect(courses).toEqual([{
      code:'LAB101', name:'자료 구조', creditUnits:6,
      sections:['01','02'].map(name => ({name,sessions:[{kind:'fixed',day:1,start:1,end:2},{kind:'fixed',day:6,start:3,end:3}],
        listings:(name==='01' ? ['가상 컴퓨터공학과','소프트웨어학과'] : ['가상 컴퓨터공학과']).map(d=>({departments:[d],categories:[]}))})),
    }]);
  });
  it.each([{credit:'0.25'},{credit:'4'}, {time:'화3'}, {time:'월1,2'}, {time:'월0'}, {time:'셀'},
    {subject:'다른 과목'}, {subject:'  '}, {sno:'LAB101'}, {deptName:42}])('일관되지 않은 분반 거절: %j', change => {
    expect(() => parse(row,{...row,...change})).toThrow(CatalogError);
  });
  it.each(['','2026-02-29','2026-09-02','09/01/2026'])('잘못된 기준일 %s', date=>{
    expect(()=>parseCatalog([file('data.json',[row])],{...meta,date},meta.date)).toThrow(/기준일/);
  });
  it('메타데이터와 입력의 모순, 일부 빈 파일을 거절한다',()=>{
    const records = file('data.json',[row]);
    for(const override of [{date:'2026-03-01'}, {date:meta.date,term:'2026학년도 1학기'}]) {
      expect(()=>parseCatalog([records,file('metadata.json',override)],meta,meta.date)).toThrow(/일치/);
    }
    expect(()=>parseCatalog([records,file('additional.json',[])],meta,meta.date)).toThrow(/빈 강의/);
    expect(()=>parseCatalog([file('metadata.json',{date:meta.date})],meta,meta.date)).toThrow(/목록/);
  });
  it('TSV 학점·교시와 학과 공란을 구분하고 잘못된 열을 거절한다',()=>{
    const tsv = { name:'demo.tsv',text:'학수번호\t과목명\t학점\t학과\t교시\r\nLAB-1\t예시\t1.5\t\t비동기,미정\r\n' };
    expect(parseCatalog([tsv],meta,meta.date).courses[0]).toMatchObject({creditUnits:3,sections:[{listings:[{departments:[],categories:[]}],sessions:[{kind:'async'},{kind:'tbd'}]}]});
    expect(()=>parseCatalog([{...tsv,text:tsv.text+'한 열'}],meta,meta.date)).toThrow(/열 수/);
  });
  it('0교시는 같은 요일의 0교시만 차단하며 웹 코드나 확인된 시간으로 바꾸지 않는다',()=>{
    const list = parse({...row,time:'월0,월0,월1'}, {...row,sno:'X-01',time:'월0'}, {...row,sno:'X-02',time:'토0,셀0'});
    const courses = list.courses.map(c=>({courseKey:c.code,required:true,creditUnits:c.creditUnits,
      sections:c.sections.map(s=>({sectionKey:c.code+s.name,sessions:s.sessions}))}));
    const job = {type:'solve' as const,jobId:1,courses,minUnits:0,maxUnits:12};
    expect(courses[0].sections[0].sessions).toEqual([{kind:'tbd',zeroDay:1},{kind:'fixed',day:1,start:1,end:1}]);
    expect(invalidField(job)).toBeUndefined();
    expect(solve(job)).toMatchObject({conflict:{zeroDay:1},combinations:[{sectionKeys:['LAB10101','X02'],unverifiedKeys:['LAB10101','X02']}]});
    for (const invalid of [{zeroDay:7},{zeroDay:0},{zeroDay:1,web:0}]) {
      courses[0].sections[0].sessions = [{kind:'tbd', ...invalid}];
      expect(invalidField(job)).toMatch(/\.zeroDay$/);
    }
  });
  it('같은 웹 코드는 충돌하고 다른 코드의 미정 경고는 유지한다',()=>{
    const list=parse({...row,time:'셀0'}, {...row,sno:'X-01',time:'셀0'}, {...row,sno:'X-02',time:'셀13'});
    const courses = list.courses.map(c=>({courseKey:c.code,required:true,creditUnits:c.creditUnits,
      sections:c.sections.map(s=>({sectionKey:c.code+s.name,sessions:s.sessions}))}));
    const job = {type:'solve' as const, jobId:1, courses,minUnits:0,maxUnits:12};
    expect(solve(job)).toMatchObject({conflict:{web:0},combinations:[{sectionKeys:['LAB10101','X02'],unverifiedKeys:['LAB10101','X02']}]});
    courses[0].sections[0].sessions=[{kind:'tbd',web:-1}];
    expect(invalidField(job)).toMatch(/\.web$/);
  });
});

describe('강의 검색',()=>{
  it('다른 학과용 이수 구분이나 다른 분반의 학과로 일치시키지 않는다',()=>{
    const {courses} = parse({...row,category:'전공필수 · 설계'}, {...row,deptName:'기계공학과',category:'교양'},
      {...row,sno:'LAB101-02',deptName:'기계공학과',category:'전공선택'});
    const find = createSearch(courses);
    expect(find('','기계','전공필수')).toEqual([]);
    expect(find('lab101-02','컴퓨터','')).toEqual([]);
    expect(find('ㅈㄹ','컴퓨터','설계')[0].sections.map(s=>s.name)).toEqual(['01']);
    expect(find('','기계','전공선택')[0].sections.map(s=>s.name)).toEqual(['02']);
    expect(find('','','')[0].sections.map(s=>s.name)).toEqual(['01','02']);
  });
  it('TSV 마지막 열이 비어도 구분 없는 분반을 유지한다',()=>{
    const text='학수번호\t과목명\t학점\t학과\t교시\t이수구분\nABC-1\t예시\t1.5\t\t토1\t교양\nABC-2\t예시\t1.5\t\t토2\t\n';
    const find=createSearch(parseCatalog([{name:'a.tsv',text}],meta,meta.date).courses);
    expect(find('','','교양')[0].sections.map(s=>s.name)).toEqual(['1']);
    expect(find('','')[0].sections).toHaveLength(2);
  });
  const {courses}=parse(row,{...row,sno:'LAB101-02'}, {...row,sno:'OTH-01',subject:'자료 분석',deptName:'디자인학과'});
  const search=createSearch(courses);
  it.each(['자료구조','자료 구조'.normalize('NFD'),'ㅈㄹ ㄱㅈ','ᄌᄅᄀᄌ','lab101','Lab101-02','ＬＡＢ１０１'])('%s 검색',query=>{
    expect(search(query,'').map(c=>c.course.code)).toEqual(['LAB101']);
  });
  it('학과 조건을 함께 적용하고 초기화로 입력 순서를 복원한다',()=>{
    expect(search('ㅈㄹ','가상컴퓨터').map(c=>c.course.code)).toEqual(['LAB101']);
    expect(search('구조','디자인')).toEqual([]);
    expect(search('','디자인').map(c=>c.course.code)).toEqual(['OTH']);
    expect(search('','').map(c=>c.course.code)).toEqual(['LAB101','OTH']);
  });
});
