import { appendFileSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const root = new URL('../dist/', import.meta.url);
const files = new Set();
const legacy = 'inha-sugang-timetable-generator';
const bookmark = `${legacy}/index.html`;
const reviews = JSON.parse(readFileSync(new URL('../src/content/publications.json', import.meta.url), 'utf8'));
const sources = new Set(Object.values(reviews).filter(r => r.available && r.url).map(r => r.url));
function collect(dir) {
  for (const name of readdirSync(dir)) {
    const entry = join(dir, name);
    const path = relative('dist', entry).replaceAll('\\', '/');
    const stat = lstatSync(entry);
    const first = decodeURIComponent(path).split(/[\\/]/)[0].toLowerCase();
    if ((first === legacy && path !== legacy && path !== bookmark) || first.startsWith('.') || stat.isSymbolicLink()) {
      throw new Error(`예약 또는 비공개 경로: ${path}`);
    }
    if (stat.isDirectory()) collect(entry);
    else if (stat.isFile() && stat.nlink === 1 && !/\.(map|md|ts|env)$/i.test(name)) files.add(path);
    else throw new Error(`지원하지 않는 파일: ${path}`);
  }
}
collect('dist');
const required = ['index.html', '404.html', ...['about', 'projects', 'tools', 'tools/timetable', 'join', 'education', 'docs', 'support'].map(p => `${p}/index.html`)];
required.push(bookmark, 'search/index.html', 'changes/index.html', 'favicon.ico', 'share.png', 'sitemap.xml', 'robots.txt');
for (const key of Object.keys(reviews)) required.push(`${key}/index.html`, `${key.split('/')[0]}/index.html`);
for (const path of required) if (!files.has(path)) throw new Error(`필수 페이지 누락: ${path}`);
const home = new Set(['index.html']);
const html = new Map();
const external = process.argv.includes('--links') ? new Set() : null;
for (const path of files) {
  if (path.endsWith('.html')) html.set(path, readFileSync(new URL(path, root), 'utf8'));
}
const sitemap = readFileSync(new URL('sitemap.xml', root), 'utf8');
const listed = new Set(Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]));
for (const [path, text] of html) {
  const base = new URL(path, 'https://inha-oss.github.io/');
  if (path === bookmark) {
    if (!text.includes('content="noindex, follow"') || !text.includes('content="0;url=/tools/timetable/"') ||
        !text.includes('rel="canonical" href="https://inha-oss.github.io/tools/timetable/"')) {
      throw new Error('기존 시간표 주소의 이전 안내 오류');
    }
  } else if (path === '404.html') {
    if (!text.includes('content="noindex, follow"') || text.includes('rel="canonical"')) throw new Error('404 색인 설정 오류');
  } else {
    const url = new URL('./', base).href;
    if (!listed.delete(url) || !text.includes(`rel="canonical" href="${url}"`) ||
        !text.includes(`property="og:url" content="${url}"`) ||
        !text.includes(`property="og:image" content="${base.origin}/share.png"`)) {
      throw new Error(`사이트맵 또는 공유 주소 불일치: ${path}`);
    }
  }
  for (const [, attr, value] of text.matchAll(/\s(href|src)="([^"]+)"/g)) {
    const url = new URL(value, base);
    if (url.origin !== base.origin) {
      if (attr !== 'href' || url.protocol !== 'https:' || url.username || url.password ||
          (!['github.com', 'inha-oss.github.io', 'sugang.inha.ac.kr'].includes(url.host) && !sources.has(url.href))) {
        throw new Error(`외부 자산 또는 미허용 주소: ${path}`);
      }
      external?.add(url.href);
      continue;
    }
    const target = decodeURIComponent(url.pathname.slice(1)) + (url.pathname.endsWith('/') ? 'index.html' : '');
    if (!files.has(target) || (url.hash && !html.get(target)?.includes(`id="${decodeURIComponent(url.hash.slice(1))}"`))) {
      throw new Error(`깨진 연결: ${path} → ${value}`);
    }
    if (path === 'index.html' && !html.has(target)) home.add(target);
  }
}
if (listed.size) throw new Error(`미게시 주소가 사이트맵에 있습니다: ${[...listed].join(', ')}`);
let total = 0, js = 0;
for (const path of home) {
  const size = gzipSync(readFileSync(new URL(path, root))).length;
  total += size;
  if (path.endsWith('.js')) js += size;
}
if (total > 500_000 || js > 75_000) throw new Error('홈 전송량 예산 초과');
console.log(`${html.size} HTML pages, links OK · home direct assets gzip ${total} B (external JS ${js} B)`);
if (external) {
  const { checkLinks } = await import('./links.ts');
  const { count, warnings } = await checkLinks(external);
  const summary = `\n## 외부 주소 ${count}개 · 재확인 ${warnings.length}건\n\n` +
    warnings.map(w => `- ${w}\n`).join('') + '\n응답만으로 장애나 승인 여부를 판정하지 않습니다. 원문을 직접 대조하세요.\n';
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
}
