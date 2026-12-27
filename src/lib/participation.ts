import type { Slug } from './catalog';

export const tasks = {
  timetable: { path: 'keyboard', text: '예시 과목으로 분반을 바꿔 보고, 키보드로 조합을 비교할 때 막힌 단계와 예상한 동작을 적어 보세요.' },
  homepage: { path: 'test', text: '가상 행사 시작 1초 전과 시작 시각에 표시할 상태를 비교해 보세요. 한국 시각 기준으로 예상한 결과와 실제 결과를 적어 주세요.' },
} satisfies Record<Slug, { path: string; text: string }>;

// Difficulty describes the suggested first task, not eligibility or the whole repository.
export const pathways = {
  timetable: { stack: ['Vue', 'Nuxt', 'JavaScript'], level: '입문', field: '화면 점검' },
  homepage: { stack: ['Astro', 'TypeScript'], level: '기초', field: '테스트' },
} satisfies Record<Slug, { stack: string[]; level: string; field: string }>;
