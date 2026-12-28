import { test, expect } from '@playwright/test';

test('이용 상태와 기술·과제·검색 조건의 교집합을 찾고 키보드로 복구한다', async ({page}) => {
  await page.goto('/projects/');
  const results = page.locator('#project-list article:visible');
  await page.getByLabel('첫 기여 난이도').selectOption('입문');
  await expect(results).toContainText('수강 시간표 생성기');
  await page.getByLabel('기여 분야').selectOption('테스트');
  await expect(page.getByRole('status')).toContainText('0개');
  await page.getByLabel('첫 기여 난이도').selectOption('기초');
  await expect(results).toContainText('홈페이지 개발');
  await page.getByLabel('기술 스택').selectOption('Web Worker');
  await expect(page.getByRole('status')).toContainText('0개');
  await page.getByLabel('기술 스택').selectOption('Astro');
  await expect(results).toContainText('홈페이지 개발');
  await page.getByRole('button', {name:'바로 사용'}).click();
  await expect(page.getByRole('status')).toContainText('0개');
  await page.getByRole('button', {name:'조건 초기화'}).press('Enter');
  await expect(page.getByRole('searchbox')).toBeFocused();
  await page.getByRole('searchbox').fill('worker');
  await results.getByRole('link', {name:/첫 기여/}).click();
  await expect(page).toHaveURL('/projects/timetable/#contribute');
  await expect(page.locator('#contribute')).toBeInViewport();
});

test('계획안은 공개 번호 08의 두 원문을 구별하고 검색과 분류를 결합한다', async ({page}) => {
  await page.goto('/docs/');
  await page.getByRole('link',{name:'공개 계획안 찾아보기'}).press('Enter');
  const query = page.getByRole('searchbox');
  await expect(page.getByRole('heading', {name:'공개 계획안'})).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link',{name:'GitHub 원본 목차'})).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link',{name:'현행 기여 안내',exact:true})).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(query).toBeFocused();
  await query.fill('０８');
  const matches = page.locator('#plan-list li:visible');
  await expect(matches).toHaveCount(2);
  await expect(matches.first().locator('a')).toHaveAttribute('href', /privacy-policy.md$/);
  await expect(matches.last().locator('a')).toHaveAttribute('href', /security-policy.md$/);
  await page.getByLabel('계획 분류').selectOption('F');
  await expect(matches).toHaveCount(0);
  await query.fill('인수인계');
  await expect(matches).toContainText('42');
  await page.getByRole('button',{name:'조건 초기화'}).press('Enter');
  await expect(query).toBeFocused();
  await expect(matches).toHaveCount(40);
  await page.goto('/search/');
  await page.getByRole('searchbox').fill('08 보안 및 사고 대응');
  await page.locator('#results li:visible a').click();
  await expect(page.locator('#plan-security-policy')).toBeInViewport();
});

test('기념일은 내보내지 않고 지난 행사 파일도 기한 경과 뒤에는 안내만 남긴다', async ({page}) => {
  await page.goto('/events/teachers-day/');
  await expect(page.locator('main a[download]')).toHaveCount(0);
  await expect(page.locator('.schedule')).toContainText('기념일');
  await page.clock.install({time: new Date('2099-01-01T00:00:00+09:00')});
  await page.goto('/events/git-workshop/');
  await expect(page.locator('.schedule')).toContainText('90분');
  await expect(page.locator('.schedule a[download]')).toBeHidden();
  await expect(page.getByText(/일정 파일 제공을 중단했습니다/)).toBeVisible();
});

