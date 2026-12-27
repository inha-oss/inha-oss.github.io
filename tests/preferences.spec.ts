import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function download(page:Page,selector:string) {
  const [download] = await Promise.all([page.waitForEvent('download'),page.locator(selector).click()]);
  return readFile(await download.path());
}

test.beforeEach(async ({page})=>{
  await page.goto('/tools/timetable/',{waitUntil:'networkidle'});
  await page.locator('#examples').click();
});

test('온라인 포함 교시와 요일 제외·충돌·해제 후 추천 순서와 기준 비교',async ({page})=>{
  await page.locator('#exclusions summary').click();
  await page.locator('#block-day').selectOption('목');
  await page.locator('#block-start').fill('3');
  await page.locator('#block-add').click();
  await expect(page.locator('#block-error')).toContainText('정수');
  await page.locator('#block-end').fill('5');
  await page.locator('#block-add').click();
  await page.locator('#block-add').click();
  await expect(page.locator('#block-error')).toContainText('겹칩니다');
  await page.locator('#generate').click();
  await expect(page.locator('#status')).toContainText('조합 9개');
  await page.locator('#pin').click();
  for (const option of ['campus','streak','gaps']) {
    await page.locator('#order').selectOption(option);
    await expect(page.locator('#preference')).toBeVisible();
    await expect(page.locator('#details')).not.toContainText('웹 프로그래밍 02분반');
    await expect(page.locator('#current-summary')).not.toContainText('미정');
  }
  await expect(page.locator('#pin')).toHaveAttribute('aria-pressed','true');
  await page.locator('#block-day').selectOption('월');
  await page.locator('#block-all').check();
  await page.locator('#block-add').click();
  await expect(page.locator('#results')).toBeHidden();
  await page.locator('#generate').click();
  await expect(page.locator('#status')).toContainText('웹 프로그래밍 필수 과목');
  await page.locator('#blocks button').last().click();
  await page.locator('#generate').click();
  await expect(page.locator('#status')).toContainText('조합 9개');
});

test('즐겨찾기는 정렬·조건 변경 후에도 원래 시간표와 비교할 수 있고 초기화 시 삭제된다',async ({page})=>{
  await page.locator('#generate').click();
  await expect(page.locator('#details')).toContainText('자료구조');
  const first = await page.locator('#details').textContent();
  await page.locator('#favorite').click();
  await page.locator('#next').click();
  await page.locator('#favorite').click();
  await page.locator('#order').selectOption('days');
  await expect(page.locator('#saved-count')).toHaveText('2');
  await page.locator('#max').fill('6');
  await page.locator('#favorites summary').click();
  await expect(page.locator('#compare-saved')).toBeDisabled();
  await page.locator('#saved-picker').selectOption('0');
  await expect(page.locator('#saved-details')).toHaveText(first!);
  await page.locator('#generate').click();
  await page.locator('#compare-saved').click();
  await expect(page.locator('#baseline-details')).toHaveText(first!);
  await expect(page.locator('#current-summary')).toContainText('6학점');
  await expect(page.locator('#difference')).toContainText('-6학점');
  await page.locator('#favorites summary').click();
  await page.locator('#remove-saved').click();
  await expect(page.locator('#saved-count')).toHaveText('1');
  await page.locator('#reset').click();
  await expect(page.locator('#saved-picker')).toBeEmpty();
  await expect(page.locator('#saved-details')).toBeEmpty();
  await expect(page.locator('#favorites')).toBeHidden();
});

