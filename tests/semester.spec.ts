import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const course = {sno:'LAB101-001',subject:'가상자료구조',deptName:'테스트공학과',credit:'3.0',time:'월1,월2', name_pf:'비공개문구',bigo:'미사용비고'};
const json = (name:string, value:unknown) => ({name, mimeType:'application/json', buffer:Buffer.from(JSON.stringify(value))});
const data = [course,{...course,sno:'LAB101-002',time:'토2,셀0'}, {...course,sno:'ABC-01',subject:'그림',deptName:'미술학과',time:'셀0'}];
async function load(page:Page, rows:unknown, term='1학기', date='2025-03-01') {
  await page.locator('#open-import').click();
  await page.locator('#files').setInputFiles([json('data.json',rows),json('metadata.json',{date})]);
  await page.locator('#year').fill('2025');
  await page.locator('#term').selectOption(term);
  await page.locator('#publisher').fill('테스트 제공처');
  await page.locator('#authorized').check();
  await page.locator('#read-files').click();
}

test.beforeEach(async ({page})=>{
  await page.goto('/tools/timetable/',{waitUntil:'networkidle'});
  await page.locator('#catalog summary').click();
});

test('이수 구분과 학과가 일치하는 분반만 기본 선택하고 백업에서 학과·이수 정보는 뺀다',async ({page})=>{
  await load(page,[{...course,category:'전공필수'}, {...course,deptName:'미술학과',category:'교양선택'},
    {...data[1],category:'전공선택'}, {...course,sno:'LAB101-003',category:'전공선택',time:'수3'}]);
  await page.locator('#department').fill('테스트');
  await page.locator('#category').selectOption('교양선택');
  await expect(page.locator('#offerings li')).toHaveCount(0);
  await page.locator('#category').selectOption('전공선택');
  const sections = page.locator('#offerings option');
  await expect(sections).toHaveCount(3);
  await expect(page.locator('#offerings')).not.toContainText('001분반');
  await page.locator('#offerings button').click();
  await page.locator('#generate').click();
  await expect(page.locator('#status')).toContainText('조합 2개');
  await page.locator('#clear-query').click();
  await expect(page.locator('#category')).toHaveValue('');
  await expect(sections).toHaveCount(4);
  await expect(page.locator('#courses').getByRole('checkbox',{name:/001분반/})).not.toBeChecked();
  await expect(page.locator('#status')).toContainText('조합 2개');
  const [download] = await Promise.all([page.waitForEvent('download'),page.locator('#save-plan').click()]);
  expect(await readFile(await download.path(),'utf8')).not.toMatch(/listings|미술학과|전공필수|전공선택/);
});

