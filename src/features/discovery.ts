import { matchesUpdate, queryTerms } from '../lib/discovery';
import { eventCalendar } from './eventCalendar';

export function discovery(controls: HTMLElement) {
  const search = controls.querySelector('input')!;
  const publisher = controls.querySelector('select');
  const filters = controls.querySelectorAll<HTMLButtonElement>('.filters button');
  const result = controls.querySelector<HTMLElement>('[role="status"]')!;
  const empty = document.querySelector<HTMLElement>('#no-matches')!;
  const items = Array.from(document.querySelectorAll<HTMLElement>('#post-list li'), row => ({
    row, badge: row.querySelector('strong')!, index: row.dataset.index!, publisher: row.dataset.publisher!,
    first: row.dataset.first!, last: row.dataset.last!,
  }));
  const calendar = document.querySelector<HTMLElement>('#event-calendar');
  const dates = calendar ? eventCalendar(calendar, items, render) : null;
  let filter = filters[0];
  function render() {
    const terms = queryTerms(search.value);
    const range = dates?.range() ?? '';
    let count = 0;
    for (const item of items) {
      item.row.hidden = !!(
        (filter !== filters[0] && item.badge.textContent!.trim() !== filter.textContent) ||
        (publisher?.value && publisher.value !== item.publisher) ||
        (range && (item.first.slice(0, range.length) > range || item.last.slice(0, range.length) < range)) ||
        !matchesUpdate(item.index, terms)
      );
      if (!item.row.hidden) count++;
    }
    empty.hidden = count > 0;
    const summary = `${range || (dates ? '전체 기간' : '검색 결과')} · ${count}건`;
    if (result.textContent !== summary) result.textContent = summary;
  }
  function choose(button: HTMLButtonElement) {
    filter.setAttribute('aria-pressed', 'false');
    filter = button;
    filter.setAttribute('aria-pressed', 'true');
    render();
  }
  for (const button of filters) button.addEventListener('click', () => choose(button));
  search.addEventListener('input', render);
  publisher?.addEventListener('change', render);
  controls.querySelector('#clear-search')!.addEventListener('click', () => {
    search.value = '';
    if (publisher) publisher.value = '';
    dates?.reset();
    choose(filters[0]);
    search.focus();
  });
  controls.hidden = false;
  return () => {
    dates?.refresh();
    render();
  };
}
