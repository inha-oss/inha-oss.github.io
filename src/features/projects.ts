import { koreanDate } from '../lib/status';

const cards = document.querySelectorAll<HTMLElement>('[data-review]');

function enableSearch(container: HTMLElement) {
  const filters = container.querySelector<HTMLElement>('.filters')!;
  const search = container.querySelector<HTMLElement>('.search')!;
  const input = search.querySelector('input')!;
  const count = search.querySelector('[role="status"]')!;
  const empty = container.querySelector<HTMLElement>('.empty')!;
  const all = filters.querySelector('button')!;
  const stack = container.querySelector<HTMLSelectElement>('#stack')!;
  const level = container.querySelector<HTMLSelectElement>('#level')!;
  const field = container.querySelector<HTMLSelectElement>('#field')!;
  const entries = Array.from(cards, card => {
    const traits = card.querySelector<HTMLElement>('.traits')!.dataset;
    return {
      card, stack: traits.stack!.split('|'), level: traits.level, field: traits.field,
      text: `${card.querySelector('h3')!.textContent} ${card.querySelector('.description')!.textContent} ${traits.stack}`.normalize().toLowerCase(),
    };
  });
  let selected = all;
  function update() {
    const query = input.value.trim().normalize().toLowerCase();
    const group = selected.dataset.filter;
    let visible = 0;
    for (const entry of entries) {
      entry.card.hidden = (group !== 'all' && entry.card.dataset.group !== group) ||
        (stack.value !== '' && !entry.stack.includes(stack.value)) ||
        (level.value !== '' && level.value !== entry.level) ||
        (field.value !== '' && field.value !== entry.field) || !entry.text.includes(query);
      if (!entry.card.hidden) visible++;
    }
    count.textContent = `${selected.textContent} · 프로젝트 ${visible}개`;
    empty.hidden = visible !== 0;
  }
  function select(button: HTMLButtonElement) {
    selected.setAttribute('aria-pressed', 'false');
    selected = button;
    selected.setAttribute('aria-pressed', 'true');
    update();
  }
  for (const button of filters.querySelectorAll('button')) {
    button.addEventListener('click', () => select(button));
  }
  input.addEventListener('input', update);
  for (const control of [stack, level, field]) control.addEventListener('change', update);
  function reset() {
    input.value = stack.value = level.value = field.value = '';
    select(all);
    input.focus();
  }
  empty.querySelector('button')!.addEventListener('click', reset);
  container.querySelector('#reset-projects')!.addEventListener('click', reset);
  search.inert = filters.inert = false;
  return update;
}

const catalog = document.querySelector<HTMLElement>('#projects');
const filter = catalog && enableSearch(catalog);
let timer: number;
function refresh() {
  window.clearTimeout(timer);
  const today = koreanDate();
  for (const card of cards) {
    // A client may retire an action, never restore one hidden by the build.
    if (card.hasAttribute('data-expired') || card.dataset.review! >= today) continue;
    card.dataset.expired = '';
    card.dataset.group = card.dataset.expiredGroup;
    card.querySelector('.card-head span')!.textContent = card.dataset.expiredLabel!;
    card.querySelector<HTMLElement>('.stale')!.hidden = false;
    const help = card.querySelector<HTMLElement>('[data-help]');
    if (help) help.hidden = false;
    card.querySelector('[data-service]')?.remove();
  }
  filter?.();
  const midnight = Date.parse(`${today}T00:00:00+09:00`) + 86_400_000;
  timer = window.setTimeout(refresh, midnight - Date.now());
}
refresh();
window.addEventListener('pageshow', refresh);
window.addEventListener('focus', refresh);
