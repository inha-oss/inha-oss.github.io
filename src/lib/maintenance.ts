import type { Slug } from './catalog';

export const development = {
  timetable: {
    environment: 'Node.js 24.24.0 · npm · TypeScript · Web Worker',
    commands: 'npm ci\nnpx vitest run src/lib/timetable src/features/timetable\nnpm run build',
    result: '가상 자료로 검색과 분반 충돌을 검사합니다. npm run preview로 /tools/timetable/을 열어 예시 과목으로 계산과 저장을 확인하세요. 학교 서버에 접속할 필요가 없습니다.',
  },
  homepage: {
    environment: 'Node.js 24.24.0 · npm · Astro 7 · TypeScript',
    commands: 'npm ci\nnpx playwright install chromium\nnpm run verify',
    result: '원고와 날짜별 행사 상태, 정적 페이지의 링크와 브라우저 동작을 확인합니다. npm run preview로 빌드 결과를 열어 보세요.',
  },
} satisfies Record<Slug, { environment: string; commands: string; result: string }>;

export const transitions = {
  homepage: {
    owner: '홈페이지 담당자', retained: '기존 즐겨찾기에서 지원 종료 안내로 이동할 수 있습니다. 이전 서비스의 계정이나 데이터는 옮기지 않습니다.',
    gate: '프로젝트 목록과 통합 검색에서 종료 안내를 찾을 수 있는지, 원본 설치 링크가 남아 있지 않은지 확인합니다.',
  },
  timetable: {
    owner: '시간표 담당자', retained: '기존 주소는 홈페이지 조합기로 연결됩니다. 자동 갱신은 종료했으며 강의 목록은 직접 입력하거나 이용이 허용된 파일에서 엽니다.',
    gate: '기존 즐겨찾기와 새 주소에서 검색·조합·취소·내보내기를 확인합니다. 수강신청 전 최신 개설 정보는 학교에서 확인하세요.',
  },
} satisfies Record<Slug, { owner: string; retained: string; gate: string }>;
