import { overlaps } from '../../lib/timetable/solve';
import type { Course, Fixed } from '../../lib/timetable/types';
import { days, describe } from './model';
import { button, get, input, node, select } from './dom';

export const wholeDay = Number.MAX_SAFE_INTEGER;
export const maxBlocks = 64;
export function blockedTime(slot: Fixed) {
  return slot.start === 1 && slot.end === wholeDay ? `${days[slot.day - 1]} 하루 종일` : describe(slot);
}

// Filter before the worker enumerates or truncates results. An optional course can drop out entirely.
export function exclude(courses: Course[], blocks: Fixed[]) {
  if (!blocks.length) return courses;
  return courses.filter(course => {
    course.sections = course.sections.filter(s => !s.sessions.some(slot => blocks.some(block => overlaps(slot, block))));
    return course.required || course.sections.length;
  });
}

export function setupBlocks(changed: () => void) {
  const list = get('#blocks');
  const day = select('#block-day');
  const start = input('#block-start'), end = input('#block-end');
  const all = input('#block-all');
  const add = button('#block-add');
  const error = get('#block-error');
  const panel = get<HTMLDetailsElement>('#exclusions');
  let values: Fixed[] = [];
  function render() {
    list.replaceChildren();
    error.textContent = '';
    get('#block-count').textContent = values.length ? `${values.length}개 적용` : '선택 사항';
    for (const [i, slot] of values.entries()) {
      const item = node('li');
      const label = blockedTime(slot);
      const remove = node('button', '삭제');
      remove.setAttribute('aria-label', `${label} 제외 삭제`);
      remove.onclick = () => {
        values.splice(i,1);
        render();
        changed();
        add.focus();
      };
      item.append(node('span',label),remove);
      list.append(item);
    }
  }
  function toggle() {
    start.disabled = end.disabled = all.checked;
    error.textContent = '';
  }
  all.onchange = toggle;
  add.onclick = () => {
    const slot: Fixed = { kind:'fixed', day:day.selectedIndex+1,
      start:all.checked ? 1 : start.valueAsNumber, end:all.checked ? wholeDay : end.valueAsNumber };
    if (!Number.isSafeInteger(slot.start) || !Number.isSafeInteger(slot.end) || slot.start < 1 || slot.start > slot.end) {
      error.textContent = '제외 시작과 끝은 1 이상 정수이며 끝이 시작보다 빠를 수 없습니다.';
      return;
    }
    if (values.some(v => overlaps(v,slot))) {
      error.textContent = '이미 제외한 시간과 겹칩니다. 기존 조건을 삭제한 뒤 다시 추가하세요.';
      return;
    }
    if (values.length === maxBlocks) {
      error.textContent = `최대 ${maxBlocks}개까지 추가할 수 있습니다.`;
      return;
    }
    values.push(slot);
    render();
    changed();
  };
  function set(blocks: Fixed[]) {
    values = blocks;
    day.selectedIndex = 0;
    start.value = end.value = '1';
    all.checked = false;
    panel.open = values.length > 0;
    toggle();
    render();
  }
  return { set, current: () => values };
}
