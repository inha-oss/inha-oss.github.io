import { creditUnits } from '../../lib/timetable/validate';
import { overlaps } from '../../lib/timetable/solve';
import { creditRange, days, normalize, type Choice, type Slot, type Subject } from './model';
import { button, clone, get, input, select } from './dom';

const editor = get<HTMLDialogElement>('#editor');
const form = get<HTMLFormElement>('#edit');
const sections = get('#sections');
const title = input('#title');
const credits = input('#credits');
const error = get('#edit-error');

function addTime(container: HTMLElement, slot?: Slot) {
  const row = clone('#session-template');
  const kind = select('.kind', row);
  if (slot?.kind === 'tbd' && slot.zeroDay !== undefined) {
    kind.add(new Option(`${days[slot.zeroDay - 1]}0 · 미정`, `zero:${slot.zeroDay}`, false, true));
  } else if (slot?.kind === 'tbd' && slot.web !== undefined) {
    kind.add(new Option(`셀${slot.web} · 미정`, `셀${slot.web}`, false, true));
  } else if (slot) kind.value = slot.online ? 'online' : slot.kind;
  if (slot?.kind === 'fixed') {
    select('.day', row).selectedIndex = slot.day - 1;
    input('.start', row).valueAsNumber = slot.start;
    input('.end', row).valueAsNumber = slot.end;
  }
  function toggle() {
    const hidden = kind.value !== 'fixed' && kind.value !== 'online';
    get('.fixed', row).hidden = hidden;
    for (const field of row.querySelectorAll<HTMLInputElement>('.fixed input')) field.disabled = hidden;
  }
  kind.onchange = toggle;
  toggle();
  button('.remove-time', row).onclick = () => {
    row.remove();
    if (container.childElementCount === 1) button('.remove-time', container).disabled = true;
    select('.kind', container).focus();
  };
  if (container.childElementCount === 1) button('.remove-time', container).disabled = false;
  button('.remove-time', row).disabled = !container.childElementCount;
  container.append(row);
  return kind;
}
function addSection(choice?: Choice) {
  const row = clone('#section-template');
  const name = input('.section-name', row);
  name.value = choice?.name ?? String(sections.childElementCount + 1).padStart(2, '0');
  input('.section-units', row).value = choice?.creditUnits === undefined ? '' : String(choice.creditUnits / 2);
  const times = get('.sessions', row);
  if (choice) choice.sessions.forEach(s => addTime(times, s));
  else addTime(times);
  button('.more-time', row).onclick = () => addTime(times).focus();
  button('.remove-section', row).onclick = () => {
    row.remove();
    if (sections.childElementCount === 1) button('.remove-section', sections).disabled = true;
    input('.section-name', sections).focus();
  };
  if (sections.childElementCount === 1) button('.remove-section', sections).disabled = false;
  button('.remove-section', row).disabled = !sections.childElementCount;
  sections.append(row);
  return name;
}
function issue(message: string, field: HTMLElement) {
  error.textContent = message;
  field.focus();
}
button('#more').onclick = () => addSection().focus();
button('#close').onclick = () => editor.close();
editor.onclose = () => {
  form.onsubmit = null;
  form.reset();
  sections.replaceChildren();
  error.textContent = '';
};

export function edit(all: Subject[], courseKey: string, save: (subject: Subject) => void) {
  const original = all.find(c => c.courseKey === courseKey);
  get('#edit-title').textContent = original ? '과목 수정' : '과목 추가';
  title.value = original?.name ?? '';
  credits.value = original ? String(original.creditUnits / 2) : '3';
  input('#required').checked = original?.required ?? true;
  if (original) original.sections.forEach(addSection);
  else addSection();
  form.onsubmit = e => {
    e.preventDefault();
    const name = title.value.trim();
    if (!name) return issue('과목명을 입력하세요.', title);
    if (all.some(c => c !== original && (!c.code || !original?.code) && normalize(c.name) === normalize(name))) {
      return issue('이미 있는 과목입니다. 기존 과목을 수정해 분반을 추가하세요.', title);
    }
    const units = creditUnits(credits.value);
    if (!Number.isSafeInteger(units)) {
      return issue('0 이상의 학점을 0.5 단위로, 안전한 숫자 범위 안에서 입력하세요.', credits);
    }
    const choices: Choice[] = [];
    for (const row of sections.children) {
      const field = input('.section-name', row);
      const label = field.value.trim();
      if (!label || choices.some(c => normalize(c.name) === normalize(label))) return issue('서로 다른 분반명을 입력하세요.', field);
      const override = input('.section-units', row);
      const value = override.value.trim() ? creditUnits(override.value) : undefined;
      if (value !== undefined && !Number.isSafeInteger(value)) {
        return issue('분반 학점은 비워 두거나 0 이상, 0.5 단위로 입력하세요.', override);
      }
      const sessions: Slot[] = [];
      for (const time of row.querySelectorAll('.slot')) {
        const kind = select('.kind', time).value;
        if (kind.startsWith('zero:')) {
          sessions.push({kind:'tbd', zeroDay:Number(kind.slice(5))});
          continue;
        }
        if (kind.startsWith('셀')) {
          sessions.push({kind:'tbd', web:Number(kind.slice(1))});
          continue;
        }
        if (kind === 'async' || kind === 'tbd') {
          sessions.push({ kind });
          continue;
        }
        const start = input('.start', time).valueAsNumber;
        const end = input('.end', time).valueAsNumber;
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end) {
          return issue('끝 교시는 시작 교시 이상인 정수여야 합니다.', input('.end', time));
        }
        const slot: Slot = { kind: 'fixed', day: select('.day', time).selectedIndex + 1, start, end, online: kind === 'online' };
        if (sessions.some(other => overlaps(slot, other))) return issue('같은 분반 안에서 교시가 겹칩니다.', input('.start', time));
        sessions.push(slot);
      }
      const enabled = original?.sections.find(c => c.name === label)?.enabled ?? true;
      choices.push({ name: label, enabled, sectionKey: `${courseKey}-${choices.length}`, sessions, creditUnits:value });
    }
    const maximum = creditRange({creditUnits:units, sections:choices}).max;
    if (!Number.isSafeInteger(all.reduce((sum,c) => c === original ? sum : sum + creditRange(c).max, maximum))) {
      return issue('선택 가능한 총 학점이 안전한 숫자 범위를 넘습니다.', credits);
    }
    if (!choices.some(s => s.enabled)) choices[0].enabled = true;
    editor.close();
    save({ name, creditUnits: units, courseKey, required: input('#required').checked, sections: choices,
      code:original?.code, term:original?.term });
  };
  editor.showModal();
}
