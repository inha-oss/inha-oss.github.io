import { expect, it } from 'vitest';
import { plans } from './plans';

it('공개 검토안만 노출하며 같은 08번도 두 원문으로 구분한다', () => {
  const numbers = new Set(plans.map(plan => Number(plan.number)));
  expect([...numbers]).toEqual(Array.from({length: 42}, (_, i) => i + 1).filter(n => n < 17 || n > 19));
  expect(plans.filter(plan => plan.number === '08').map(plan => plan.file)).toEqual(['privacy-policy', 'security-policy']);
  expect(new Set(plans.map(plan => plan.href)).size).toBe(40);
  for (const plan of plans) {
    expect(plan.topic).toBeTruthy();
    expect(plan.file).toMatch(/^[a-z-]+$/);
  }
});
