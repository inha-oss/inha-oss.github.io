import { koreanDate } from '../lib/status';
import { monthDays, shiftMonth } from '../lib/schedule';

interface Span { first: string; last: string }
const monthLabel = (month: string) => `${month.slice(0, 4)}년 ${Number(month.slice(5))}월`;

export function eventCalendar(root: HTMLElement, spans: Span[], onChange: () => void) {
  const heading = root.querySelector('h2')!;
  const body = root.querySelector('tbody')!;
  const jump = root.querySelector('select')!;
  const months = new Set<string>();
  for (const { first, last } of spans) {
    const end = last.slice(0, 7);
    for (let month = first.slice(0, 7); month <= end; month = shiftMonth(month, 1)) {
      months.add(month);
      if (month === end) break;
    }
  }
  const options = [...months].sort();
  for (const month of options) jump.add(new Option(monthLabel(month), month));
  let today = koreanDate();
  // Show the nearest upcoming event month, or the latest archive. The list starts unfiltered.
  const initial = options.find(month => month >= today.slice(0, 7)) ?? options.at(-1)!;
  let month = initial;
  let range = '';

  function markSelected() {
    for (const button of body.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.value === range));
    }
  }
  function draw() {
    const name = monthLabel(month);
    heading.textContent = name;
    root.querySelector('caption')!.textContent = `${name} 행사 일정`;
    body.replaceChildren();
    for (const week of monthDays(month)) {
      const row = body.insertRow();
      for (const date of week) {
        const cell = row.insertCell();
        if (!date) continue;
        if (date === today) cell.setAttribute('aria-current', 'date');
        const day = String(Number(date.slice(8)));
        const count = spans.reduce((n, span) => n + Number(span.first <= date && date <= span.last), 0);
        if (!count) {
          cell.textContent = day;
          continue;
        }
        const button = document.createElement('button');
        button.textContent = day;
        button.value = date;
        button.setAttribute('aria-label', `${name} ${day}일 행사 ${count}건`);
        button.setAttribute('aria-controls', 'post-list');
        button.addEventListener('click', () => {
          range = range === date ? '' : date;
          markSelected();
          onChange();
        });
        cell.append(button);
      }
    }
    markSelected();
  }
  function show(next: string) {
    month = range = next;
    draw();
    onChange();
  }
  jump.addEventListener('change', () => {
    if (jump.value) show(jump.value);
    jump.value = '';
  });
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-shift]')) {
    button.addEventListener('click', () => show(shiftMonth(month, Number(button.dataset.shift))));
  }
  root.querySelector('#this-month')!.addEventListener('click', () => show(koreanDate().slice(0, 7)));
  root.querySelector('#all-dates')!.addEventListener('click', () => {
    range = '';
    markSelected();
    onChange();
  });
  draw();
  root.hidden = false;
  return {
    range: () => range,
    reset() { month = initial; range = ''; draw(); },
    refresh() {
      const day = koreanDate();
      if (today === day) return;
      today = day;
      const active = body.querySelector<HTMLButtonElement>('button:focus')?.value;
      draw();
      if (active) body.querySelector<HTMLButtonElement>(`[value="${active}"]`)?.focus();
    },
  };
}
