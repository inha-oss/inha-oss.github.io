import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { register, report } from '../../scripts/content';
import { checkLinks, checkTarget } from '../../scripts/links';

const today = '2030-02-27';
const base = { slug:'one', title:'예시', summary:'연습', checkedOn:today, reviewOn:'2030-03-06' };
const post = { ...base, kind:'news', origin:'external', publishedOn:today, source:'https://example.org/news' };
const draft = (fields: object) => `---\n${JSON.stringify(fields)}\n---\n본문`;
function sandbox(cleanup: (fn: () => void) => void) {
  const dir = mkdtempSync(join(tmpdir(), 'inha-review-'));
  cleanup(() => rmSync(dir, {recursive:true,force:true}));
  for (const section of ['news','events','projects']) mkdirSync(join(dir,section));
  const file = join(dir,'one.md');
  const manifest = join(dir,'publications.json');
  writeFileSync(manifest, '{}');
  return {dir, file, manifest};
}

it('외부 소식은 검토 전 링크를 숨기고 기존 원고와 출처를 덮어쓰지 않는다', ({onTestFinished}) => {
  const {dir,file,manifest} = sandbox(onTestFinished);
  writeFileSync(file,draft(post));
  register(dir,file,'발행처',today);
  writeFileSync(file,draft({...post, title:'바뀐 제목'}));
  expect(() => register(dir,file,'다른 곳',today)).toThrow(/이미 등록/);
  expect(readFileSync(join(dir,'news/one.md'),'utf8')).toBe(draft(post));
  expect(JSON.parse(readFileSync(manifest,'utf8'))['news/one']).toEqual({publisher:'발행처',url:post.source,available:false});
});

it('미래 발행·미등록 파일 충돌 시 목록을 변경하지 않는다', ({onTestFinished}) => {
  const {dir,file,manifest} = sandbox(onTestFinished);
  writeFileSync(file,draft({...post,publishedOn:'2030-03-01'}));
  expect(() => register(dir,file,'발행처',today)).toThrow(/미래/);
  expect(readdirSync(join(dir,'news'))).toEqual([]);
  writeFileSync(file,draft(post));
  writeFileSync(join(dir,'news/one.md'),'검토 중');
  expect(() => register(dir,file,'발행처',today)).toThrow(/EEXIST/);
  expect(readFileSync(join(dir,'news/one.md'),'utf8')).toBe('검토 중');
  expect(readFileSync(manifest,'utf8')).toBe('{}');
});

it('경과·당일·7일 이내, 자정에 끝난 행사와 취소를 구분한다', ({onTestFinished}) => {
  const {dir,file} = sandbox(onTestFinished);
  for (const name of readdirSync('src/content/projects')) {
    if (!name.endsWith('.md')) continue;
    const metadata = JSON.parse(readFileSync(join('src/content/projects',name),'utf8').split('---')[1]);
    writeFileSync(join(dir,'projects',name),draft({...metadata,checkedOn:'2030-02-25',reviewOn:'2030-02-26'}));
  }
  writeFileSync(file,draft(post));
  register(dir,file,'발행처',today);
  const event = {...base,kind:'event',reviewOn:'2030-02-28',startAt:`${today}T23:00:00+09:00`,endAt:'2030-02-28T00:00:00+09:00',cancelled:false};
  writeFileSync(file,draft(event));
  register(dir,file,'주최',today);
  const second = join(dir,'two.md');
  writeFileSync(second,draft({...event,slug:'two',cancelled:true}));
  register(dir,second,'주최',today);
  const before = report(dir,new Date('2030-02-27T14:59:59Z'));
  expect(before).toMatch(/news\/one.*7일 이내 · 원문 확인/);
  expect(before).toMatch(/events\/one.*진행 중.*행사 일정 대조/);
  expect(before).toMatch(/events\/two.*취소.*7일 이내 \|/);
  const end = report(dir,new Date('2030-02-27T15:00:00Z'));
  expect(end).toMatch(/events\/one.*종료.*오늘까지 \|/);
  expect(end).toMatch(/projects\/timetable.*기한 경과/);
});

it('서명된 주소·다른 호스트·인증 정보·미승인 포트에 요청하지 않는다', () => {
  for (const url of ['https://github.com/other/repo','http://github.com/inha-oss', 'https://github.com.invalid/inha-oss',
    'https://user@github.com/inha-oss','https://github.com:8080/inha-oss','https://cafe.naver.com/x?key=example']) {
    expect(checkTarget(new URL(url))).toBeNull();
  }
});

it('양식 입력 대신 원본 파일만 확인하고 리디렉션·요청 제한을 자동 추적하지 않는다', async () => {
  const org = 'https://github.com/inha-oss/.github';
  const calls: string[] = [];
  const output = await checkLinks(new Set([`${org}/issues/new?template=collaboration.yml&help=example`,
    `${org}/issues/new?template=collaboration.yml`, `${org}#one`,`${org}#two`,`${org}/issues`, 'https://cafe.naver.com/inhafcc']),
    async (url,init) => {
      expect(init).toMatchObject({method:'HEAD',credentials:'omit',redirect:'manual'});
      calls.push(String(url));
      return new Response(null,{status:[302,429,200][calls.length - 1]});
    });
  expect(calls).toEqual([`${org}/blob/main/.github/ISSUE_TEMPLATE/collaboration.yml`,org,'https://cafe.naver.com/inhafcc']);
  expect(output.warnings.join(' ')).toMatch(/302.*429.*생략/);
});
