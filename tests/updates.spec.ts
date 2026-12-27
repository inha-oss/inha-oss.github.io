import { expect, test } from '@playwright/test';

const EVENT_PATH = '/events/git-workshop/';
const START = '2025-03-20T18:30:00+09:00';
const END = '2025-03-20T20:00:00+09:00';

test('메인에서 소식과 공지를 거쳐 행사 목록으로 이동한다', async ({ page }) => {
  await page.goto('/');

  await page.locator('nav#links').getByRole('link', { name: '소식' }).click();
  await expect(page).toHaveURL(/\/news\/$/);

  await page
    .locator('main')
    .getByRole('link')
    .filter({ hasText: '홈페이지를 열었습니다' })
    .click();
  await expect(page).toHaveURL(/\/news\/site-launch\/$/);

  await page.reload();
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.getByText('커뮤니티 공지')).toBeVisible();

  await page.locator('main').getByRole('link', { name: '행사', exact: true }).click();
  await expect(page).toHaveURL(/\/events\/$/);
});

test('열린 탭에서 행사 단계가 시각에 맞춰 바뀐다', async ({ page }) => {
  await page.clock.install({ time: new Date('2025-03-20T18:00:00+09:00') });
  await page.goto(EVENT_PATH);

  const main = page.locator('main');
  const phase = page.locator('[data-phase]');

  await expect(page.locator('h1')).toContainText('GitHub');

  await page.clock.pauseAt(new Date('2025-03-20T18:29:59+09:00'));
  await expect(phase).toContainText('예정');

  await page.clock.fastForward(1000);
  await expect(phase).toContainText('진행 중');

  await page.clock.fastForward('01:30:00');
  await expect(phase).toContainText('종료');

  await expect(main.locator('form')).toHaveCount(0);
  await expect(main.getByRole('link', { name: /신청/ })).toHaveCount(0);
});

test('검색어·유형·발행처를 함께 적용하며 검색 중 요청이나 주소 변경 없이 복구한다', async ({ page }) => {
  await page.goto('/news/', { waitUntil: 'networkidle' });
  const requests: string[] = [];
  page.on('request', request => requests.push(request.url()));
  const search = page.getByRole('searchbox');
  await search.fill('  INHAoss   전체글보기 '.normalize('NFD'));
  const visible = page.locator('#post-list li:visible');
  await expect(visible).toHaveCount(1);
  await expect(visible).toContainText('미래융합대학');
  await page.getByRole('combobox').selectOption({ label: 'GitHub Blog' });
  await expect(page.getByRole('status')).toContainText('0건');
  await search.fill('ＧｉｔＨｕｂ');
  await page.getByRole('button', { name: '커뮤니티 공지' }).click();
  await expect(page.locator('#no-matches')).toBeVisible();
  await page.getByRole('button', { name: '외부 소식' }).click();
  await expect(visible).toContainText('GitHub Skills');
  await page.getByRole('button', { name: '조건 초기화' }).press('Enter');
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('');
  await expect(page.getByRole('link', { name: '미융마루 네이버 카페 열기' })).toBeVisible();
  expect(new URL(page.url()).search).toBe('');
  expect(requests).toEqual([]);
});

for (const timezoneId of ['Pacific/Honolulu', 'Pacific/Kiritimati']) {
  test.describe(timezoneId, () => {
    test.use({ timezoneId });
    test('한국 자정·시작·종료에 달력과 선택된 상태 필터가 함께 바뀐다', async ({ page }) => {
      await page.clock.install({ time: new Date('2025-03-19T23:58:00+09:00') });
      await page.clock.pauseAt(new Date('2025-03-19T23:59:59+09:00'));
      await page.goto('/events/');
      const today = page.locator('td[aria-current=date]');
      await expect(today).toHaveText('19');
      await page.clock.fastForward(1000);
      await expect(today).toHaveText('20');
      const button = page.getByRole('button', { name: /3월 20일 행사/ });
      await button.press('Enter');
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      const workshop = page.getByRole('link', { name: /GitHub 협업 특강/ });
      await page.getByRole('button', { name: '예정' }).click();
      await expect(workshop).toBeVisible();
      await page.clock.fastForward('18:30:00');
      await expect(workshop).toBeHidden();
      await page.getByRole('button', { name: '진행 중' }).click();
      await expect(workshop).toBeVisible();
      await page.clock.fastForward('01:30:00');
      await expect(workshop).toBeHidden();
      await page.getByRole('button', { name: '종료' }).click();
      await expect(workshop).toBeVisible();
      await page.getByRole('button', { name: '취소', exact: true }).click();
      await expect(workshop).toBeHidden();
    });
  });
}