test('분반별 학점으로 계산하고 고정 조합이 아닌 현재 조합만 한국 시각으로 저장한다',async ({page})=>{
  const requests:string[] = [];
  page.on('request', r => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
  await load(page,[course,{...data[1],credit:'1.5'}]);
  await expect(page.locator('#offerings')).toContainText('1.5–3학점');
  await page.locator('#offerings button').click();
  await page.locator('#generate').click();
  await page.locator('#pin').click();
  await expect(page.locator('#difference')).toContainText('-1.5학점');
  await expect(page.locator('#baseline')).toContainText('LAB101-001');
  await expect(page.locator('#current')).toContainText('LAB101-002');
  await expect(page.locator('#current-summary')).toContainText('검증 미완료');
  await page.emulateMedia({media:'print'});
  await expect(page.locator('#courses')).toBeHidden();
  await expect(page.locator('#offerings')).toBeHidden();
  await expect(page.locator('.schedules table:visible')).toHaveCount(2);
  await expect(page.locator('#pin')).toBeHidden();
  await page.emulateMedia({media:'screen'});
  await page.locator('#calendar').click();
  await expect(page.locator('#cal-skipped')).toContainText('셀0');
  await page.locator('#cal-start').fill('2026-03-01');
  await page.locator('#cal-end').fill('2026-03-13');
  await page.getByLabel('종료 시각').fill('09:55');
  await page.getByText('일정 미리보기').click();
  await expect(page.locator('#cal-preview')).toContainText('매주 토요일 09:30–09:55 · 1회');
  await page.locator('#cal-end').fill('2026-03-14');
  const link = page.locator('#cal-file');
  await expect(link).not.toHaveAttribute('href', /./);
  await page.getByText('일정 미리보기').click();
  await expect(page.locator('#cal-preview')).toContainText('2026-03-07 ~ 2026-03-14');
  const [download] = await Promise.all([page.waitForEvent('download'),link.click()]);
  expect(download.suggestedFilename()).toBe('timetable.ics');
  const file = await readFile(await download.path(),'utf8');
  expect(file).toContain('DTEND;TZID=Asia/Seoul:20260307T095500');
  expect(file).toContain('SUMMARY:가상자료구조 LAB101-002');
  expect(file).toContain('RRULE:FREQ=WEEKLY;COUNT=2');
  expect(file).not.toMatch(/LAB101-001|셀0|비공개문구|테스트 제공처/);
  await page.keyboard.press('Escape');
  await expect(link).not.toHaveAttribute('href',/./);
  await page.locator('#max').fill('1.5');
  await expect(page.locator('#baseline')).toBeHidden();
  await page.locator('#generate').click();
  await expect(page.locator('#choices option')).toHaveCount(1);
  await expect(page.locator('#details')).toContainText('LAB101-002 · 1.5학점');
  expect(requests).toEqual([]);
});

test('선택한 과목만 복원한 뒤 같은 학기 강의 파일을 다시 열 수 있다',async ({page})=>{
  await load(page,data);
  await page.locator('#query').fill('LAB101');
  await page.locator('#offerings button').click();
  const [download] = await Promise.all([page.waitForEvent('download'),page.locator('#save-plan').click()]);
  const path = await download.path();
  expect(await readFile(path,'utf8')).not.toMatch(/그림|테스트 제공처|테스트공학과|비공개문구|미사용비고/);
  await page.locator('#backup-file').setInputFiles(path);
  await page.locator('#restore-apply').click();
  await expect(page.locator('#terms option')).toHaveCount(0);
  await page.locator('#catalog summary').click();
  await load(page,data,'2학기');
  await expect(page.locator('#load-error')).toContainText('2025학년도 1학기');
  await page.locator('#close-import').click();
  await load(page,data);
  await page.locator('#query').fill('LAB101');
  await expect(page.locator('#offerings button')).toBeDisabled();
  await page.locator('#query').fill('그림');
  await page.locator('#offerings button').click();
  await expect(page.locator('#courses fieldset')).toHaveCount(2);
});

test('기기 내 검색, 분반 선택, 웹 코드 충돌, 내보내기, 전체 초기화', async ({page,context})=>{
  const requests:string[] = [], logs:string[] = [];
  // A blob: worker resolves entirely inside Chrome. No HTTP(S) request is allowed, even to our own origin.
  context.on('request', r => {
    const url = new URL(r.url());
    if (url.protocol !== 'blob:' || url.origin !== new URL(page.url()).origin) requests.push(r.url());
  });
  page.on('websocket', ws => requests.push(ws.url()));
  page.on('console',m=>logs.push(m.text()));
  await load(page,data);
  await expect(page.locator('#source')).toContainText('테스트 제공처 · 2025학년도 1학기 · 기준일 2025-03-01');
  await page.locator('#query').fill('ㄱㅅㅈㄹ');
  await expect(page.locator('#offerings li')).toHaveCount(1);
  await page.locator('#department').fill('미술');
  await expect(page.locator('#found')).toContainText('검색 결과가 없습니다');
  await page.locator('#clear-query').click();
  await page.locator('#query').fill('lab101-002');
  await page.getByLabel('LAB101 분반 선택').selectOption('002');
  await page.locator('#offerings button').click();
  await expect(page.locator('#offerings button')).toBeDisabled();
  await expect(page.locator('#open-import')).toBeDisabled();
  await page.locator('#courses button').first().click();
  await page.getByRole('button',{name:'과목 저장'}).click();
  await page.locator('#query').fill('그림');
  await page.locator('#offerings button').click();
  await page.locator('#generate').click();
  await expect(page.locator('#conflict')).toContainText('셀0 코드 겹침');
  await expect(page.locator('#status')).toContainText('조합이 없습니다');
  await page.locator('#courses').getByRole('checkbox',{name:/001분반/}).check();
  await page.locator('#generate').click();
  await expect(page.locator('#status')).toContainText('조합 1개');
  await expect(page.locator('#details')).toContainText('LAB101-001');
  const pending = page.waitForEvent('download');
  await page.locator('#file').click();
  const text=await readFile(await (await pending).path(),'utf8');
  expect(text).toContain('2025학년도 1학기');
  expect(text).toContain('셀0 · 시간 미정 · 검증 미완료');
  expect(text).not.toMatch(/비공개문구|미사용비고/);
  expect(await page.locator('body').innerText()).not.toMatch(/비공개문구|미사용비고/);
  await page.locator('#reset').click();
  await page.locator('#catalog summary').click();
  await expect(page.locator('#offerings')).toBeEmpty();
  await expect(page.locator('#terms option')).toHaveCount(0);
  await expect(page.locator('#query')).toHaveValue('');
  await expect(page.locator('#files')).toHaveValue('');
  expect(requests).toEqual([]);
  expect(JSON.stringify([logs,await context.cookies(),page.url(),await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))])).not.toMatch(/가상자료구조|비공개문구|테스트 제공처|ㄱㅅㅈㄹ/);
});

test('두 학기를 따로 탐색하고 빈 파일·구버전·인코딩 오류가 정상 목록을 덮어쓰지 않는다', async ({page})=>{
  await page.setViewportSize({width:320,height:800});
  await load(page, data);
  await expect(page.locator('#offerings li')).toHaveCount(2);
  await load(page,Array.from({length:7},(_,i)=>({...course,sno:`D${i}-01`,subject:`가상${i}`})),'2학기','2025-09-01');
  await expect(page.locator('#offerings li')).toHaveCount(6);
  await page.locator('#forward-page').click();
  await expect(page.locator('#offerings li')).toHaveCount(1);
  await page.locator('#terms').selectOption('2025학년도 1학기');
  await expect(page.locator('#offerings li')).toHaveCount(2);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  await load(page,[]);
  await expect(page.locator('#load-error')).toContainText('빈 강의');
  await page.locator('#close-import').click();
  await load(page,data,'1학기','2024-04-01');
  await expect(page.locator('#load-error')).toContainText('오래된 파일');
  await page.locator('#files').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from([255])});
  await page.locator('#read-files').click();
  await expect(page.locator('#load-error')).toContainText('UTF-8');
  await page.locator('#close-import').click();
  await expect(page.locator('#source')).toContainText('2025-03-01');
  await expect(page.locator('#offerings li')).toHaveCount(2);
  await page.locator('#offerings button').first().click();
  await expect(page.locator('#terms')).toBeDisabled();
  await page.getByRole('button',{name:'삭제',exact:true}).click();
  await expect(page.locator('#terms')).toBeEnabled();
});
