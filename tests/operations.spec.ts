import { test, expect } from '@playwright/test';

test.describe('인터넷에 글을 제출하지 않는 참여 안내', () => {
  test.use({javaScriptEnabled:false,viewport:{width:320,height:800}});
  test('세 종류의 예시가 실제 조직 양식의 서로 다른 입력으로 연결된다', async ({page}) => {
    const requests: string[] = [];
    page.on('request', r => { if (new URL(r.url()).host === 'github.com') requests.push(r.url()); });
    await page.goto('/education/');
    await page.getByRole('link',{name:/협업 제안 예시/}).press('Enter');
    await expect(page.locator('#collaboration')).toBeInViewport();
    const section = page.locator('section[aria-labelledby="collaboration"]');
    await expect(section).toContainText('모집 중인 공고가 아니라');
    for (const type of ['스터디','멘토링','프로젝트 협업']) {
      const link = section.getByRole('link',{name:`${type} 예시로 제안하기`});
      const url = new URL((await link.getAttribute('href'))!);
      expect(url.origin+url.pathname).toBe('https://github.com/inha-oss/.github/issues/new');
      expect(url.searchParams.get('template')).toBe('collaboration.yml');
      expect(url.searchParams.get('title')).toContain(`[협업] ${type}`);
      for (const key of ['proposal','help','working-style']) {
        const value = url.searchParams.get(key);
        expect(value).toBeTruthy();
        await expect(section).toContainText(value!);
      }
    }
    expect(requests).toEqual([]);
  });
});

test('배포 기록과 전환 유보 사유에서 원본별 검증 안내로 돌아간다', async ({page}) => {
  await page.goto('/');
  await page.getByRole('link',{name:'변경 이력'}).click();
  await expect(page.locator('#release-10 a[href*="/actions/"]')).toHaveAttribute('href',
    'https://github.com/inha-oss/inha-oss.github.io/actions/runs/52116611241');
  await page.locator('#review-login').press('Enter');
  await expect(page.locator('main')).toContainText('main.zip');
  await expect(page.locator('main')).toContainText('대체 설치본이 아닙니다');
  await page.goBack();
  await page.locator('aside a[href="#review-homepage"]').press('Enter');
  await expect(page.locator('#review-homepage')).toContainText('배포 전 확인');
  await page.locator('#review-homepage a').press('Enter');
  await page.getByRole('link',{name:'개발 환경과 검증'}).press('Enter');
  await expect(page.locator('#development')).toBeFocused();
  await expect(page.locator('pre')).toContainText('npm run verify');
  await expect(page.getByRole('link',{name:'전체 검증 절차'})).toHaveAttribute('href',/inha-oss\.github\.io\/blob\/main\/README.md#검증$/);
});

test('통합 검색에서 도구 버전과 멘토링 사례를 바로 찾는다', async ({page}) => {
  await page.goto('/search/');
  const input = page.getByRole('searchbox');
  await input.fill('Node.js Web Worker');
  await page.locator('#results li:visible a').click();
  await expect(page).toHaveURL('/projects/timetable/#development');
  await expect(page.locator('pre')).toContainText('npx vitest run src/lib/timetable');
  await page.goto('/search/');
  await page.getByRole('searchbox').fill('멘토링 행사');
  await page.locator('#results li:visible a').click();
  await expect(page.locator('#mentoring')).toBeInViewport();
});