test('학점 범위는 동의한 뒤에만 유효한 값으로 저장하며 해제와 초기화로 지운다', async ({page}) => {
  await page.goto('/tools/timetable/');
  const min = page.locator('#min'), max = page.locator('#max'), remember = page.locator('#remember-range');
  await page.locator('#examples').click();
  await min.fill('6.5');
  await min.press('Tab');
  await expect(remember).not.toBeChecked();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  await remember.check();
  await max.fill('19.5');
  await max.press('Tab');
  await min.fill('25');
  await min.press('Tab');
  await expect(page.locator('#range-status')).toContainText('이전');
  await page.reload();
  await expect(min).toHaveValue('6.5');
  await expect(max).toHaveValue('19.5');
  await expect(page.locator('#courses')).not.toContainText('자료구조');
  await remember.uncheck();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  await remember.check();
  await page.locator('#reset').click();
  await page.reload();
  await expect(remember).not.toBeChecked();
  await expect(min).toHaveValue('0');
});

test('이전 학점은 직접 불러와야 반영되고 두 저장값은 별도로 지운다', async ({page}) => {
  await page.goto('/tools/timetable/');
  await page.evaluate(() => localStorage.setItem('inha-sugang:credits', '{"min":7,"max":19}'));
  await page.reload();
  await expect(page.locator('#min')).toHaveValue('0');
  await page.locator('#examples').click();
  await page.locator('#generate').click();
  await expect(page.locator('#results')).toBeVisible();
  await page.locator('#use-previous').click();
  await expect(page.locator('#results')).toBeHidden();
  await expect(page.locator('#min')).toHaveValue('7');
  await expect(page.locator('#max')).toHaveValue('19');
  expect(await page.evaluate(() => localStorage.length)).toBe(1);
  await page.locator('#min').fill('6.5');
  await page.locator('#remember-range').check();
  await page.reload();
  await expect(page.locator('#use-previous')).toBeHidden();
  await expect(page.locator('#min')).toHaveValue('6.5');
  await page.locator('#clear-previous').click();
  await page.reload();
  await expect(page.locator('#previous-range')).toBeHidden();
  await expect(page.locator('#min')).toHaveValue('6.5');
  expect(await page.evaluate(() => localStorage.getItem('inha-sugang:credits'))).toBeNull();
});

test('깨진 이전 범위와 잘못된 학점으로 새 입력을 바꾸지 않는다', async ({page}) => {
  await page.goto('/tools/timetable/');
  for (const old of ['bad','null','{"min":20,"max":19}','{"min":1,"max":"19"}']) {
    await page.evaluate(value => localStorage.setItem('inha-sugang:credits', value), old);
    await page.reload();
    await expect(page.locator('#previous-range')).toBeHidden();
    await expect(page.locator('#min')).toHaveValue('0');
    await expect(page.locator('#max')).toHaveValue('21');
  }
});

test('저장소 차단 시에도 계산·기존 기준 정렬을 사용한다', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
    get() { throw new DOMException('Blocked', 'SecurityError'); },
  }));
  await page.goto('/tools/timetable/');
  await page.locator('#remember-range').check();
  await expect(page.locator('#range-status')).toContainText('저장하지 못했습니다');
  await page.locator('#remember-range').uncheck();
  await expect(page.locator('#range-status')).toContainText('삭제를 확인할 수 없습니다');
  await page.locator('#examples').click();
  await page.locator('#generate').click();
  await page.locator('#order').selectOption('ascending');
  await expect(page.locator('#current-summary')).toContainText('6학점');
  for (const value of ['minutes','longest']) {
    await page.locator('#order').selectOption(value);
    await expect(page.locator('#current-summary')).toContainText(/수업 [0-9]+분 · 최장 연강 [0-9]+분/);
    await expect(page.locator('#preference')).toContainText('1~30교시');
  }
});

test.describe('스크립트 없이', () => {
  test.use({ javaScriptEnabled: false });
  test('기여 활동과 공개 계획안 원문에 접근한다', async ({page}) => {
    await page.goto('/about/#contributors');
    await page.getByRole('link', {name:'키보드 실습 해 보기'}).click();
    await expect(page).toHaveURL('/education/#keyboard');
    await page.goto('/docs/#plans');
    await expect(page.locator('#plan-list a')).toHaveCount(40);
    await expect(page.locator('#plan-list a').last()).toContainText('세대 인수인계');
    await expect(page.locator('#plan-search')).toBeHidden();
  });
});