test('기념일 기록은 기기 시각과 무관하게 종료 상태이며 월과 일 선택을 해제할 수 있다', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2022-12-31T15:00:00Z'));
  await page.goto('/events/');
  await page.getByRole('button', { name: '이번 달' }).click();
  await expect(page.getByRole('status')).toContainText('2023-01');
  await page.getByRole('button', { name: '이전 달' }).click();
  await expect(page.getByRole('status')).toContainText('2022-12');
  await page.getByRole('button', { name: '다음 달' }).click();
  await expect(page.locator('#no-matches')).toBeVisible();
  await page.getByRole('combobox').selectOption('2023-05');
  const day = page.getByRole('button', { name: /5월 15일 행사/ });
  await day.click();
  await expect(page.getByRole('status')).toContainText('2023-05-15');
  await expect(page.locator('#post-list li:visible')).toContainText('종료');
  await page.getByRole('button', { name: '예정' }).click();
  await expect(page.locator('#no-matches')).toBeVisible();
  await page.getByRole('button', { name: '전체 기간' }).click();
  await expect(day).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#post-list li:visible')).toContainText('협업 특강');
  await page.getByRole('button', { name: '조건 초기화' }).click();
  await page.getByRole('searchbox').fill('감사');
  await page.getByRole('link', { name: /스승의 날/ }).click();
  await expect(page.locator('.facts')).toContainText('기념일 2023-05-15');
  await expect(page.locator('.facts')).not.toContainText('00:00');
});

test.describe('JavaScript 없이', () => {
  test.use({ javaScriptEnabled: false });

  test('프로젝트에서 종료 안내와 안전한 참여 절차를 입력 없이 읽는다', async ({ page }) => {
    await page.goto('/projects/appreciation/');
    await page.getByRole('link', { name: /접수 종료 안내/ }).click();
    await expect(page.locator('main')).toContainText('메시지 접수는 모두 끝났습니다');
    await expect(page.locator('main form, main input, main textarea')).toHaveCount(0);
    await expect(page.getByRole('link', { name: '조직의 행사 종료 안내 읽기' })).toHaveAttribute('href',
      encodeURI('https://github.com/inha-oss/.github/blob/main/docs/project-lifecycle.md#2023-스승의-날'));
    await expect(page.locator('main a[download]')).toHaveCount(0);
    await page.goto('/projects/login/#contribute');
    await expect(page.locator('#contribute')).toBeInViewport();
    await expect(page.locator('main form, main input, main textarea, main a[download], main a[href^="https:"]')).toHaveCount(0);
    await page.getByRole('link', { name: /학교 로그인 없이/ }).click();
    await expect(page).toHaveURL('/join/#eligibility');
    await expect(page.locator('#eligibility')).toContainText('조직 초대는 재학 확인이나 저장소 쓰기 권한을 뜻하지 않습니다');
    await expect(page.locator('#safe-check')).toContainText('학교 비밀번호, 인증번호, 쿠키');
    await expect(page.locator('main form, main input, main textarea')).toHaveCount(0);
  });

  test('확장 설치 없이 소식 목록과 안내에서 같은 외부 카페로 이동하며 미리 요청하지 않는다',async ({page})=>{
    const external: string[] = [];
    page.on('request',req=>{if (new URL(req.url()).hostname.endsWith('naver.com')) external.push(req.url());});
    await page.goto('/news/');
    const link = page.getByRole('link',{name:'미융마루 네이버 카페 열기'});
    await expect(link).toHaveAttribute('href','https://cafe.naver.com/inhafcc');
    await page.goto('/projects/notifier/');
    await page.getByRole('link',{name:'설치 없이 카페 소식 확인하기'}).click();
    await expect(page.locator('main')).toContainText('네이버 로그인이나 카페 가입');
    await expect(link).toHaveAttribute('href','https://cafe.naver.com/inhafcc');
    expect(external).toEqual([]);
  });

  test('행사 목록에서 상세로 들어가 일정과 출처를 읽는다', async ({ page }) => {
    await page.goto('/events/');

    await page
      .locator('main')
      .getByRole('link')
      .filter({ hasText: 'GitHub' })
      .click();
    await expect(page).toHaveURL(new RegExp(`${EVENT_PATH}$`));

    const main = page.locator('main');
    await expect(page.locator('h1')).toContainText('GitHub');
    await expect(main.locator(`time[datetime="${START}"]`)).toBeVisible();
    await expect(main.locator(`time[datetime="${END}"]`)).toBeVisible();
    await expect(main).toContainText('한국 시각');

    const source = main.locator('a[href^="https://gdg.community.dev/"]');
    await expect(source).toBeVisible();
    await expect(source).toHaveAttribute('href', /^https:\/\/gdg\.community\.dev\//);
  });
});


test('외부 소식은 발행 날짜와 확인 날짜를 구분하고 재검토일 다음 자정에 경고한다', async ({ page }) => {
  await page.goto('/news/github-skills/');
  const main = page.getByRole('main');
  await expect(main.getByText('외부 소식')).toBeVisible();
  await expect(main.getByText('발행 2022-06-06')).toBeVisible();
  const source = main.getByRole('link', { name: 'GitHub Blog 원문 보기' });
  await expect(source).toHaveAttribute('href', 'https://blog.github.com/news-insights/product-news/introducing-github-skills/');
  const day = await main.getByText(/^검토 기한/).locator('time').getAttribute('datetime');
  const night = Date.parse(`${day}T23:59:59+09:00`);
  await page.clock.install({ time: night - 60_000 });
  await page.clock.pauseAt(night);
  await page.reload();
  const stale = main.getByText('재확인 필요');
  await expect(stale).toBeHidden();
  await page.clock.fastForward(1000);
  await expect(stale).toBeVisible();
  await expect(source).toBeVisible();
});
