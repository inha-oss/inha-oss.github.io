import { it, expect } from 'vitest';
import { canExport, eventFile } from './eventFile';
import { buildBulletin } from './bulletin';

const event = { kind: 'event', title: '기획, 개발; ' + '모임'.repeat(18), slug: 'talk', summary: '설명',
  checkedOn: '2026-01-01', reviewOn: '2026-01-30', cancelled: false,
  startAt: '2026-01-01T23:59:30+09:00', endAt: '2026-01-02T09:00:00+09:00' };
const post = buildBulletin({ 'events/talk.md': `---\n${JSON.stringify(event)}\n---\n본문` },
  { 'events/talk': { publisher: '주최', available: true, url: null } }, '2026-01-01').events[0];

it('취소·출처 장애·검토 기한 경과 행사는 내보내지 않는다', () => {
  if (!('startAt' in post)) throw new Error('시각이 있는 일정이 필요합니다');
  expect(canExport({...post, cancelled: true})).toBe(false);
  expect(canExport({...post, available: false})).toBe(false);
  expect(canExport({...post, expired: true})).toBe(false);
});

it('초 단위와 날짜 경계를 보존하고 일회성 일정을 중복 없이 식별한다', () => {
  if (!canExport(post)) throw new Error('내보낼 일정이 없습니다');
  const site = new URL('https://inha-oss.github.io');
  const content = eventFile(post, site, new Date('2026-01-01T00:00:00Z'));
  for (const line of content.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  expect(content).toContain('DTSTART:20260101T145930Z\r\nDTEND:20260102T000000Z');
  expect(content.replaceAll('\r\n ', '')).toContain('SUMMARY:기획\\, 개발\\; ' + '모임'.repeat(18));
  expect(content).not.toMatch(/RRULE|ATTENDEE|VALARM/);
  expect(content).toContain('UID:event-talk@inha-oss.github.io');
});
