import { eventPhase } from '../lib/schedule';
import { discovery } from './discovery';
import { koreanDate } from '../lib/status';

const controls = document.querySelector<HTMLElement>('#discovery');
const filter = controls && discovery(controls);
const calendar = document.querySelector('#event-calendar');

const phases = Array.from(document.querySelectorAll<HTMLElement>('[data-phase]'), node => ({
  node, start: Date.parse(node.dataset.start!), end: Date.parse(node.dataset.end!),
  cancelled: node.hasAttribute('data-cancelled'),
}));
const reviews = Array.from(document.querySelectorAll<HTMLElement>('[data-review], [data-export]'), node => ({
  node, download: node.hasAttribute('data-export'),
  deadline: Date.parse(`${node.dataset.review ?? node.dataset.export}T00:00:00+09:00`) + 86_400_000,
}));
let timer: number | undefined;
function refresh() {
  window.clearTimeout(timer);
  const now = Date.now();
  let next = calendar ? Date.parse(`${koreanDate(new Date(now))}T00:00:00+09:00`) + 86_400_000 : Infinity;
  for (const { node, start, end, cancelled } of phases) {
    const phase = eventPhase(start, end, cancelled, now);
    if (node.textContent !== phase.label) node.textContent = phase.label;
    next = Math.min(next, phase.next);
  }
  for (const { node, deadline, download } of reviews) {
    node.hidden = download ? now >= deadline : now < deadline;
    if (now < deadline) next = Math.min(next, deadline);
  }
  filter?.();
  // Long intervals otherwise overflow the browser's signed 32-bit timeout.
  if (Number.isFinite(next)) timer = window.setTimeout(refresh, Math.min(next - now, 2_147_483_647));
}
refresh();
window.addEventListener('pageshow', refresh);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
