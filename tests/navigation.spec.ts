import { test, expect } from "@playwright/test";

const menu = [["소개", "/about/"], ["프로젝트", "/projects/"], ["도구", "/tools/"], ["참여", "/join/"], ["배움터", "/education/"], ["소식", "/news/"], ["자료실", "/docs/"], ["도움받기", "/support/"]];
const pages = ["/", ...menu.map(([, href]) => href), "/search/", "/changes/", "/projects/timetable/", "/events/", "/events/git-workshop/", "/news/site-launch/", "/news/github-skills/"];
const external = (href: string | null) => href?.startsWith('https://github.com/inha-oss/.github/');

for (const path of pages) test(`${path} 200, h1 하나, 주요 메뉴 연결`, async ({ page }) => {
  expect((await page.goto(path))?.status()).toBe(200);
  await expect(page.locator("main#main h1")).toHaveCount(1);
  const links = page.locator("header nav#links a");
  await expect(links).toHaveText(menu.map(([t]) => t));
  for (const [i, [, href]] of menu.entries()) await expect(links.nth(i)).toHaveAttribute("href", href);
});

test("없는 주소는 HTTP 404와 홈 링크", async ({ page }) => {
  expect((await page.goto("/no-such-page-404/"))?.status()).toBe(404);
  await expect(page.locator("main#main h1")).toHaveCount(1);
  await expect(page.locator('main#main a[href="/"]').first()).toBeVisible();
});

test("모바일 메뉴는 760px 이하만, Escape로 닫고 초점 복귀", async ({ page }) => {
  await page.setViewportSize({ width: 761, height: 800 });
  await page.goto("/");
  const btn = page.locator("#menu"), first = page.locator("header nav#links a").first();
  await expect(btn).toBeHidden();
  await page.setViewportSize({ width: 760, height: 800 });
  await expect(btn).toHaveAttribute("aria-expanded", "false");
  await btn.click();
  await expect(btn).toHaveAttribute("aria-expanded", "true");
  await expect(first).toBeVisible();
  await first.focus();
  await page.keyboard.press("Escape");
  await expect(btn).toHaveAttribute("aria-expanded", "false");
  await expect(btn).toBeFocused();
  await expect(first).toBeHidden();
});

test("모바일 메뉴 첫·끝 이동, 바깥 닫기, 화면 확대 시 현재 섹션으로 초점 복귀", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/events/teachers-day/");
  const button = page.locator("#menu");
  const nav = page.locator("#links");
  await button.press("ArrowUp");
  await expect(nav.getByText("도움받기")).toBeFocused();
  await page.keyboard.press("Home");
  await expect(nav.getByText("소개")).toBeFocused();
  await page.keyboard.press("End");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "통합 검색" })).toBeFocused();
  await expect(nav).toBeHidden();
  await button.click();
  await page.locator("h1").click();
  await expect(nav).toBeHidden();
  await button.press("ArrowDown");
  await expect(nav.getByText("소개")).toBeFocused();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1024, height: 640 });
  await expect(nav.getByText("소식")).toBeFocused();
});

test("테마 버튼은 aria-pressed를 전환", async ({ page }) => {
  await page.goto("/");
  const theme = page.locator("#theme");
  const before = await theme.getAttribute("aria-pressed");
  expect(["true", "false"]).toContain(before);
  await theme.click();
  await expect(theme).toHaveAttribute("aria-pressed", before === "true" ? "false" : "true");
});

test("/support/ 정책 문서 외부 링크 세 개가 서로 다름", async ({ page }) => {
  await page.goto("/support/");
  const hrefs: (string | null)[] = [];
  for (const f of ["SECURITY.md", "CODE_OF_CONDUCT.md", "SUPPORT.md"]) {
    const a = page.locator(`main#main a[href*="/${f}"]`).first();
    await expect(a).toBeAttached();
    hrefs.push(await a.getAttribute("href"));
  }
  expect(hrefs.every((h) => external(h))).toBe(true);
  expect(new Set(hrefs).size).toBe(3);
});

test("/join/ 초대 요청 양식 외부 링크", async ({ page }) => {
  await page.goto("/join/");
  const a = page.locator('main#main a[href*="template=join.yml"]').first();
  await expect(a).toBeAttached();
  expect(external(await a.getAttribute("href"))).toBe(true);
});

test.describe("JS 끈 모바일", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  test("메뉴 전부와 지원 중인 프로젝트 카드 표시", async ({ page }) => {
    await page.goto("/projects/");
    await expect(page.locator("header nav#links a")).toHaveText(menu.map(([label]) => label));
    for (const a of await page.locator("header nav#links a").all()) await expect(a).toBeVisible();
    await expect(page.locator(".cards article h3")).toHaveText(["수강 시간표 생성기", "홈페이지 개발"]);
    await expect(page.getByRole('link',{name:'계정 확인 모듈 제거 방법'})).toHaveAttribute('href','/projects/login/');
    await expect(page.getByRole('link',{name:'감사 게시판과 행사 안내'})).toHaveAttribute('href','/projects/appreciation/');
    for (const c of await page.locator(".cards article").all()) await expect(c).toBeVisible();
  });
});

for (const width of [320, 390, 760, 761, 1023, 1024]) test(`${width}px 가로 넘침 없음`, async ({ page }) => {
  await page.setViewportSize({ width, height: 800 });
  for (const path of pages) {
    await page.goto(path);
    const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    expect(sw, path).toBeLessThanOrEqual(cw);
  }
});