test('모바일에서 키보드로 요일을 골라 고정·온라인·요일 없는 수업과 공강을 구분한다',async ({page})=>{
  await page.setViewportSize({width:320,height:760});
  await page.locator('#generate').click();
  await page.getByRole('button',{name:'목요일'}).press('Enter');
  await expect(page.getByRole('button',{name:'목요일'})).toHaveAttribute('aria-pressed','true');
  const agenda = page.locator('#agenda');
  await expect(agenda).toContainText('목 2–3교시 (온라인)');
  await expect(agenda).toContainText('비동기');
  await page.getByRole('button',{name:'토요일'}).press('Space');
  await expect(agenda).toContainText('토요일 · 고정 수업 0개');
  await page.locator('#next').click();
  await expect(agenda).toContainText('시간 미정');
  await page.locator('#choices').selectOption('3');
  await expect(agenda).toContainText('토 3–5교시');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  await page.emulateMedia({media:'print'});
  await expect(agenda).toBeHidden();
  await expect(page.locator('#grid')).toBeVisible();
  await page.emulateMedia({media:'screen'});
  await page.locator('#week-view').click();
  await expect(page.getByRole('columnheader',{name:'토'})).toBeVisible();
  await expect(page.getByRole('rowheader',{name:'10'})).toBeVisible();
});

test('즐겨찾기 한도에서는 기존 12개를 보존하고 파일 복원 확정 시에만 비운다',async ({page})=>{
  await page.locator('#generate').click();
  for (let i=0;i<13;i++) {
    await page.locator('#choices').selectOption(String(i));
    await page.locator('#favorite').click();
  }
  await expect(page.locator('#favorite-status')).toContainText('최대 12개');
  await expect(page.locator('#saved-picker option')).toHaveCount(12);
  const buffer = await download(page,'#save-plan');
  const load = (data:Buffer)=>page.locator('#backup-file').setInputFiles({name:'plan.json',mimeType:'application/json',buffer:data});
  await load(Buffer.from('null'));
  await expect(page.locator('#backup-status')).toContainText('올바르지 않습니다');
  await load(buffer);
  await page.locator('#restore-cancel').click();
  await expect(page.locator('#saved-picker option')).toHaveCount(12);
  await load(buffer);
  await page.locator('#restore-apply').click();
  await expect(page.locator('#saved-picker option')).toHaveCount(0);
  await expect(page.locator('#status')).toContainText('즐겨찾기를 비웠습니다');
});

test('기기 안에서 PNG와 JSON을 저장하고 취소·실패 시 기존 입력을 유지한다',async ({page})=>{
  await page.setViewportSize({width:375,height:812});
  const requests:string[] = [];
  page.on('request',r=>{if(/^https?:/.test(r.url())) requests.push(r.url());});
  await page.locator('#find').fill('개인검색어');
  await page.locator('#min').fill('8.5');
  await page.locator('#exclusions summary').click();
  await page.locator('#block-day').selectOption('토');
  await page.locator('#block-all').check();
  await page.locator('#block-add').click();
  await page.locator('#generate').click();
  await page.locator('#order').selectOption('campus');
  const before = await page.locator('#details').textContent();
  const image = await download(page,'#save-image');
  expect(image.subarray(0,8)).toEqual(Buffer.from([137,80,78,71,13,10,26,10]));
  expect(image.readUInt32BE(16)).toBe(1080);
  expect(image.readUInt32BE(20)).toBeGreaterThan(800);
  const data = await download(page,'#save-plan');
  expect(data.toString()).not.toMatch(/개인검색어|sectionKeys|combinations/);
  const restore = (buffer:Buffer) => page.locator('#backup-file').setInputFiles({name:'plan.json',mimeType:'application/json',buffer});
  await page.locator('#max').fill('9');
  await restore(Buffer.from('{bad'));
  await expect(page.locator('#backup-status')).toContainText('기존 입력');
  await restore(Buffer.alloc(8*1024*1024+1));
  await expect(page.locator('#backup-status')).toContainText('8 MiB');
  await restore(data);
  await page.locator('#restore-cancel').click();
  await expect(page.locator('#max')).toHaveValue('9');
  await page.locator('#reset').click();
  await expect(page.locator('#blocks')).toBeEmpty();
  await restore(data);
  await expect(page.locator('#restore-summary')).toContainText('4과목');
  await page.locator('#restore-apply').click();
  await expect(page.locator('#min')).toHaveValue('8.5');
  await expect(page.locator('#blocks')).toContainText('토 하루 종일');
  await expect(page.locator('#results')).toBeHidden();
  await page.locator('#generate').click();
  await expect(page.locator('#order')).toHaveValue('campus');
  await expect(page.locator('#details')).toHaveText(before!);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(requests).toEqual([]);
});
