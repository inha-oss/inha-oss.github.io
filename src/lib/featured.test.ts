import { expect, it } from 'vitest';
import { featured } from './featured';

it('다른 행사가 먼저 끝날 때도 시작 경계에서 홈의 대표 행사를 다시 선택한다', () => {
  const long = { start: 10, end: 60, archive: false };
  const short = { start: 20, end: 30, archive: false };
  const events = [short, long];
  expect(featured(events, 9)).toMatchObject({ item: long, label: '다가오는 행사', next: 10 });
  expect(featured(events, 10)).toMatchObject({ item: long, label: '진행 중', next: 20 });
  expect(featured(events, 20)).toMatchObject({ item: short, next: 30 });
  expect(featured(events, 30)).toMatchObject({ item: long, next: 60 });
  expect(featured(events, 60)).toMatchObject({ item: long, label: '지난 행사', next: Infinity });
});

it('기념 기록은 기기 시간이 빨라도 예정 행사로 소개하지 않는다', () => {
  expect(featured([{ start: 5, end: 5, archive: true }], 1).label).toBe('지난 행사');
  expect(featured([], 1).item).toBeUndefined();
});
