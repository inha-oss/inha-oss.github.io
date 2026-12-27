import type { Slug } from './catalog';

export const tasks = {
  timetable: { path: 'keyboard', text: '예시 과목으로 분반을 바꿔 보고, 키보드로 조합을 비교할 때 막힌 단계와 예상한 동작을 적어 보세요.' },
  login: { path: 'test', text: '실제 로그인 대신 저장소의 합성 응답 예시를 보고 오류 상황에서 어떤 안내가 필요한지 제안하세요. 인증 정보나 원본 응답을 올리지 마세요.' },
} satisfies Record<Slug, { path: string; text: string }>;

// Difficulty describes the suggested first task, not eligibility or the whole repository.
export const pathways = {
  timetable: { stack: ['Vue', 'Nuxt', 'JavaScript'], level: '입문', field: '화면 점검' },
  login: { stack: ['Python', 'CLI'], level: '기초', field: '테스트' },
} satisfies Record<Slug, { stack: string[]; level: string; field: string }>;
