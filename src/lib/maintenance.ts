import type { Slug } from './catalog';

export const development = {
  timetable: {
    environment: 'Node.js 24.15 이상 24.x · npm · Nuxt 4',
    commands: 'npm ci\nnpm test\nnpm run generate',
    result: '저장소에 포함된 자료로 조합 검사를 통과하고 .output/public에 정적 사이트가 생기는지 보세요. 학교에 접속하는 강의 수집 명령은 필요 없습니다.',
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
    owner: '독립 검토자', retained: '자동 갱신 강의 목록은 기존 서비스에만 있습니다. 기존 즐겨찾기를 유지하세요.',
    gate: '학기 자료 이용 허락과 갱신 절차를 확인하고 검색·조합·취소·내보내기, 공유 주소 재접속과 장애 시 복구를 검증해야 합니다.',
  },
} satisfies Record<Slug, { owner: string; retained: string; gate: string }>;
