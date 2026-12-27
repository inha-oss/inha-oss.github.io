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
