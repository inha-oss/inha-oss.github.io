import { describe, expect, it } from 'vitest';
import { buildBulletin } from './bulletin';
import { eventPhase, lastEventDay, monthDays, shiftMonth } from './schedule';
import { indexUpdate, matchesUpdate, queryTerms } from './discovery';

const day = '2026-03-08';
const base = { slug: 'one', title: '안내', summary: '읽어보기', checkedOn: '2026-03-06', reviewOn: day };
const source = 'https://example.org/article';
const news = { ...base, kind: 'news', origin: 'external', publishedOn: '2026-02-04', source };
const event = { ...base, kind: 'event', startAt: `${day}T14:00:00+09:00`, endAt: `${day}T16:00:00+09:00`, cancelled: false };
const review = { publisher: '발행처', url: source, available: true };
const manuscript = (data: object) => `---\n${JSON.stringify(data)}\n---\n요약`;
const events = (fields: object) => buildBulletin({ 'events/one.md': manuscript({ ...event, ...fields }) },
  { 'events/one': { ...review, url: null } }, day).events;

describe('원고별 공개 판정', () => {
  it('승인된 빈 목록, 누락, 원문 장애를 서로 다르게 처리한다', () => {
    expect(buildBulletin({}, {}, day)).toEqual({ news: [], events: [] });
    const approvals = { 'news/one': { ...review, available: false } };
    expect(() => buildBulletin({}, approvals, day)).toThrow(/누락/);
    const posts = buildBulletin({ 'news/one.md': manuscript(news) }, approvals, day);
    expect(posts.news[0]).toMatchObject({ available: false, checkedOn: base.checkedOn, source: undefined, expired: false });
  });
  it('확인일이 아니라 발행일 내림차순이고 오래된 상세도 남긴다', () => {
    const second = { ...news, slug: 'two', publishedOn: '2026-03-03', checkedOn: '2026-03-05' };
    const posts = buildBulletin({ 'news/one.md': manuscript(news), 'news/two.md': manuscript(second) },
      { 'news/one': review, 'news/two': review }, '2026-03-09');
    expect(posts.news.map(p => p.href)).toEqual(['/news/two/', '/news/one/']);
    expect(posts.news[1].expired).toBe(true);
  });
  it.each([{ source: undefined }, { source: `${source}?token=test` }, { publishedOn: '2026-03-09' }, { slug: 'two' }])(
    '미확인 출처나 잘못된 발행 정보 거부: %j', fields => {
      expect(() => buildBulletin({ 'news/one.md': manuscript({ ...news, ...fields }) }, { 'news/one': review }, day)).toThrow();
    });
  it('미등록 또는 같은 주소에 겹친 원고를 거부한다', () => {
    const one = manuscript(news);
    expect(() => buildBulletin({ 'news/one.md': one }, {}, day)).toThrow(/미등록/);
    expect(() => buildBulletin({ 'news/one.md': one, 'more/news/one.md': one }, { 'news/one': review }, day)).toThrow(/중복/);
  });
});

it('본문과 발행처를 나눠 검색하고 서로 다른 필드를 이어 붙여 찾지 않는다', () => {
  const index = indexUpdate(['미융마루', '카페 공지', 'INHA OSS']);
  expect(matchesUpdate(index, queryTerms('  ＩＮＨＡoss    카페공지  '.normalize('NFD')))).toBe(true);
  expect(matchesUpdate(index, queryTerms('마루카페'))).toBe(false);
});

it('보존 기록에는 확인일 이전 기념일과 출처가 필요하며 실제 일정과 혼용하지 않는다', () => {
  const record = { ...base, kind: 'event', commemoratedOn: '2023-05-15', source };
  const build = (fields: object) => buildBulletin({ 'events/one.md': manuscript({ ...record, ...fields }) },
    { 'events/one': review }, day);
  expect(build({}).events[0].date).toBe('2023-05-15');
  for (const fields of [{ commemoratedOn: base.checkedOn }, { source: undefined }, { startAt: event.startAt }, event]) {
    expect(() => build(fields)).toThrow();
  }
});

it('달력은 일요일부터 시작하며 윤일과 해가 바뀌는 경계를 지킨다', () => {
  const weeks = monthDays('2024-02');
  expect(weeks[0]).toEqual(['', '', '', '', '2024-02-01', '2024-02-02', '2024-02-03']);
  expect(weeks[4].slice(4)).toEqual(['2024-02-29', '', '']);
  expect(shiftMonth('2024-01', -1)).toBe('2023-12');
  expect(shiftMonth('2023-12', 1)).toBe('2024-01');
  expect(lastEventDay('2024-03-01T00:00:00+09:00')).toBe('2024-02-29');
  expect(lastEventDay('2024-03-01T00:00:01+09:00')).toBe('2024-03-01');
});

describe('한국 시각 행사', () => {
  it.each([event.startAt, `${day}T13:59:59+09:00`, `${day}T16:00:00Z`, `${day}T16:00:00+08:00`])(
    '종료 시각 오류를 거부한다: %s', endAt => expect(() => events({ endAt })).toThrow());
  const start = Date.parse(event.startAt), end = Date.parse(event.endAt);
  it.each([[start - 1, '예정'], [start, '진행 중'], [end - 1, '진행 중'], [end, '종료']] as const)(
    '%s에 %s, 취소는 항상 우선', (now, label) => {
      expect(eventPhase(start, end, false, now).label).toBe(label);
      expect(eventPhase(start, end, true, now).label).toBe('취소');
    });
});
