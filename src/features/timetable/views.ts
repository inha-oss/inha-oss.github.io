import { days, describe, gridPeriods, warning, type Choice } from './model';
import { button, get, node, select } from './dom';

export interface Selected {label:string; section:Choice; ordinal:number; credits:number; term?:string}
export interface Snapshot {
  items: Selected[];
  credits: number;
  days: number;
  periods: number;
  summary: string;
}

export function summary(row: {credits:number;days:number;periods:number;unknown:boolean}, items: Selected[]) {
  const term = items.find(item => item.term)?.term;
  return `${term ? term + ' · ' : ''}${row.credits}학점 · 고정 ${row.days}일 · ${row.periods}교시${row.unknown ? ' · '+warning : ''}`;
}

export function showGrid(items: Selected[], target: 'current'|'baseline'|'saved') {
  const section = get('#'+target);
  const table = node('table');
  const title = {current:'현재',baseline:'기준',saved:'즐겨찾기'}[target];
  const last = gridPeriods(items);
  table.setAttribute('aria-label', `${title} 시간표 1~${last}교시`);
  const head = table.createTHead().insertRow();
  for (const day of ['교시', ...days]) {
    const header = node('th', day);
    header.scope = 'col';
    head.append(header);
  }
  const body = table.createTBody();
  for (let i = 1; i <= last; i++) {
    const row = body.insertRow();
    const period = node('th', String(i));
    period.scope = 'row';
    row.append(period);
    for (let d = 0; d < 6; d++) row.insertCell();
  }
  const details = get('ul',section);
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
      for (let p = slot.start; p <= Math.min(slot.end, last); p++) {
        const cell = body.rows[p - 1].cells[slot.day];
        cell.className = `tone-${color}`;
        cell.setAttribute('aria-label', `${label} · ${describe(slot)}`);
        cell.title = label;
        cell.textContent = String(ordinal + 1);
      }
    }
  }
  get('.week-grid',section).replaceChildren(table);
}

const switcher = get('#day-switch');
const agenda = get('#agenda');
const controls = switcher.querySelectorAll('button');
let day = 0;
export function showDay(items:Selected[]) {
  function choose(index:number) {
    day = index;
    controls.forEach((control,i) => control.setAttribute('aria-pressed',String(day===i)));
    agenda.hidden = !day;
    agenda.replaceChildren();
    if (!day) return;
    const fixed: {start:number;line:HTMLElement}[] = [];
    const flexible: HTMLElement[] = [];
    for (const item of items) for (const slot of item.section.sessions) {
      if (slot.kind === 'fixed' && slot.day !== day) continue;
      const line = node('li');
      const info = node('div');
      info.append(node('strong',describe(slot)),node('p',item.label));
      line.append(info);
      if (slot.kind === 'fixed') fixed.push({start:slot.start,line});
      else flexible.push(line);
    }
    const list = node('ul');
    for (const row of fixed.sort((a,b)=>a.start-b.start)) list.append(row.line);
    agenda.append(node('h3',`${days[day-1]}요일 · 고정 수업 ${fixed.length}개`),list);
    if (flexible.length) {
      const extra = node('ul');
      extra.append(...flexible);
      agenda.append(node('h3','요일 없는 수업'),extra);
    }
  }
  controls.forEach((control,i) => {control.onclick = () => choose(i);});
  choose(day);
}
export function clearDay() {
  day = 0;
  controls.forEach(control => {control.onclick = null;});
  agenda.hidden = true;
  agenda.replaceChildren();
}

// Only the selected sections, not the search index or the full set of results, survive a recalculation.
const saved: Snapshot[] = [];
const panel = get<HTMLDetailsElement>('#favorites');
const picker = select('#saved-picker');
const toggle = button('#favorite');
const compare = button('#compare-saved');
const status = get('#favorite-status');
let current: Snapshot | undefined;

export function sameEntry(a: Selected, b: Selected) {
  if (a.label !== b.label || a.term !== b.term || a.credits !== b.credits) return false;
  if (a.section === b.section) return true;
  const other = b.section.sessions;
  return a.section.sessions.length === other.length && a.section.sessions.every((slot,i) => {
    const next = other[i];
    if (slot.kind === 'fixed' && next.kind === 'fixed') {
      return slot.day === next.day && slot.start === next.start && slot.end === next.end && !!slot.online === !!next.online;
    }
    if (slot.kind === 'tbd' && next.kind === 'tbd') return slot.web === next.web && slot.zeroDay === next.zeroDay;
    return slot.kind === next.kind;
  });
}
function selectedIndex() {
  const active = current;
  return active ? saved.findIndex(s=>s.items.length === active.items.length && s.items.every(item=>active.items.some(entry=>sameEntry(item,entry)))) : -1;
}
function updateToggle() {
  const included = selectedIndex() >= 0;
  toggle.setAttribute('aria-pressed',String(included));
  toggle.textContent = included ? '즐겨찾기 해제' : '즐겨찾기 추가';
  compare.disabled = !current;
}
function preview() {
  const item = saved[picker.selectedIndex];
  if (item && panel.open) {
    get('#saved-summary').textContent = item.summary;
    showGrid(item.items,'saved');
  } else {
    get('#saved-summary').textContent = '';
    get('#saved-grid').replaceChildren();
    get('#saved-details').replaceChildren();
  }
}
function refresh(index:number) {
  panel.hidden = !saved.length;
  if (!saved.length) panel.open = false;
  get('#saved-count').textContent = String(saved.length);
  picker.replaceChildren();
  saved.forEach((s,i)=>picker.add(new Option(`${i+1}번 · ${s.credits}학점 · ${s.items.map(item=>item.label).join(', ')}`,String(i))));
  picker.selectedIndex = Math.min(index,saved.length-1);
  preview();
  updateToggle();
}
function remove(index:number) {
  saved.splice(index,1);
  refresh(index);
  status.textContent = `즐겨찾기에서 삭제했습니다. 남은 조합 ${saved.length}개`;
}
toggle.onclick = () => {
  const index = selectedIndex();
  if (index >= 0) return remove(index);
  if (saved.length >= 12) {
    status.textContent = '최대 12개까지 보관할 수 있습니다. 기존 조합을 먼저 삭제하세요.';
    return;
  }
  saved.push(current!);
  refresh(saved.length-1);
  status.textContent = `현재 조합을 즐겨찾기 ${saved.length}번에 추가했습니다.`;
};
button('#remove-saved').onclick = () => {
  remove(picker.selectedIndex);
  (saved.length ? picker : current ? toggle : button('#generate')).focus();
};
picker.onchange = preview;
panel.ontoggle = preview;
export function setCurrent(value?:Snapshot, pin?: (item:Snapshot)=>void) {
  current = value;
  status.textContent = '';
  compare.onclick = pin ? () => {
    pin(saved[picker.selectedIndex]);
    panel.open = false;
    get('#result-heading').focus();
  } : null;
  updateToggle();
}
export function resetFavorites() {
  saved.length = 0;
  refresh(0);
}
