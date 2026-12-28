import { test, expect } from '@playwright/test';

test('홈의 행사 상태는 시작과 종료에 갱신되고 도구와 소식을 직접 연다', async ({ page }) => {
  await page.clock.install({ time: new Date('2025-03-20T18:29:00+09:00') });
  await page.clock.pauseAt(new Date('2025-03-20T18:29:59+09:00'));
  await page.goto('/');
  const event = page.locator('main a[href="/events/git-workshop/"]');
  await expect(event).toContainText('다가오는 행사');
  await page.clock.fastForward(1000);
  await expect(event).toContainText('진행 중');
  await page.clock.fastForward('01:30:00');
  await expect(event).toContainText('지난 행사');
  await page.getByRole('link', { name: /미래융합대학 카페 소식 확인하기/ }).click();
  await expect(page).toHaveURL('/news/fcc-cafe/');
  await page.goto('/');
  await page.locator('.hub').getByRole('link', { name: '시간표 조합기 열기' }).click();
  await expect(page.locator('#examples')).toBeVisible();
});

test('통합 검색은 공백·정규화·분류를 결합하고 입력을 전송하지 않는다', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: '통합 검색' }).click();
  await page.waitForLoadState('networkidle');
  const requests: string[] = [];
  page.on('request', request => requests.push(request.url()));
  const box = page.getByRole('searchbox');
  const visible = page.locator('#results li:visible a');
  for (const [group, query, path] of [
    ['프로젝트', 'ＩＮＨＡ-oss.github.io', '/projects/homepage/'],
    ['프로젝트', 'inha-sugang-timetable-generator', '/projects/timetable/'],
    ['문서', 'ＩＮＨＡ-login-fetcher', '/projects/login/'],
    ['문서', 'inha_cloud 제거', '/projects/login/'],
    ['도구', '시간표  ics', '/tools/timetable/'],
    ['소식', '미융마루 알림', '/news/fcc-cafe/'],
    ['행사', '스승의날 2023', '/events/teachers-day/'],
    ['배움터', '한국시각 경계', '/education/#test'],
    ['문서', '초안 미션 자료실', '/docs/#section-4'],
  ]) {
    await box.fill(query.normalize('NFD'));
    await page.getByRole('button', { name: group, exact: true }).click();
    await expect(visible).toHaveCount(1);
    await expect(visible).toHaveAttribute('href', path);
  }
  await box.fill('[없는 검색어]');
  await expect(page.getByRole('status')).toContainText('0건');
  await page.getByRole('button', { name: '조건 초기화' }).press('Enter');
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('');
  await expect(page).toHaveURL('/search/');
  expect(requests).toEqual([]);
  await box.fill('참여자격');
  await page.locator('#results a[href="/join/#eligibility"]').click();
  await expect(page.locator('#eligibility')).toBeInViewport();
});

test('실습은 오답 후 다시 선택하고 독립적으로 해설을 확인한다', async ({ page }) => {
  await page.goto('/education/');
  for (const [id, wrong, answer] of [['writing', '검색 기능은', '초성 ㅈㄹㄱㅈ'], ['keyboard', 'Esc', 'Enter 또는 Space'], ['test', '예정', '진행 중']]) {
    const lesson = page.locator(`#${id}`);
    await lesson.getByRole('radio', { name: wrong }).check();
    await expect(lesson.getByRole('status')).toContainText('다시');
    await lesson.getByRole('radio', { name: answer }).check();
    await expect(lesson.getByRole('status')).toContainText('정답');
    await lesson.locator('summary').press('Enter');
    await expect(lesson.locator('details strong')).toContainText(answer);
  }
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(3);
  await page.getByRole('link', { name: '실습 후 첫 기여 고르기' }).click();
  await expect(page.locator('#first-step')).toBeInViewport();
});

test('공개 프로젝트가 이슈 기능이 켜진 조직 양식과 맞는 실습으로 안내한다', async ({ page }) => {
  for (const [slug, lesson] of [['timetable', 'keyboard'], ['homepage', 'test']]) {
    await page.goto('/join/');
    await page.locator(`#first-step a[href="/projects/${slug}/#contribute"]`).click();
    await expect(page.locator('#contribute')).toBeInViewport();
    const repo = (await page.getByRole('link', { name: '코드 저장소' }).getAttribute('href'))!.split('/').at(-1);
    for (const template of ['feature_request', 'bug_report']) {
      const url = new URL((await page.locator(`a[href*="template=${template}.yml"]`).getAttribute('href'))!);
      expect(url.origin + url.pathname).toBe('https://github.com/inha-oss/.github/issues/new');
      expect(url.searchParams.get('project')).toBe(repo);
    }
    await page.getByRole('link', { name: '관련 실습부터 해 보기' }).click();
    await expect(page.locator(`#${lesson}`)).toBeInViewport();
  }
});

test.describe('스크립트 없이', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 780 } });
  test('문서 목록과 실습 해설에 접근한다', async ({ page }) => {
    await page.goto('/search/');
    await expect(page.getByRole('searchbox')).toHaveCount(0);
    await page.locator('#results a[href="/education/#keyboard"]').click();
    await page.locator('#keyboard summary').click();
    await expect(page.locator('#keyboard details p')).toContainText('Enter와 Space');
  });
});
