import type { Result, Combination } from '../../lib/timetable/types';
import { days, describe, warning, type Choice, type Subject } from './model';
import { button, get, node, select } from './dom';

const order = select('#order');
const choices = select('#choices');
const range = select('#range');
const file = get<HTMLAnchorElement>('#file');
const text = get<HTMLTextAreaElement>('#text');
const pageSize = 20;
const number = (n: number) => n.toLocaleString('ko-KR');
interface Selected { label: string; section: Choice; subject: Subject; color: number }

function clearExport() {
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
  order.hidden = get('#results').hidden = get('#conflict').hidden = true;
  get('#initial').hidden = false;
  get('#status').textContent = message;
  get('#conflict').textContent = '';
  get('#position').textContent = '';
  for (const el of [choices, range, get('#grid'), get('#details')]) el.replaceChildren();
  order.onchange = range.onchange = choices.onchange = button('#prev').onclick = button('#next').onclick = null;
}

function showGrid(items: Selected[]) {
  const table = node('table');
  table.setAttribute('aria-label', '선택한 시간표 1~10교시');
  const head = table.createTHead().insertRow();
  for (const day of ['교시', ...days]) head.append(node('th', day));
  const body = table.createTBody();
  for (let i = 1; i <= 10; i++) {
    const row = body.insertRow();
    row.append(node('th', String(i)));
    for (let d = 0; d < 6; d++) row.insertCell();
  }
  const details = get('#details');
  details.replaceChildren();
  for (const [i, { section, subject, label, color }] of items.entries()) {
    const line = node('li');
    const key = node('b', String(i + 1));
    key.className = `tone-${color}`;
    const description = node('div');
    description.append(node('strong', `${label} · ${subject.creditUnits / 2}학점`), node('p', section.sessions.map(describe).join(' / ')));
    line.append(key, description);
    details.append(line);
    for (const slot of section.sessions) {
      if (slot.kind !== 'fixed') continue;
      for (let p = slot.start; p <= Math.min(slot.end, 10); p++) {
        const cell = body.rows[p - 1].cells[slot.day];
        cell.className = `tone-${color}`;
        cell.setAttribute('aria-label', label);
        cell.title = label;
        cell.textContent = String(i + 1);
      }
    }
  }
  get('#grid').replaceChildren(table);
}

export function present(result: Result, subjects: Subject[]) {
  const index = new Map<string, Selected>();
  subjects.forEach((subject, i) => subject.sections.forEach(section => {
    const label = subject.code ? `${subject.name} ${subject.code}-${section.name}` : `${subject.name} ${section.name}분반`;
    index.set(section.sectionKey, { subject, section, color: i % 4, label });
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
  function summarize(combo: Combination, original: number) {
    let credits = 0, mask = 0, periods = 0;
    for (const key of combo.sectionKeys) {
      const { subject, section } = index.get(key)!;
      credits += subject.creditUnits;
      for (const s of section.sessions) if (s.kind === 'fixed') {
        mask |= 1 << s.day;
        periods += s.end - s.start + 1;
      }
    }
    let days = 0;
    for (; mask; mask &= mask - 1) days++;
    return { combo, original, credits: credits / 2, days, periods };
  }
  const rows = combinations.map(summarize);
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
    const items = combo.sectionKeys.map(key => index.get(key)!);
    showGrid(items);
    const term = items.find(item => item.subject.term)?.subject.term;
    text.value = [`${term ? term + ' · ' : ''}${limitation ? '일부 결과 · ' + limitation + ' · ' : ''}${credits}학점`,
      ...items.map(({ label, subject, section }) => `${label} · ${subject.creditUnits / 2}학점 · ${section.sessions.map(describe).join(' / ')}`),
    ].join('\n');
    file.href = URL.createObjectURL(new Blob([text.value], { type: 'text/plain;charset=utf-8' }));
  }
  function sort() {
    const by = order.value as 'credits' | 'days' | 'periods' | 'original';
    rows.sort((a,b) => (by === 'credits' ? b.credits - a.credits : a[by] - b[by]) || a.original - b.original);
    show(0);
  }
  button('#prev').onclick = () => show(Number(choices.value) - 1);
  button('#next').onclick = () => show(Number(choices.value) + 1);
  choices.onchange = () => show(Number(choices.value));
  range.onchange = () => show(Number(range.value));
  order.onchange = sort;
  sort();
}
