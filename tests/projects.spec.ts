import { expect, test } from '@playwright/test';

test('검색과 필터를 조합하고 키보드로 전체 목록 복구', async ({ page }) => {
  // Include the browser's late favicon request in the initial page load.
  await page.goto('/projects/', { waitUntil: 'networkidle' });
  const box = page.getByRole('searchbox');
  const visible = page.locator('.cards article:visible');
  const requests: string[] = [];
  page.on('request', req => requests.push(req.url()));
  await box.fill('  시간표  '.normalize('NFD'));
  await expect(visible).toHaveCount(2);
  await page.getByRole('button', { name: '참고·기록' }).click();
  await expect(visible).toHaveCount(1);
  await expect(visible).toContainText('안드로이드');
  await box.fill('일치하지 않는 검색어');
  await expect(page.getByRole('status')).toContainText('0개');
  await page.getByRole('button', { name: '전체 프로젝트 보기' }).press('Enter');
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('');
  await expect(visible).toHaveCount(5);
  expect(requests).toEqual([]);
  expect(new URL(page.url()).search).toBe('');
});

test('목록에서 상세로 이동하고 새로고침해도 원본과 지원 경로가 남는다', async ({page}) => {
  await page.goto('/projects/');
  await page.getByRole('link', {name:'수강 시간표 생성기'}).click();
  await page.reload();
  await expect(page.getByRole('heading', {name:'수강 시간표 생성기'})).toBeVisible();
  await expect(page.getByRole('link', {name:'코드 저장소'})).toHaveAttribute('href', 'https://github.com/inha-oss/inha-sugang-timetable-generator');
  const help = page.getByRole('main').getByRole('link', { name: '도움받기', exact: true });
  await expect(help).toBeVisible();
  await expect(help).toHaveAttribute('href', '/support/');
});

test('기한이 지난 탭은 모든 화면에서 실행 링크 대신 도움말 제공', async ({page}) => {
  await page.clock.install({ time: new Date('2099-06-01T00:00:00+09:00') });
  for (const path of ['/', '/projects/', '/projects/timetable/', '/tools/']) {
    await page.goto(path);
    const card = page.locator('article').filter({hasText: path.includes('/timetable/') ? '지원 범위' : '수강 시간표 생성기'});
    await expect(card).toContainText('재확인 필요');
    await expect(card.locator('a[href*="github.io/inha-sugang"]')).toHaveCount(0);
    await expect(card.getByRole('link', { name: '이용 도움말' })).toBeVisible();
  }
});
