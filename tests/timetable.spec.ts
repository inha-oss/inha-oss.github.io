import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const path = '/tools/timetable/';
const course = (page: Page, name: string) => page.getByRole('group', { name: new RegExp(name) });
async function add(page: Page, name: string) {
  await page.locator('#add').click();
  await page.getByLabel('과목명').fill(name);
}
const save = (page: Page) => page.getByRole('button',{name:'과목 저장'}).click();

test('기존 즐겨찾기는 검색어나 해시를 옮기지 않고 조합기로 연결한다', async ({page}) => {
  const old = '/inha-sugang-timetable-generator/';
  for (const suffix of ['', 'index.html', '?search=sample#selection']) {
    await page.goto(old + suffix);
    await expect(page).toHaveURL(path);
    await expect(page.locator('#examples')).toBeVisible();
    expect(await page.evaluate(() => document.referrer)).toBe('');
  }
  expect((await page.request.get(old+'data/metadata.json')).status()).toBe(404);
});

test('기본 학점과 0학점 분반을 구분하고 일정이 없으면 다운로드를 막는다', async ({page}) => {
  await page.goto(path);
  await add(page,'실습');
  await page.locator('#more').click();
  const override = page.locator('.section-units').last();
  await override.fill('1.25');
  await save(page);
  await expect(override).toBeFocused();
  await override.fill('0');
  await page.locator('.slot select').first().selectOption('online');
  await page.getByLabel('수업 방식').last().selectOption('async');
  await save(page);
  await page.locator('#courses button').first().click();
  await page.locator('#credits').fill('2.5');
  await save(page);
  await page.locator('#generate').click();
  await expect(page.locator('#current-summary')).toContainText('2.5학점');
  for (const kind of ['온라인','비동기']) {
    await page.locator('#calendar').click();
    await expect(page.locator('#cal-alert')).toContainText('저장할 대면 수업이 없습니다');
    await expect(page.locator('#cal-skipped')).toContainText(kind);
    await expect(page.locator('#cal-file')).toBeHidden();
    await page.locator('#cal-close').click();
    if (kind === '온라인') await page.locator('#next').click();
  }
  await expect(page.locator('#current-summary')).toContainText('0학점');
});

test('고정한 기준은 정렬과 페이지 이동을 따라 바뀌지 않는다', async ({page}) => {
  await page.goto(path);
  await page.locator('#examples').click();
  await page.locator('#generate').click();
  await page.locator('#choices').selectOption('19');
  const text = await page.locator('#details').textContent();
  await page.locator('#pin').click();
  await expect(page.locator('#choices')).toHaveValue('20');
  await expect(page.locator('#baseline-details')).toHaveText(text!);
  await page.locator('#order').selectOption('credits');
  await expect(page.locator('#baseline-details')).toHaveText(text!);
  await page.locator('#order').selectOption('original');
  await page.locator('#choices').selectOption('19');
  await expect(page.locator('#difference')).toContainText('기준과 같은 조합');
  await expect(page.locator('.schedules table:visible')).toHaveCount(1);
  await page.locator('#pin').click();
  await expect(page.locator('#difference')).toBeHidden();
});

test('도구에서 진입해 예시 검색, 대체 분반, 정렬, 20개씩 탐색, 수정과 초기화', async ({page}) => {
  await page.goto('/tools/');
  await page.getByRole('link',{name:'시간표 조합기 열기'}).click();
  await page.locator('#examples').click();
  await page.getByRole('searchbox').fill('웹프로');
  await expect(page.locator('#courses fieldset:visible')).toHaveCount(1);
  await page.locator('#generate').click();
  await expect(page.locator('#status')).toContainText('조합 27개');
  await expect(page.locator('#choices option')).toHaveCount(20);
  await expect(page.locator('#conflict')).toContainText('월 3교시');
  await expect(page.locator('#details')).toContainText('웹 프로그래밍 02분반');
  await page.locator('#choices').selectOption('19');
  await page.locator('#next').click();
  await expect(page.locator('#choices option')).toHaveCount(7);
  await page.locator('#range').selectOption('0');
  await expect(page.locator('#choices')).toHaveValue('0');
  await page.locator('#range').selectOption('20');
  await expect(page.locator('#choices')).toHaveValue('20');
  await page.locator('#order').selectOption('days');
  await expect(page.locator('#choices')).toHaveValue('0');
  await course(page,'웹 프로그래밍').getByRole('checkbox',{name:/02분반/}).uncheck();
  await expect(page.locator('#file')).not.toHaveAttribute('href',/./);
  await page.locator('#find').fill('');
  await course(page,'자료구조').getByRole('checkbox',{name:/02분반/}).uncheck();
  await page.locator('#generate').click();
  await expect(page.locator('#status')).toContainText('조합이 없습니다');
  await expect(page.locator('#conflict')).toContainText('자료구조 01분반');
  await page.locator('#reset').click();
  await expect(page.locator('#courses fieldset')).toHaveCount(0);
  await expect(page.locator('#details')).toBeEmpty();
});

