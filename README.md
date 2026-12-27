![INHA OSS · Website](docs/images/cover.svg)

# INHA OSS 홈페이지

[**홈페이지 열기**](https://inha-oss.github.io/) · Astro 7 · TypeScript · Node.js 24 · 정적 HTML

[실행 화면](#실행-화면) · [빠른 시작](#빠른-시작) · [검증](#검증) · [원고 수정](#원고-수정) · [문의](https://github.com/inha-oss/.github/blob/main/SUPPORT.md)

인하대 학생들이 운영하는 자율 오픈소스 커뮤니티의 홈페이지입니다. 학교 공식 서비스가 아닙니다. 가입하지 않아도 공개 프로젝트를 찾아보고, 기존 시간표 도구를 열거나 첫 기여 실습을 시작할 수 있습니다. 학교 로그인, 학생 인증, 신고 접수나 수강신청을 처리하지 않습니다.

## 실행 화면

![첫 기여와 프로젝트 탐색을 시작하는 홈 화면](docs/images/home.png)

<img width="340" alt="모바일 어두운 화면에서 시간표 프로젝트를 검색한 결과" src="docs/images/mobile.png">

로컬 정적 빌드를 Chrome에서 촬영했습니다. 공개 프로젝트 설명과 예시 검색어를 사용했으며 운영 배포 화면이 아닙니다.

## 빠른 시작

[Node.js](https://nodejs.org/) 버전은 `.nvmrc`를 따릅니다. npm과 Git 외에 학교 계정, 서버 키, 데이터베이스는 필요 없습니다.

```sh
npm ci
npm run dev
```

[로컬 홈](http://localhost:4321/)에서 프로젝트, 도구, 소개, 참여, 배움터, 자료실과 도움말을 확인하세요. 검색은 이 페이지 안에서만 동작합니다. 스크립트 없이도 전체 목록과 상세, 참여·문의 경로가 보입니다.

## 검증

```sh
npx playwright install chromium
npm run verify
npm run preview
```

설치에는 네트워크 연결이 필요합니다. Linux에서 브라우저 의존성도 필요하면 `npx playwright install --with-deps chromium`을 사용하세요. 설치된 Chrome으로 검사하려면 `PLAYWRIGHT_CHANNEL=chrome npm run verify`를 실행하세요.

- `npm run check`와 `npm test`: Astro·TypeScript 검사와 합성 원고의 오류·장애·한국 시각 만료 경계 검증
- `npm run build`: `dist/` 생성, 내부 링크·필수 페이지·기존 서비스 경로 충돌과 홈 직접 자산 크기 검사
- `npm run test:e2e`: 빌드한 사이트에서 검색·초기화, 키보드 탐색, 화면 폭, 스크립트 비활성화, 오류 페이지와 지원 링크 확인. 실제 제보나 외부 서비스 이용은 하지 않습니다.

## 운영 배포

Push와 PR은 읽기 전용 검사만 실행합니다. 게시할 때는 [Website checks](https://github.com/inha-oss/inha-oss.github.io/actions/workflows/check.yml)의 **Run workflow**에서 `main`을 선택하고 게시 항목을 켭니다. 같은 실행에서 전체 검사를 통과한 `dist/`를 다시 빌드하지 않고 `github-pages` 환경으로 전달합니다. 게시 전에 `main`이 바뀌면 중단합니다.

게시 후 [홈](https://inha-oss.github.io/)·프로젝트 상세·잘못된 주소의 404 응답과 [기존 시간표](https://inha-oss.github.io/inha-sugang-timetable-generator/)를 확인하세요. 시간표 경로는 이 사이트가 소유하지 않습니다. 문제가 있으면 후속 배포를 멈추고 원인 변경을 되돌리는 PR을 검토한 뒤 새 빌드로 검증합니다. [출시와 복구 기준](https://github.com/inha-oss/.github/blob/main/docs/launch-operations.md)

## 원고 수정

- 프로젝트는 `src/content/projects/`의 Markdown 파일 하나씩 관리합니다. `---` 사이에 [공개 메타데이터](src/content/public-content.schema.json)를 JSON으로 쓰고, 본문은 빈 줄로 구분한 일반 문단으로 작성합니다. HTML이나 실행 코드는 렌더링하지 않습니다.
- 새 프로젝트를 추가할 때는 공개 범위·저장소·권리·실행 주소를 먼저 확인한 뒤 `src/lib/catalog.ts`의 허용 목록도 수정합니다. `checkedOn`은 실제 확인일, `reviewOn`은 다음 검토 기한입니다. 장애 시 `availability`, `notice`, `support`를 함께 갱신합니다.
- 검토 기한 다음 날 00:00 KST부터 새 빌드와 스크립트를 켠 화면에서 실행 링크가 사라집니다. 이미 배포한 HTML은 스스로 바뀌지 않습니다. 기한 전에 원고를 다시 확인하고 갱신한 판이나 안전한 안내를 게시하세요.
- 참여·실습·문의 경로는 `src/content/guides.json`에서 수정합니다. 비공개 자료, 실제 사용자 입력, 학교 계정 정보는 원고·테스트·캡처에 사용하지 않습니다.

## 참여와 사용 조건

[기여 안내](https://github.com/inha-oss/.github/blob/main/CONTRIBUTING.md) · [행동 강령](https://github.com/inha-oss/.github/blob/main/CODE_OF_CONDUCT.md) · [보안 제보](https://github.com/inha-oss/.github/blob/main/SECURITY.md)

[INHA OSS의 공개 시안](https://github.com/inha-oss/.github/tree/5d84135564/docs/design)을 바탕으로 만들었습니다. 이 저장소는 별도 일괄 라이선스를 부여하지 않습니다. 각 프로젝트의 코드와 그림·명칭·문서 등 자료의 재사용 조건은 원본에서 확인하세요.
