import type { Result, Combination } from '../../lib/timetable/types';
import { days, describe, warning, type Subject } from './model';
import { clearDay, sameEntry, setCurrent, showDay, showGrid, summary, type Selected, type Snapshot } from './views';
import { button, get, node, select } from './dom';
import { clearCalendar, openCalendar } from './calendar';
import { comparePreference, metrics, type FixedSlot } from './ranking';
import { renderImage } from './image';
import { download } from './transfer';

const order = select('#order');
const choices = select('#choices');
const range = select('#range');
const file = get<HTMLAnchorElement>('#file');
const text = get<HTMLTextAreaElement>('#text');
const pageSize = 20;
const number = (n: number) => n.toLocaleString('ko-KR');
const pin = button('#pin');
const baseline = get('#baseline');
const difference = get('#difference');
const image = button('#save-image');
const preference = get('#preference');

function clearExport() {
  clearCalendar();
  image.onclick = null;
  image.disabled = false;
  get('#image-status').textContent = '';
  button('#calendar').onclick = null;
  if (file.hasAttribute('href')) URL.revokeObjectURL(file.href);
  file.removeAttribute('href');
  text.hidden = true;
  text.value = '';
  get('#copy-status').textContent = '';
}
button('#copy').onclick = async () => {
  const current = file.href;
  try {
    await navigator.clipboard.writeText(text.value);
    if (file.href === current) get('#copy-status').textContent = '시간표를 복사했습니다.';
  } catch {
    if (file.href !== current) return;
    text.hidden = false;
    text.select();
    get('#copy-status').textContent = '복사할 수 없습니다. 직접 복사하거나 텍스트 파일로 저장하세요.';
  }
};
export function clearResults(message: string) {
  clearExport();
  clearDay();
  setCurrent();
  preference.hidden = order.hidden = get('#results').hidden = get('#conflict').hidden = true;
  get('#initial').hidden = false;
  get('#status').textContent = message;
  get('#conflict').textContent = '';
  get('#position').textContent = '';
  baseline.hidden = difference.hidden = true;
  pin.setAttribute('aria-pressed', 'false');
  pin.onclick = null;
  for (const el of [choices, range, get('#grid'), get('#details'), get('#current-summary'), get('#baseline-summary'),
      get('#baseline-grid'), get('#baseline-details'), difference]) el.replaceChildren();
  order.onchange = range.onchange = choices.onchange = button('#prev').onclick = button('#next').onclick = null;
}

