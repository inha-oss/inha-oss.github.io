![INHA OSS · Website](docs/images/cover.svg)

# INHA OSS 홈페이지

[**홈페이지 열기**](https://inha-oss.github.io/) · Astro 7 · TypeScript · Node.js 24 · 정적 HTML

[실행 화면](#실행-화면) · [빠른 시작](#빠른-시작) · [검증](#검증) · [원고 수정](#원고-수정) · [문의](https://github.com/inha-oss/.github/blob/main/SUPPORT.md)

인하대 학생들이 운영하는 자율 오픈소스 커뮤니티의 홈페이지입니다. 학교 공식 서비스가 아닙니다. 가입하지 않아도 공개 프로젝트를 찾아보고, 기존 시간표 도구를 열거나 첫 기여 실습을 시작할 수 있습니다. 학교 로그인, 학생 인증, 신고 접수나 수강신청을 처리하지 않습니다.

## 실행 화면

![첫 기여와 프로젝트 탐색을 시작하는 홈 화면](docs/images/home.png)

![게시일과 출처를 구분한 커뮤니티 소식](docs/images/news.png)

![학기별 강의 파일의 과목과 분반을 검색하는 화면](docs/images/semester.png)

![가상 과목으로 분반별 충돌과 가능한 시간표를 비교하는 화면](docs/images/timetable.png)

<img width="340" alt="모바일 어두운 화면에서 시간표 프로젝트를 검색한 결과" src="docs/images/mobile.png">

로컬 정적 빌드를 Chrome에서 촬영했습니다. 공개 프로젝트 설명과 예시 검색어를 사용했으며 운영 배포 화면이 아닙니다.

## 빠른 시작

[Node.js](https://nodejs.org/) 버전은 `.nvmrc`를 따릅니다. npm과 Git 외에 학교 계정, 서버 키, 데이터베이스는 필요 없습니다.

```sh
npm ci
npm run dev
```

[로컬 홈](http://localhost:4321/)에서 프로젝트와 학생 도구를 찾거나 [공지](http://localhost:4321/news/)와 [행사](http://localhost:4321/events/)를 읽을 수 있습니다. 검색은 이 페이지 안에서만 동작합니다. 스크립트 없이도 전체 목록과 상세, 참여·문의 경로가 보입니다.

## 시간표 조합기

[시간표 조합기](http://localhost:4321/tools/timetable/)는 학교에 접속하지 않습니다. 직접 입력한 과목과 내 기기에서 연 강의 목록을 비교합니다. 학교 강의를 조회하거나 수강신청을 대신하지 않습니다. 기존 서비스는 [학생 도구](https://inha-oss.github.io/tools/)에서 별도로 안내합니다.

### 학기별 강의 파일에서 찾기

파일 없이 **가상 목록으로 연습**을 눌러 `자료구조`, `ㅈㄹㄱㅈ`, `lab101-002`를 검색해 보세요. 학과명 일부를 함께 입력하면 두 조건을 모두 만족하는 과목만 표시합니다. 전체 분반을 비교하거나 한 분반을 골라 **추가**하세요. 추가한 뒤에도 내 과목에서 분반별 선택을 바꿀 수 있습니다.

**강의 파일 열기**에서는 이용할 권한이 있는 같은 학기의 UTF-8 자료만 선택하세요. 한 번에 최대 6개, 합계 8 MiB입니다. 학년도·학기·제공처·기준일은 원본을 보고 입력합니다. 목록의 출처와 학기는 사용자가 확인한 정보이며 학교가 보증한 정보가 아닙니다.

- TSV는 아래와 같이 열을 탭으로 구분합니다. 학과를 모르면 칸을 비워 두세요. 요일은 월~토이며 각 교시에 요일을 붙입니다.
- 기존 시간표 형식의 JSON 배열도 지원합니다. `sno`(학수번호-분반), `subject`(과목명), `credit`(학점), `time`(교시), 선택 항목 `deptName`(학과)만 사용합니다. 교수명·강의실·비고는 목록과 내보내기에 포함하지 않습니다.
- `metadata.json`을 함께 고르면 `date`를 기준일로 사용합니다. 수집 날짜로 학기를 추정하지 않습니다. 다른 기준일을 직접 입력하거나 파일의 `term`과 선택 학기가 다르면 불러오지 않습니다.
- `셀0` 등은 고정 시각이 아닌 웹강의 코드입니다. 같은 코드가 겹치는 분반은 기존 도구처럼 함께 배치하지 않습니다. 코드만으로 실제 시간이 확인되지 않으므로 결과와 파일에 미정 경고를 남깁니다.

```tsv
학수번호	과목명	학점	학과	교시
LAB101-001	자료구조	3	가상공학과	월2,월3,수2,수3
LAB101-002	자료구조	3	가상공학과	토1,토2,비동기
LAB201-001	주제연구	1.5	가상공학과	미정
```

다른 학기 파일도 열어 학기별로 전환할 수 있습니다. 과목이 섞이지 않도록 파일에서 추가한 과목을 삭제한 뒤 전환·갱신하세요. 같은 학기의 새 자료는 기존 목록 전체를 교체합니다. 빈 자료·형식 오류·이전 기준일이면 기존 목록을 유지합니다. **초기화**하면 모든 학기의 목록과 직접 입력한 과목을 지웁니다.

학교 [강의시간표](https://sugang.inha.ac.kr/sugang/SU_51001/Lec_Time_Search.aspx)는 학기 중에도 달라질 수 있습니다. 기존 서비스의 [갱신 작업](https://github.com/inha-oss/inha-sugang-timetable-generator/blob/main/.github/workflows/deploy.yml)은 매일 한국 시각 06시에 예약되어 있지만 성공을 보장하지 않습니다. 소프트웨어의 [ISC 라이선스](https://github.com/inha-oss/inha-sugang-timetable-generator/blob/main/LICENSE)를 강의 자료의 재배포 허가로 간주하지 않습니다. 이 사이트는 강의 원자료를 자동 수집하거나 배포하지 않습니다.

### 조합 만들기

1. 빈 목록에서 예시를 불러오거나 직접 과목을 추가하세요. 과목명과 분반명으로 내 목록을 검색합니다. 검색으로 가린 과목도 계산에 들어갑니다.
2. 과목마다 대체 분반을 추가하고 한 분반의 여러 수업은 **수업 추가**로 입력하세요. 월~토 고정 수업은 온라인도 시작·끝 교시를 모두 포함합니다. 비동기는 충돌 검사에서 빼고, 시간 미정은 검증 미완료로 남깁니다.
3. 사용할 분반만 체크하고 필수 여부와 학점 범위(0.5학점 단위)를 정하세요. 최대 64과목 중 필수는 한 분반씩, 선택은 한 분반 또는 미선택으로 계산합니다. 모두 빠진 조합은 제외합니다.
4. 생성 순서·고정 수업일·학점·고정 교시로 정렬합니다. 목록은 한 번에 20개씩 표시하며 이전·다음으로 이동합니다. 5,000개를 넘는 결과나 100만 회 탐색 뒤 남은 분기가 있으면 일부 결과입니다. 이때 전체 최적해나 가능한 조합이 없다고 판단하지 마세요.
5. 선택한 조합을 복사하거나 UTF-8 텍스트로 저장합니다. 복사가 차단되면 직접 선택할 수 있습니다. 교시 표 밖의 수업도 목록과 파일에 포함됩니다.

계산은 이 탭의 Web Worker에서 처리합니다. 조건 변경 시 계산과 결과를 취소합니다. 초기화·새로고침으로 입력이 사라지지만 이미 저장하거나 복사한 내용은 지워지지 않습니다. 실제 계정이나 개인 정보를 입력하지 마세요.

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

### 공지와 행사

- `src/content/news/`와 `src/content/events/`에도 같은 형식으로 작성합니다. 공지의 `publishedOn`은 실제 발행일입니다. 커뮤니티 공지(`community`)와 외부 소식(`external`)을 구분하고, 외부 글은 직접 쓴 소개와 공개 원문 주소만 사용합니다.
- [공개 목록](src/content/publications.json)에는 `폴더/파일명`(확장자 제외), 발행처 또는 주최자, 확인한 원문 주소(없으면 `null`), 확인 결과를 기록합니다. 원고가 빠지거나 주소가 다르면 빌드를 중단합니다. 원문 접근에 실패하면 항목을 지우지 말고 `available`을 `false`로 바꿉니다. 마지막 확인일을 남기고 링크 대신 ‘원문 확인 불가’를 표시합니다. 실시간으로 원문을 수집하지 않습니다.
- 행사는 `startAt`·`endAt`에 한국 시각(`+09:00`)을 쓰고 `cancelled`로 취소를 알립니다. 시작 정각부터 진행 중, 종료 정각부터 종료이며 취소가 우선입니다. 기기 시계에 따른 상태는 참고용입니다. 신청 링크·명단은 받지 않습니다.

## 참여와 사용 조건

[기여 안내](https://github.com/inha-oss/.github/blob/main/CONTRIBUTING.md) · [행동 강령](https://github.com/inha-oss/.github/blob/main/CODE_OF_CONDUCT.md) · [보안 제보](https://github.com/inha-oss/.github/blob/main/SECURITY.md)

[INHA OSS의 공개 시안](https://github.com/inha-oss/.github/tree/5d84135564/docs/design)을 바탕으로 만들었습니다. 이 저장소는 별도 일괄 라이선스를 부여하지 않습니다. 각 프로젝트의 코드와 그림·명칭·문서 등 자료의 재사용 조건은 원본에서 확인하세요.
