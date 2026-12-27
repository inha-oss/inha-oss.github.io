import { weeklySchedule, CalendarError } from '../../lib/timetable/calendar';
import { serializeCalendar } from '../../lib/timetable/ical';
import { button, get, input, node } from './dom';
import { days, describe, type Choice } from './model';

const dialog = get<HTMLDialogElement>('#calendar-dialog');
const form = get<HTMLFormElement>('#calendar-form');
const file = get<HTMLAnchorElement>('#cal-file');
const preview = get('#cal-preview');
const list = get('#cal-events');
const rows = get('#cal-rows');
const error = get('#cal-alert');
let version = 0;

function invalidate() {
  version++;
  if (file.hasAttribute('href')) URL.revokeObjectURL(file.href);
  file.removeAttribute('href');
  preview.hidden = true;
  list.replaceChildren();
  get('#cal-period').textContent = error.textContent = '';
}
export function clearCalendar() {
  invalidate();
  dialog.close();
  form.reset();
  rows.replaceChildren();
  get('#cal-skipped').textContent = '';
  form.onsubmit = null;
}
form.oninput = invalidate;
dialog.onclose = () => { if (!dialog.open) clearCalendar(); };
button('#cal-close').onclick = () => dialog.close();

function timeField(parent: HTMLElement, label: string, minutes: number) {
  const control = node('input');
  control.type = 'time';
  control.required = true;
  if (minutes < 1440) control.value = `${String(Math.floor(minutes / 60)).padStart(2,'0')}:${minutes % 60 ? '30' : '00'}`;
  const field = node('label', label);
  field.append(control);
  parent.append(field);
  return control;
}
export function openCalendar(items: {label:string; section:Choice}[]) {
  clearCalendar();
  const fields: {title:string; day:number; start:HTMLInputElement; end:HTMLInputElement}[] = [];
  const skipped: string[] = [];
  for (const { label, section } of items) {
    for (const slot of section.sessions) {
      if (slot.kind !== 'fixed' || slot.online) {
        skipped.push(`${label} (${describe(slot)})`);
        continue;
      }
      const row = node('fieldset');
      row.append(node('legend', `${label} · ${describe(slot)}`));
      const start = timeField(row, '시작 시각', 540 + 30 * (slot.start - 1));
      const end = timeField(row, '종료 시각', 540 + 30 * slot.end);
      rows.append(row);
      fields.push({ title:label, day:slot.day, start, end });
    }
  }
  get('#cal-skipped').textContent = skipped.length ? `제외: ${skipped.join(' / ')}` : '';
  get('#cal-inputs').hidden = fields.length === 0;
  if (!fields.length) error.textContent = '저장할 대면 수업이 없습니다. 온라인·비동기·미정 수업은 제외합니다.';
  form.onsubmit = async e => {
    e.preventDefault();
    invalidate();
    const ticket = version;
    const from = input('#cal-start').value, through = input('#cal-end').value;
    const meetings = fields.map(({title, day, start, end}) => ({ title, day, start:start.value, end:end.value }));
    try {
      const { events, outside } = weeklySchedule(from, through, meetings);
      if (!events.length) throw new CalendarError('기간 안에 수업일이 없습니다. 날짜를 확인하세요.');
      if (!globalThis.crypto?.subtle) throw new CalendarError('보안 연결에서만 일정 파일을 만들 수 있습니다.');
      const contents = await serializeCalendar(events);
      if (ticket !== version || !dialog.open) return;
      get('#cal-period').textContent = `${from} ~ ${through} · 한국 시각 · 총 ${events.reduce((n,x) => n+x.count,0)}회`;
      if (outside.length) error.textContent = `기간 밖 수업 제외: ${outside.join(', ')}`;
      for (const event of events) {
        const weekday = days[new Date(event.first).getUTCDay()-1];
        const entry = node('li');
        const detail = node('div');
        detail.append(node('strong', event.title), node('p', `매주 ${weekday}요일 ${event.start}–${event.end} · ${event.count}회`),
          node('p', `${event.first} ~ ${event.last}`));
        entry.append(detail);
        list.append(entry);
      }
      file.href = URL.createObjectURL(new Blob([contents], {type:'text/calendar;charset=utf-8'}));
      preview.hidden = false;
      get('#cal-review').focus();
    } catch (cause) {
      if (ticket !== version) return;
      if (cause instanceof CalendarError) error.textContent = cause.message;
      else if (cause instanceof DOMException) error.textContent = '일정 파일을 만들지 못했습니다. 브라우저 설정을 확인하세요.';
      else throw cause;
    }
  };
  dialog.showModal();
}
