export type Status = 'live' | 'maintenance' | 'development' | 'reference' | 'read-only';
export type Availability = 'ok' | 'degraded' | 'down';
export type Group = 'live' | 'work' | 'archive';

export function koreanDate(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
}

const labels = {
  live: '운영 중', maintenance: '정비 중', development: '개발 중',
  reference: '참고용', 'read-only': '행사 기록',
};

interface StateInput {
  status: Status; reviewOn: string; availability?: Availability; service?: string;
}

export function projectState(project: StateInput, today: string) {
  return presentation(project, today > project.reviewOn);
}

export function presentation(project: StateInput, expired: boolean) {
  const { status, availability } = project;
  const outage = availability === 'down' ? '이용 중단' : availability === 'degraded' ? '일부 제한' : '';
  const ready = status === 'live' && !expired && !outage;
  const group: Group = ready ? 'live' : status === 'reference' || status === 'read-only' ? 'archive' : 'work';
  return {
    group,
    label: [outage || (expired && status === 'live' ? '' : labels[status]), expired && '재확인 필요'].filter(Boolean).join(' · '),
    service: ready ? project.service : undefined,
    expired,
  };
}
