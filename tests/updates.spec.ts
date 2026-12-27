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

test.describe('JavaScript 없이', () => {
  test.use({ javaScriptEnabled: false });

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
