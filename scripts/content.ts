import { basename, join } from 'node:path';
import { readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { buildBulletin, type Post } from '../src/lib/bulletin.ts';
import { buildCatalog, type Project } from '../src/lib/catalog.ts';
import { parseManuscript } from '../src/lib/manuscript.ts';
import { eventPhase } from '../src/lib/schedule.ts';
import { koreanDate } from '../src/lib/status.ts';

type Reviews = Parameters<typeof buildBulletin>[1];
const manifest = 'publications.json';
const readReviews = (dir: string): Reviews => JSON.parse(readFileSync(join(dir, manifest), 'utf8'));

export function register(dir: string, file: string, publisher: string, today: string) {
  const name = basename(file);
  const text = readFileSync(file, 'utf8');
  const raw = parseManuscript(name, text, today);
  if (raw.kind === 'project') throw new Error('공지와 행사만 등록할 수 있습니다.');
  const section = raw.kind === 'news' ? 'news' : 'events';
  const key = `${section}/${raw.slug}`;
  // Import does not establish that a remote source has been independently verified.
  const review = { publisher: publisher.trim(), url: raw.source ?? null, available: !raw.source };
  buildBulletin({[`${key}.md`]: text}, {[key]: review}, today);
  const dest = join(dir, section, name);
  // Serialize registrations before reading the shared list so concurrent imports cannot lose an entry.
  const temp = join(dir, `${manifest}.tmp`);
  writeFileSync(temp, '', {flag:'wx'});
  try {
    const reviews = readReviews(dir);
    if (Object.hasOwn(reviews, key)) throw new Error(`이미 등록한 원고: ${key}`);
    reviews[key] = review;
    writeFileSync(temp, JSON.stringify(reviews, null, 2) + '\n');
    writeFileSync(dest, text, {flag:'wx'});
    try { renameSync(temp, join(dir, manifest)); }
    catch (error) { unlinkSync(dest); throw error; }
  } catch (error) { unlinkSync(temp); throw error; }
  return key;
}

function manuscripts(dir: string, section: string) {
  return Object.fromEntries(readdirSync(join(dir, section)).filter(name => name.endsWith('.md'))
    .map(name => [`${section}/${name}`, readFileSync(join(dir, section, name), 'utf8')]));
}

export function report(dir: string, now: Date) {
  const today = koreanDate(now);
  const week = koreanDate(new Date(now.getTime() + 7 * 86400_000));
  const projects = buildCatalog(manuscripts(dir, 'projects'), today);
  const posts = buildBulletin({...manuscripts(dir, 'news'), ...manuscripts(dir, 'events')}, readReviews(dir), today);
  const rows: (Project | Post)[] = [...projects, ...posts.news, ...posts.events];
  rows.sort((a,b) => a.reviewOn.localeCompare(b.reviewOn));
  const lines = [`## 공개 원고 점검 · ${today} KST`, '', '| 경로 | 상태 | 확인일 | 검토 기한 | 확인할 일 |', '|---|---|---|---|---|'];
  for (const item of rows) {
    const path = item.kind === 'project' ? `/projects/${item.slug}/` : item.href;
    const state = item.kind === 'project' ? item.state.label : item.kind === 'news' ? '발행' :
      'commemoratedOn' in item ? '기념일 기록' : eventPhase(Date.parse(item.startAt), Date.parse(item.endAt), item.cancelled, now.getTime()).label;
    const actions: string[] = [];
    if (item.reviewOn <= week) actions.push(item.reviewOn < today ? '기한 경과' : item.reviewOn === today ? '오늘까지' : '7일 이내');
    if (item.kind !== 'project' && !item.available) actions.push('원문 확인');
    if (item.kind === 'project' && item.availability && item.availability !== 'ok') actions.push('장애 안내 확인');
    if (item.kind === 'event' && 'startAt' in item && !item.cancelled &&
        item.startAt.slice(0,10) <= week && Date.parse(item.endAt) > now.getTime()) actions.push('행사 일정 대조');
    lines.push(`| ${path} | ${state} | ${item.checkedOn} | ${item.reviewOn} | ${actions.join(' · ') || '—'} |`);
  }
  return lines.join('\n');
}

if (import.meta.main) {
  const [command, file, publisher, ...extra] = process.argv.slice(2);
  if (command === 'add' && file && publisher && !extra.length) {
    console.log(`${register('src/content', file, publisher, koreanDate())} 등록. 원문·공개 범위 확인 후 PR로 검토하세요.`);
  } else if (command === 'review' && !file) {
    console.log(report('src/content', new Date()));
  } else throw new Error('npm run content:add -- 원고.md "발행처" 또는 npm run review');
}