export function present(result: Result, subjects: Subject[]) {
  const index = new Map<string, Selected>();
  const owners = new Map<FixedSlot, string>();
  subjects.forEach((subject, i) => subject.sections.forEach(section => {
    const label = subject.code ? `${subject.name} ${subject.code}-${section.name}` : `${subject.name} ${section.name}분반`;
    const credits = (section.creditUnits ?? subject.creditUnits) / 2;
    index.set(section.sectionKey, { term:subject.term, section, ordinal:i, label, credits });
    for (const slot of section.sessions) if (slot.kind === 'fixed') owners.set(slot, section.sectionKey);
  }));
  const { combinations, conflict } = result;
  const limitation = result.type === 'limited' ? (result.reason === 'attempts' ? '100만 회 탐색 한도' : '5,000개 표시 한도') : '';
  const message = limitation ? `일부 결과 ${number(combinations.length)}개 · ${limitation}에 도달했습니다. 조건을 좁혀 보세요.` :
    combinations.length ? `가능한 조합 ${number(combinations.length)}개` : '가능한 조합이 없습니다. 학점과 분반을 확인하세요.';
  clearResults(message);
  if (conflict) {
    const note = get('#conflict');
    note.hidden = false;
    const { leftKey, rightKey } = conflict;
    const overlap = 'web' in conflict ? `셀${conflict.web} 코드` :
      'zeroDay' in conflict ? `${days[conflict.zeroDay - 1]}0 코드` : describe({ kind: 'fixed', ...conflict });
    note.textContent = `제외한 필수 분반 예시: ${index.get(leftKey)!.label} ↔ ${index.get(rightKey)!.label} · ${overlap} 겹침`;
  }
  if (!combinations.length) return;
  get('#initial').hidden = true;
  order.hidden = get('#results').hidden = false;
  const fixed: FixedSlot[] = [];
  function summarize(combo: Combination, original: number) {
    let credits = 0;
    fixed.length = 0;
    for (const key of combo.sectionKeys) {
      const item = index.get(key)!;
      credits += item.credits;
      for (const slot of item.section.sessions) if (slot.kind === 'fixed') fixed.push(slot);
    }
    return { combo, original, credits, unknown:!!combo.unverifiedKeys.length, ...metrics(fixed, owners) };
  }
  const rows = combinations.map(summarize);
  let pinned: Snapshot | undefined;
  let current: Snapshot;
  pin.hidden = rows.length < 2;
  pin.textContent = '현재 조합 고정';
  function compare() {
    baseline.hidden = true;
    difference.hidden = !pinned;
    if (!pinned) return;
    const reference = pinned;
    const added = current.items.filter(a => !reference.items.some(b => sameEntry(a,b)));
    const removed = reference.items.filter(a => !current.items.some(b => sameEntry(a,b)));
    if (!added.length && !removed.length) {
      difference.textContent = '기준과 같은 조합입니다. 다른 조합을 선택해 비교하세요.';
      return;
    }
    const delta = (value: number) => value > 0 ? `+${value}` : String(value);
    baseline.hidden = false;
    const labels = (items: Selected[]) => items.map(item => item.label).join(', ');
    difference.replaceChildren(node('strong', `기준 대비 ${delta(current.credits - pinned.credits)}학점 · 고정 수업일 ${delta(current.days - pinned.days)}일 · ${delta(current.periods - pinned.periods)}교시`));
    if (added.length) difference.append(node('p', `추가: ${labels(added)}`));
    if (removed.length) difference.append(node('p', `제외: ${labels(removed)}`));
  }
  function setPin(value?: Snapshot) {
    pinned = value;
    pin.hidden = !pinned && rows.length < 2;
    pin.setAttribute('aria-pressed', String(!!pinned));
    pin.textContent = pinned ? '고정 해제' : '현재 조합 고정';
    if (pinned) {
      get('#baseline-summary').textContent = pinned.summary;
      showGrid(pinned.items,'baseline');
    }
    compare();
  }
  get('#page-range').hidden = rows.length <= pageSize;
  for (let start = 0; start < rows.length; start += pageSize) {
    range.add(new Option(`${start + 1}–${Math.min(start + pageSize, rows.length)}번`, String(start)));
  }
  function show(n: number) {
    clearExport();
    const first = n - n % pageSize;
    const last = Math.min(first + pageSize, rows.length);
    choices.replaceChildren();
    for (let i = first; i < last; i++) {
      const { credits, days, combo } = rows[i];
      const note = combo.unverifiedKeys.length ? ` · ${warning}` : '';
      choices.add(new Option(`${i + 1}번 · ${credits}학점 · 고정 ${days}일${note}`, String(i)));
    }
    choices.value = String(n);
    button('#prev').disabled = n === 0;
    button('#next').disabled = n === rows.length - 1;
    range.value = String(first);
    get('#position').textContent = `${number(rows.length)}개 중 ${n + 1}번`;
    const { combo, credits, days, periods, campus, gaps, streak } = rows[n];
    get('#verification').hidden = !combo.unverifiedKeys.length;
    const items = combo.sectionKeys.map(key => index.get(key)!);
    const heading = summary(rows[n],items);
    const detail = order.value === 'minutes' || order.value === 'longest'
      ? `기존 기준 · 수업 ${rows[n].minutes}분 · 최장 연강 ${rows[n].longest}분`
      : `등교 ${campus}일 · 공강 ${gaps}교시 · 최장 연강 ${streak}교시`;
    current = {items,credits,days,periods,summary:[heading,detail].join('\n')};
    get('#current-summary').textContent = current.summary;
    compare();
    showGrid(items,'current');
    showDay(items);
    setCurrent(current, value => {
      button('#week-view').click();
      setPin(value);
    });
    button('#calendar').onclick = () => openCalendar(items);
    const term = items.find(item => item.term)?.term;
    text.value = [`${term ? term + ' · ' : ''}${limitation ? '일부 결과 · ' + limitation + ' · ' : ''}${credits}학점`,
      ...items.map(({ label, credits, section }) => `${label} · ${credits}학점 · ${section.sessions.map(describe).join(' / ')}`),
    ].join('\n');
    file.href = URL.createObjectURL(new Blob([text.value], { type: 'text/plain;charset=utf-8' }));
    image.onclick = () => {
      const current = file.href;
      const status = get('#image-status');
      const canvas = renderImage((limitation ? '일부 결과 · ' : '') + heading,items);
      const fallback = '이미지로 저장하기 어렵습니다. 시간표 인쇄 또는 텍스트 저장을 이용하세요.';
      if (!canvas) {
        status.textContent = fallback;
        return;
      }
      image.disabled = true;
      canvas.toBlob(blob => {
        if (current !== file.href) return;
        image.disabled = false;
        if (blob) download(blob, 'timetable.png');
        else status.textContent = fallback;
      });
    };
  }
  function sort() {
    const by = order.value as 'credits' | 'ascending' | 'minutes' | 'longest' | 'days' | 'periods' | 'original' | 'gaps' | 'streak' | 'campus';
    const recommend = by === 'gaps' || by === 'streak' || by === 'campus';
    const timed = by === 'minutes' || by === 'longest';
    preference.hidden = !recommend && !timed;
    if (timed) preference.textContent = '기존 생성기와 같이 1~30교시만 계산합니다. 교시당 30분에서 같은 분반의 연속 구간마다 15분을 뺍니다. 미정·비동기 수업은 0분으로 계산합니다.';
    if (recommend) {
      rows.sort((a,b) => comparePreference(a,b,by));
      preference.textContent = '표시된 결과 중 시간 미정이 없는 조합을 먼저 추천하고, 동점이면 학점이 높은 순입니다. 등교일은 대면 수업만, 공강·연강은 온라인 포함 고정 수업으로 계산합니다.';
    } else {
      const key = by === 'ascending' ? 'credits' : by;
      rows.sort((a,b) => (by === 'credits' ? b.credits - a.credits : a[key] - b[key]) || a.original - b.original);
    }
    show(0);
  }
  pin.onclick = () => {
    const n = Number(choices.value);
    if (pinned) return setPin();
    button('#week-view').click();
    setPin(current);
    show(n + 1 < rows.length ? n + 1 : n - 1);
  };
  button('#prev').onclick = () => show(Number(choices.value) - 1);
  button('#next').onclick = () => show(Number(choices.value) + 1);
  choices.onchange = () => show(Number(choices.value));
  range.onchange = () => show(Number(range.value));
  order.onchange = sort;
  sort();
}
