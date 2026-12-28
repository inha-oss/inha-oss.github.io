import guides from '../content/guides.json';
import lessons from '../content/lessons.json';
import examples from '../content/collaboration.json';
import releases from '../content/releases.json';
import { development } from './maintenance';
import { guideSections } from './guideSections';
import { projects } from './projects';
import { updates } from './updates';
import { pathways, tasks } from './participation';
import { plans } from './plans';

// Only public destinations are indexed. Links lead to local context, not service or application URLs.
export const directory = [
  ...projects.map(p => ({ group: '프로젝트', title: p.title, description: p.summary,
    href: `/projects/${p.slug}/`, fields: [p.slug === 'timetable' ? 'inha-sugang-timetable-generator' : p.repository.split('/').at(-1)!, ...p.paragraphs, tasks[p.slug].text,
      ...pathways[p.slug].stack, pathways[p.slug].level, pathways[p.slug].field] })),
  ...projects.map(p => ({ group: '문서', title: `${p.title} 개발 환경`, description: development[p.slug].environment,
    href: `/projects/${p.slug}/#development`, fields: ['설치 검증', development[p.slug].commands] })),
  ...examples.map(e => ({ group: '문서', title: `${e.type} 제안 예시`, description: e.title,
    href: `/join/#${e.key}`, fields: ['모집 협업', e.proposal, e.help] })),
  { group: '문서', title: '계정 확인 모듈 지원 종료', description: '학교 로그인 없는 참여 방법과 기존 Python 패키지 제거 안내',
    href: '/projects/login/', fields: ['inha-login-fetcher inha-cloud inha_cloud SDK CLI main.zip PyPI'] },
  { group: '문서', title: '교수님께 감사 한마디 게시판 지원 종료', description: '메시지 접수 종료와 개인정보 문의 안내',
    href: '/projects/appreciation/', fields: ['스승의 날 편지'] },
  { group: '문서', title: '인하마루 알리미 지원 종료', description: '기존 Chrome 확장 제거와 권한 정리',
    href: '/projects/notifier/', fields: ['설치 해제 삭제'] },
  { group: '문서', title: '안드로이드 시간표 변환 지원 종료', description: 'XML 가져오기 제한과 일정 파일 저장 안내',
    href: '/projects/android/', fields: ['Android 참고본'] },
  { group: '문서', title: '홈페이지 변경 이력', description: '정식 배포한 기능과 릴리스 노트',
    href: '/changes/', fields: releases.map(r => r.title) },
  { group: '문서', title: '기존 서비스 전환 점검', description: '기존 경로를 유지하는 이유와 보관 전 확인할 조건',
    href: '/changes/#transition', fields: projects.map(p => p.title) },
  { group: '도구', title: '시간표 조합기', description: '강의 파일 또는 직접 입력으로 분반을 비교하고 시간표를 저장하세요.',
    href: '/tools/timetable/', fields: ['캘린더 iCalendar ICS PNG JSON 학점 즐겨찾기 초성 이수 구분'] },
  { group: '도구', title: '학생 도구', description: '시간표 조합기 사용법과 학교 강의시간표 조회 경로를 확인하세요.',
    href: '/tools/', fields: ['자동 갱신 종료 강의 목록'] },
  ...[...updates.news, ...updates.events].map(p => ({ group: p.kind === 'event' ? '행사' : '소식',
    title: p.title, description: p.summary, href: p.href, fields: [p.publisher, p.date.slice(0, 10), ...p.paragraphs] })),
  ...lessons.map(l => ({ group: '배움터', title: l.title, description: `${l.track} · ${l.duration} 실습`,
    href: `/education/#${l.id}`, fields: l.steps })),
  ...plans.map(p => ({ group: '문서', title: `${p.number} · ${p.title}`, description: `검토용 · 미시행 · ${p.part} ${p.topic}`,
    href: `/docs/#plan-${p.file}`, fields: [p.question, '자료실 계획안'] })),
  ...Object.entries(guides).flatMap(([slug, guide]) => guideSections(guide.items).map(item => ({
    group: slug === 'education' ? '배움터' : '문서', title: item.title, description: `${guide.title} · ${item.label}`,
    href: `/${slug}/#${item.id}`, fields: [item.text],
  }))),
];
