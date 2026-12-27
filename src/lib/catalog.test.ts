import { describe, expect, it } from 'vitest';
import { buildCatalog, parseProject } from './catalog';
import { koreanDate, projectState } from './status';

const fixture = {
  kind: 'project', slug: 'timetable', title: '시간표', summary: '조합 비교',
  repository: 'https://github.com/inha-oss/inha-sugang-timetable-generator',
  service: 'https://inha-oss.github.io/inha-sugang-timetable-generator/',
  status: 'live', checkedOn: '2026-03-01', reviewOn: '2026-03-07',
} as const;
const today = '2026-03-07';
const manuscript = (overrides: object = {}) => `---\n${JSON.stringify({ ...fixture, ...overrides })}\n---\n안내`;
const incident = { notice: '연결 오류', support: 'https://github.com/inha-oss/.github/blob/main/SUPPORT.md' };

describe('공개 원고', () => {
  it('한국 날짜로 기한 당일까지 실행 가능하고 자정에 정비로 이동한다', () => {
    const before = koreanDate(new Date('2026-03-07T14:59:59.999Z'));
    const after = koreanDate(new Date('2026-03-07T15:00:00Z'));
    expect(parseProject('timetable.md', manuscript(), before).state).toMatchObject({ group: 'live', service: fixture.service });
    expect(projectState(fixture, after)).toMatchObject({ group: 'work', service: undefined, label: '재확인 필요' });
  });
  it.each(['down', 'degraded'])('장애 %s: 지원과 공지는 유지하고 실행은 차단한다', availability => {
    const item = parseProject('timetable.md', manuscript({ ...incident, availability }), today);
    expect(item).toMatchObject({ ...incident, state: { group: 'work', service: undefined, expired: false } });
    expect(projectState(item, '2026-03-08').label).toContain(item.state.label);
  });
  it.each([
    { checkedOn: '2026-02-30' }, { checkedOn: '2026-04-01', reviewOn: '2026-04-03' }, { reviewOn: '2026-03-01' },
    { service: undefined }, { availability: 'down' }, { availability: 'degraded', notice: '안내' },
    { availability: 'ok', ...incident }, { status: 'reference', service: undefined, availability: 'ok' },
    { service: 'https://example.org/' }, { repository: 'https://github.com/inha-oss/unknown' },
    { slug: 'other' }, { user: 'unexpected' }, { title: '   ' },
  ])('지원하지 않는 원고를 게시하지 않는다: %j', fields => {
    expect(() => parseProject('timetable.md', manuscript(fields), today)).toThrow();
  });
  it('중복·누락된 목록으로 정상판을 대체하지 않는다', () => {
    expect(() => buildCatalog({ 'a/timetable.md': manuscript(), 'b/timetable.md': manuscript() }, today)).toThrow(/중복/);
    expect(() => buildCatalog({}, today)).toThrow(/누락/);
  });
});
