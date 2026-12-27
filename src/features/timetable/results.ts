import type { Result, Combination } from '../../lib/timetable/types';
import { days, describe, warning, type Choice, type Subject } from './model';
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
interface Selected { label: string; section: Choice; subject: Subject; ordinal: number; credits: number }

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

function showGrid(items: Selected[], pinned = false) {
  const table = node('table');
  table.setAttribute('aria-label', `${pinned ? '기준' : '현재'} 시간표 1~10교시`);
  const head = table.createTHead().insertRow();
  for (const day of ['교시', ...days]) head.append(node('th', day));
  const body = table.createTBody();
  for (let i = 1; i <= 10; i++) {
    const row = body.insertRow();
    row.append(node('th', String(i)));
    for (let d = 0; d < 6; d++) row.insertCell();
  }
  const details = get(pinned ? '#baseline-details' : '#details');
  details.replaceChildren();
  for (const { section, credits, label, ordinal } of items) {
    const color = ordinal % 4;
    const line = node('li');
    const key = node('b', String(ordinal + 1));
    key.className = `tone-${color}`;
    const description = node('div');
    description.append(node('strong', `${label} · ${credits}학점`), node('p', section.sessions.map(describe).join(' / ')));
    line.append(key, description);
    details.append(line);
    for (const slot of section.sessions) {
      if (slot.kind !== 'fixed') continue;
      for (let p = slot.start; p <= Math.min(slot.end, 10); p++) {
        const cell = body.rows[p - 1].cells[slot.day];
        cell.className = `tone-${color}`;
        cell.setAttribute('aria-label', label);
        cell.title = label;
        cell.textContent = String(ordinal + 1);
      }
    }
  }
  get(pinned ? '#baseline-grid' : '#grid').replaceChildren(table);
}

export function present(result: Result, subjects: Subject[]) {
  const index = new Map<string, Selected>();
  subjects.forEach((subject, i) => subject.sections.forEach(section => {
    const label = subject.code ? `${subject.name} ${subject.code}-${section.name}` : `${subject.name} ${section.name}분반`;
    const credits = (section.creditUnits ?? subject.creditUnits) / 2;
    index.set(section.sectionKey, { subject, section, ordinal: i, label, credits });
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
    const overlap = 'web' in conflict ? `셀${conflict.web} 코드` : describe({ kind: 'fixed', ...conflict });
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
    return { combo, original, credits, unknown:!!combo.unverifiedKeys.length, ...metrics(fixed) };
  }
  const rows = combinations.map(summarize);
  type Row = typeof rows[number];
  let pinned: Row | undefined;
  pin.hidden = rows.length < 2;
  pin.textContent = '현재 조합 고정';
  const itemsFor = (row: Row) => row.combo.sectionKeys.map(key => index.get(key)!);
  function summary(row: Row) {
    const unknown = row.combo.unverifiedKeys.length ? ` · ${warning}` : '';
    const term = row.combo.sectionKeys.map(key => index.get(key)!.subject.term).find(Boolean);
    return `${term ? term + ' · ' : ''}${row.credits}학점 · 고정 ${row.days}일 · ${row.periods}교시${unknown}`;
  }
  function indicators(row: Row) {
    return [summary(row), `등교 ${row.campus}일 · 공강 ${row.gaps}교시 · 최장 연강 ${row.streak}교시`].join('\n');
  }
  function compare(current: Row) {
    baseline.hidden = !pinned || current === pinned;
    difference.hidden = !pinned;
    if (!pinned) return;
    if (current === pinned) {
      difference.textContent = '기준과 같은 조합입니다. 다른 조합을 선택해 비교하세요.';
      return;
    }
    const delta = (value: number) => value > 0 ? `+${value}` : String(value);
    const changes = current.combo.sectionKeys.filter(key => !pinned!.combo.sectionKeys.includes(key));
    const removed = pinned.combo.sectionKeys.filter(key => !current.combo.sectionKeys.includes(key));
    const labels = (keys: string[]) => keys.map(key => index.get(key)!.label).join(', ');
    difference.replaceChildren(node('strong', `기준 대비 ${delta(current.credits - pinned.credits)}학점 · 고정 수업일 ${delta(current.days - pinned.days)}일 · ${delta(current.periods - pinned.periods)}교시`));
    if (changes.length) difference.append(node('p', `추가: ${labels(changes)}`));
    if (removed.length) difference.append(node('p', `제외: ${labels(removed)}`));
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
    const { combo, credits } = rows[n];
    get('#verification').hidden = !combo.unverifiedKeys.length;
    const items = itemsFor(rows[n]);
    get('#current-summary').textContent = indicators(rows[n]);
    compare(rows[n]);
    showGrid(items);
    button('#calendar').onclick = () => openCalendar(items);
    const term = items.find(item => item.subject.term)?.subject.term;
    text.value = [`${term ? term + ' · ' : ''}${limitation ? '일부 결과 · ' + limitation + ' · ' : ''}${credits}학점`,
      ...items.map(({ label, credits, section }) => `${label} · ${credits}학점 · ${section.sessions.map(describe).join(' / ')}`),
    ].join('\n');
    file.href = URL.createObjectURL(new Blob([text.value], { type: 'text/plain;charset=utf-8' }));
    image.onclick = () => {
      const current = file.href;
      const status = get('#image-status');
      const canvas = renderImage((limitation ? '일부 결과 · ' : '') + summary(rows[n]),items);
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
    const by = order.value as 'credits' | 'days' | 'periods' | 'original' | 'gaps' | 'streak' | 'campus';
    const recommend = by === 'gaps' || by === 'streak' || by === 'campus';
    preference.hidden = !recommend;
    if (recommend) {
      rows.sort((a,b) => comparePreference(a,b,by));
      preference.textContent = '표시된 결과 중 시간 미정이 없는 조합을 먼저 추천하고, 동점이면 학점이 높은 순입니다. 등교일은 대면 수업만, 공강·연강은 온라인 포함 고정 수업으로 계산합니다.';
    } else rows.sort((a,b) => (by === 'credits' ? b.credits - a.credits : a[by] - b[by]) || a.original - b.original);
    show(0);
  }
  pin.onclick = () => {
    const n = Number(choices.value);
    pinned = pinned ? undefined : rows[n];
    pin.setAttribute('aria-pressed', String(!!pinned));
    pin.textContent = pinned ? '고정 해제' : '현재 조합 고정';
    if (pinned) {
      get('#baseline-summary').textContent = indicators(pinned);
      showGrid(itemsFor(pinned), true);
      show(n + 1 < rows.length ? n + 1 : n - 1);
    } else compare(rows[n]);
  };
  button('#prev').onclick = () => show(Number(choices.value) - 1);
  button('#next').onclick = () => show(Number(choices.value) + 1);
  choices.onchange = () => show(Number(choices.value));
  range.onchange = () => show(Number(range.value));
  order.onchange = sort;
  sort();
}
