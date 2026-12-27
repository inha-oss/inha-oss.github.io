import type { Slug } from './catalog';

export const development = {
  timetable: {
    environment: 'Node.js 24.15 이상 24.x · npm · Nuxt 4',
    commands: 'npm ci\nnpm test\nnpm run generate',
    result: '저장소에 포함된 자료로 조합 검사를 통과하고 .output/public에 정적 사이트가 생기는지 보세요. 학교에 접속하는 강의 수집 명령은 필요 없습니다.',
  },
  login: {
    environment: 'Python 3.11.5 이상 · uv · 저장소 잠금 파일 사용',
    commands: 'uv run --locked python -m unittest discover -s tests -v',
    result: '합성 응답으로 성공과 거부를 구별하는지 확인하세요. 실제 계정으로 CLI를 실행할 필요가 없으며, 이 검사는 재학 여부를 판정하지 않습니다.',
  },
} satisfies Record<Slug, { environment: string; commands: string; result: string }>;

export const transitions = {
  login: {
    owner: '배포 담당자', retained: '감사 게시판의 예약 설치 검사는 종료했습니다. 계정 확인 모듈의 main.zip과 기존 릴리스는 계속 제공합니다.',
    gate: '다른 설치 사용자, ZIP 주소, 릴리스와 문서의 이전 경로를 확인해야 합니다.',
  },
  timetable: {
    owner: '독립 검토자', retained: '자동 갱신 강의 목록은 기존 서비스에만 있습니다. 기존 즐겨찾기를 유지하세요.',
    gate: '학기 자료 이용 허락과 갱신 절차를 확인하고 검색·조합·취소·내보내기, 공유 주소 재접속과 장애 시 복구를 검증해야 합니다.',
  },
} satisfies Record<Slug, { owner: string; retained: string; gate: string }>;
