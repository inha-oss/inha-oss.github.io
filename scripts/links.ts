// New hosts require a separate review, even when a manuscript has been approved.
const hosts = new Set(['github.com', 'inha-oss.github.io', 'sugang.inha.ac.kr', 'cafe.naver.com', 'blog.github.com', 'gdg.community.dev']);

export function checkTarget(url: URL) {
  if (url.protocol !== 'https:' || url.username || url.password || !hosts.has(url.host)) return null;
  if (url.host === 'github.com' && !/^\/inha-oss(?:\/|$)/.test(url.pathname)) return null;
  // Verify the public issue form, not GitHub's signed-in issue creation page.
  if (url.pathname === '/inha-oss/.github/issues/new' && url.host === 'github.com') {
    const form = url.searchParams.get('template');
    if (!form || !/^[a-z_]+\.yml$/.test(form)) return null;
    return `${url.origin}/inha-oss/.github/blob/main/.github/ISSUE_TEMPLATE/${form}`;
  }
  if (url.search && !(url.host === 'github.com' && url.pathname === '/inha-oss/.github/issues')) return null;
  return url.origin + url.pathname;
}

export async function checkLinks(links: Set<string>, request = fetch) {
  const targets = new Set<string>();
  const warnings: string[] = [];
  for (const link of links) {
    const target = checkTarget(new URL(link));
    if (target) targets.add(target);
    else warnings.push('미승인 호스트 또는 매개변수 · 요청 생략');
  }
  const paused = new Set<string>();
  for (const target of targets) {
    const host = new URL(target).host;
    if (paused.has(host)) { warnings.push(`요청 제한으로 생략 · ${target}`); continue; }
    try {
      const response = await request(target, {method:'HEAD', redirect:'manual', credentials:'omit', signal:AbortSignal.timeout(6000)});
      if (!response.ok) warnings.push(`HTTP ${response.status} · ${target}`);
      if (response.status === 429) paused.add(host);
    } catch (error) {
      if (!(error instanceof TypeError || error instanceof DOMException)) throw error;
      warnings.push(`연결 확인 필요 · ${target}`);
    }
  }
  return { count: targets.size, warnings };
}
