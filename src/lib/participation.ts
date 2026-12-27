import type { Slug } from './catalog';

export const tasks = {
  timetable: { path: 'keyboard', text: '예시 과목으로 분반을 바꿔 보고, 키보드로 조합을 비교할 때 막힌 단계와 예상한 동작을 적어 보세요.' },
  notifier: { path: 'writing', text: '홈페이지에서 원문을 여는 방법과 확장 프로그램의 자동 알림이 어떻게 다른지 한 문장으로 설명해 보세요. 회원 글이나 화면은 첨부하지 마세요.' },
  appreciation: { path: 'writing', text: '처음 읽는 사람이 기념일과 접수 종료를 구분할 수 있는지 확인해 보세요. 과거 편지와 개인 이름을 인용하지 말고 안내 문장만 제안하세요.' },
  login: { path: 'test', text: '실제 로그인 대신 저장소의 합성 응답 예시를 보고 오류 상황에서 어떤 안내가 필요한지 제안하세요. 인증 정보나 원본 응답을 올리지 마세요.' },
  android: { path: 'test', text: '가상 수업 한 건을 기준으로 캘린더의 첫 수업과 마지막 수업 날짜를 비교하는 테스트를 제안하세요. APK나 학교 계정은 필요 없습니다.' },
} satisfies Record<Slug, { path: string; text: string }>;

// Difficulty describes the suggested first task, not eligibility or the whole repository.
export const pathways = {
  timetable: { stack: ['Vue', 'Nuxt', 'JavaScript'], level: '기초', field: '화면 점검' },
  notifier: { stack: ['JavaScript', 'Chrome 확장'], level: '입문', field: '문서 개선' },
  appreciation: { stack: ['Python', 'Flask', 'SQLite'], level: '입문', field: '문서 개선' },
  login: { stack: ['Python', 'CLI'], level: '기초', field: '테스트' },
  android: { stack: ['Java', 'Kotlin', 'Gradle'], level: '응용', field: '테스트' },
} satisfies Record<Slug, { stack: string[]; level: string; field: string }>;