test('입력 오류는 해당 칸에 초점을 두고 불완전한 결과를 남기지 않는다', async ({page}) => {
  await page.goto(path);
  await page.locator('#generate').click();
  await expect(page.locator('#add')).toBeFocused();
  await add(page,'가상 과목');
  await page.locator('#credits').fill('0.25');
  await save(page);
  await expect(page.locator('#credits')).toBeFocused();
  await page.locator('#credits').fill('1.5');
  await page.locator('#editor').getByLabel('시작 교시').fill('3');
  await save(page);
  await expect(page.locator('#editor').getByLabel('끝 교시')).toBeFocused();
  await page.locator('#editor').getByLabel('끝 교시').fill('4');
  await save(page);
  await page.locator('#min').fill('6');
  await page.locator('#max').fill('3');
  await page.locator('#generate').click();
  await expect(page.locator('#max')).toBeFocused();
  await expect(page.locator('#results')).toBeHidden();
});

test('모바일 입력은 네트워크나 저장소에 남지 않고 미정·격자 밖 수업도 내보낸다', async ({page,context}) => {
  await page.setViewportSize({width:320,height:800});
  await page.route('**/tools/timetable/', async route => {
    const response = await route.fetch();
    await route.fulfill({response,headers:{...response.headers(),'permissions-policy':'clipboard-write=()'}});
  });
  await page.goto(path,{waitUntil:'networkidle'});
  const sentinel = '가상문구-73A';
  const requests: string[] = [], logs: string[] = [];
  page.on('request',r => requests.push(r.url()));
  page.on('console',m => logs.push(m.text()));
  await add(page,sentinel);
  await page.getByLabel('수업 방식').selectOption('online');
  await page.locator('#editor').getByLabel('요일').selectOption('토');
  await page.locator('#editor').getByLabel('시작 교시').fill('11');
  await page.locator('#editor').getByLabel('끝 교시').fill('12');
  await page.getByRole('button',{name:/수업 추가/}).click();
  await page.getByLabel('수업 방식').last().selectOption('tbd');
  await expect(page.locator('#editor').evaluate(el=>el.scrollWidth<=el.clientWidth)).resolves.toBe(true);
  await save(page);
  await page.locator('#find').fill(sentinel);
  await page.locator('#generate').click();
  await expect(page.locator('#details')).toContainText('토 11–12교시 (온라인)');
  await expect(page.locator('#choices option')).toContainText('검증 미완료');
  await expect(page.getByText('시간 미정 · 검증 미완료', { exact: true })).toBeVisible();
  await page.locator('#copy').click();
  await expect(page.locator('#text')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.locator('#file').click();
  const exported = await readFile(await (await download).path(), 'utf8');
  expect(exported).toContain(sentinel);
  expect(exported).toContain('시간 미정 · 검증 미완료');
  expect(exported).toContain('토 11–12교시');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  await page.locator('#reset').click();
  await expect(page.locator('#text')).toHaveValue('');
  expect(requests).toEqual([]);
  expect(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage,location.href]))).not.toContain(sentinel);
  expect(JSON.stringify(await context.cookies())).not.toContain(sentinel);
  expect(logs.join('')).not.toContain(sentinel);
  await page.reload();
  await expect(page.locator('#find')).toHaveValue('');
  await expect(page.locator('#courses')).not.toContainText(sentinel);
});

test('계산 중 취소하고 같은 과목으로 다시 계산한다', async ({page}) => {
  await page.goto(path);
  await page.locator('#examples').click();
  // Invoke both real controls in one browser task before a worker message can arrive.
  await page.evaluate(() => {
    document.querySelector<HTMLButtonElement>('#generate')!.click();
    document.querySelector<HTMLButtonElement>('#cancel')!.click();
  });
  await expect(page.locator('#status')).toContainText('취소했습니다');
  await expect(page.locator('#results')).toBeHidden();
  await page.locator('#generate').click();
  await expect(page.locator('#choices option')).toHaveCount(20);
});

test('Worker를 막은 환경에서는 입력을 보존하고 계산 실패로 안내한다', async ({page}) => {
  await page.route('**/tools/timetable/', async route => {
    const response = await route.fetch();
    await route.fulfill({response,headers:{...response.headers(),'content-security-policy':"worker-src 'none'"}});
  });
  await page.goto(path);
  await page.locator('#examples').click();
  await page.locator('#generate').click();
  await expect(page.locator('#status')).toContainText('계산을 시작할 수 없습니다');
  await expect(course(page,'자료구조')).toBeVisible();
  await expect(page.locator('#results')).toBeHidden();
});

test.describe('스크립트 차단',()=>{
  test.use({javaScriptEnabled:false});
  test('이전 주소에서도 JavaScript 없이 사용 안내를 찾는다',async ({page})=>{
    await page.goto('/inha-sugang-timetable-generator/');
    await expect(page).toHaveURL(path);
    await expect(page.locator('#unavailable a')).toHaveAttribute('href','/projects/timetable/');
    await expect(page.locator('#generate')).toBeHidden();
  });
});
