import type { Slug } from './catalog';

export const development = {
  timetable: {
    environment: 'Node.js 24.15 이상 24.x · npm · Nuxt 4',
    commands: 'npm ci\nnpm test\nnpm run generate',
    result: '저장소에 포함된 자료로 조합 검사를 통과하고 .output/public에 정적 사이트가 생기는지 보세요. 학교에 접속하는 강의 수집 명령은 필요 없습니다.',
  },
  notifier: {
    environment: '검사: Node.js 22 이상 · 확장: Chrome 116 이상, Manifest V3',
    commands: 'node --test tests/*.test.mjs',
    result: '예시 글로 갱신과 오류 처리를 확인합니다. 실제 Chrome 프로필이나 카페 계정은 쓰지 않으며, 통과해도 새 글 수신을 보장하지 않습니다.',
  },
  appreciation: {
    environment: 'Python 3.11.5 이상 · Flask · SQLite · 새 가상 환경을 활성화한 뒤 실행',
    commands: 'python -m pip install -r requirements.txt\npython -m scripts.check_login\npython -m unittest discover -s tests',
    result: '설치할 때 계정 확인 모듈의 최신 main을 받습니다. 설치 경로와 빈 입력 거부를 확인하세요. 로그인을 켜거나 실제 편지·기존 데이터베이스를 가져오지 마세요.',
  },
  login: {
    environment: 'Python 3.11.5 이상 · uv · 저장소 잠금 파일 사용',
    commands: 'uv run --locked python -m unittest discover -s tests -v',
    result: '합성 응답으로 성공과 거부를 구별하는지 확인하세요. 실제 계정으로 CLI를 실행할 필요가 없으며, 이 검사는 재학 여부를 판정하지 않습니다.',
  },
  android: {
    environment: 'JDK 21 · 시스템 Gradle 9.9.4 · public 하위 프로젝트만 지원',
    commands: 'gradle -p public build\njava -jar public/build/libs/timetable.jar --check public/example.xml',
    result: '예제 XML을 읽어 오류 없이 검사를 마치는지 확인하세요. 루트의 과거 gradlew를 쓰거나 전체 APK를 빌드하는 절차가 아닙니다.',
  },
} satisfies Record<Slug, { environment: string; commands: string; result: string }>;

export const transitions = {
  android: {
    owner: '권리 담당자', retained: '홈페이지는 일정 파일을 만들지만 원본의 시간표 XML을 읽지는 않습니다.',
    gate: '상위 원본과 이력의 재사용 범위를 확인하고 예제 XML 변환을 계속 지원할 곳을 정해야 합니다. 전체 APK와 디자인은 옮기지 않습니다.',
  },
  notifier: {
    owner: '확장 유지관리자', retained: '카페 바로가기는 새 글 자동 확인이나 알림 설정을 대신하지 않습니다.',
    gate: '설치 사용자에게 알림 지원 범위와 문의처를 알리고, 브라우저에서 확장 제거와 사이트 권한 정리 절차를 검증해야 합니다.',
  },
  appreciation: {
    owner: '행사·개인정보 담당자', retained: '행사 안내만 옮겼습니다. 게시판과 보존 브랜치는 별개입니다.',
    gate: '기본 브랜치와 archive/2023-teachers-day를 대조하고 예약 검사와 로그인 의존을 정리해야 합니다. 편지와 참여자 정보는 이관하지 않습니다.',
  },
  login: {
    owner: '배포 담당자', retained: '게시판 설치와 매일 실행하는 검사가 계정 확인 모듈의 main.zip을 사용합니다.',
    gate: '게시판의 대체 설치 또는 종료부터 검증하고 다른 설치 사용자, ZIP 주소, 릴리스와 문서의 이전 경로를 확인해야 합니다.',
  },
  timetable: {
    owner: '독립 검토자', retained: '자동 갱신 강의 목록은 기존 서비스에만 있습니다. 기존 즐겨찾기를 유지하세요.',
    gate: '학기 자료 이용 허락과 갱신 절차를 확인하고 검색·조합·취소·내보내기, 공유 주소 재접속과 장애 시 복구를 검증해야 합니다.',
  },
} satisfies Record<Slug, { owner: string; retained: string; gate: string }>;
