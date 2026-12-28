import Solver from './solver.worker?worker&inline';
import { creditUnits } from '../../lib/timetable/validate';
import { Runner } from './runner';
import { edit } from './editor';
import { creditRange, examples, forWorker, normalize, describe, subjectName, type Subject } from './model';
import { setupCatalog } from './catalog';
import { button, get, input, node, select } from './dom';
import { clearResults, present } from './results';
import { resetFavorites } from './views';
import { exclude, setupBlocks } from './blocks';
import { setupBackup } from './transfer';
import { setupRange } from './credits';

const runner = new Runner(() => new Solver());
const courses = get('#courses');
const find = input('#find');
const min = input('#min'), max = input('#max');
const add = button('#add'), sample = button('#examples');
const generate = button('#generate'), cancel = button('#cancel');
let subjects: Subject[] = [];
let serial = 0;
const catalog = setupCatalog(() => subjects, (course, selected, term) => {
  discard();
  const courseKey = String(++serial);
  subjects.push({
    courseKey, term, code: course.code, name: course.name, creditUnits: course.creditUnits, required:true,
    sections:course.sections.map(({name,creditUnits,sessions},i) => ({
      name, creditUnits, sessions, sectionKey:`${courseKey}-${i}`, enabled:selected.has(name),
    })),
  });
  find.value = '';
  render();
});

function busy(state: boolean) {
  generate.hidden = state;
  cancel.hidden = !state;
}
function discard(message = '') {
  runner.cancel();
  busy(false);
  clearResults(message);
}
function filter() {
  const query = normalize(find.value);
  let shown = 0;
  subjects.forEach((subject, i) => {
    const hit = normalize(subjectName(subject)).includes(query) || subject.sections.some(s => normalize(s.name).includes(query));
    (courses.children[i] as HTMLElement).hidden = !hit;
    if (hit) shown++;
  });
  get('#matches').textContent = query ? `검색 결과 ${shown}개 · 숨은 과목도 계산에 포함됩니다.` : '';
}
function checkbox(label: string, checked: boolean, change: (on: boolean) => void) {
  const wrap = node('label');
  const box = node('input');
  box.type = 'checkbox';
  box.checked = checked;
  box.onchange = () => { discard(); change(box.checked); };
  wrap.className = 'check';
  wrap.append(box, label);
  return wrap;
}
function openEditor(i: number) {
  discard();
  edit(subjects, subjects[i]?.courseKey ?? String(++serial), subject => {
    subjects[i] = subject;
    find.value = '';
    render();
    button('button', courses.children[i]).focus();
  });
}
function render() {
  courses.replaceChildren();
  get('#count').textContent = String(subjects.length);
  sample.hidden = subjects.length > 0;
  catalog.refresh();
  add.disabled = subjects.length >= 64;
  if (!subjects.length) {
    courses.append(node('p', '과목을 추가하거나 가상 예시로 시작해 보세요.'));
    get('#sample-note').hidden = true;
  }
  subjects.forEach((subject, i) => {
    const panel = node('fieldset');
    const head = node('div');
    head.className = 'line';
    const title = node('strong', `${subjectName(subject)} · ${creditRange(subject).label}`);
    title.id = `course-${subject.courseKey}`;
    panel.setAttribute('aria-labelledby', title.id);
    const modify = node('button', '수정'), remove = node('button', '삭제');
    modify.onclick = () => openEditor(i);
    remove.onclick = () => { discard(); subjects.splice(i, 1); render(); add.focus(); };
    head.append(title, modify, remove);
    panel.append(head, checkbox('필수', subject.required, required => { subject.required = required; }));
    for (const section of subject.sections) {
      const label = `${section.name}분반 · ${(section.creditUnits ?? subject.creditUnits) / 2}학점 · ${section.sessions.map(describe).join(' / ')}`;
      panel.append(checkbox(label, section.enabled, enabled => { section.enabled = enabled; }));
    }
    courses.append(panel);
  });
  filter();
}
find.oninput = filter;
min.oninput = max.oninput = () => discard();
add.onclick = () => openEditor(subjects.length);
sample.onclick = () => {
  discard();
  subjects = examples();
  serial = subjects.length;
  find.value = '';
  get('#sample-note').hidden = false;
  render();
  generate.focus();
};
cancel.onclick = () => { discard('계산을 취소했습니다. 입력한 과목은 그대로입니다.'); generate.focus(); };
const blocks = setupBlocks(() => discard());
const clearBackup = setupBackup(() => ({
  subjects, minUnits:creditUnits(min.value), maxUnits:creditUnits(max.value),
  blocks:blocks.current(), order:select('#order').value, sample:!get('#sample-note').hidden,
}), plan => {
  reset();
  subjects = plan.subjects;
  serial = subjects.length;
  min.value = String(plan.minUnits / 2);
  max.value = String(plan.maxUnits / 2);
  blocks.set(plan.blocks);
  select('#order').value = plan.order;
  get('#sample-note').hidden = !plan.sample;
  render();
  get('#status').textContent = '백업으로 교체하고 즐겨찾기를 비웠습니다. 과목과 조건을 확인하고 시간표를 다시 생성하세요.';
});
function reset() {
  discard();
  subjects = [];
  serial = 0;
  catalog.reset();
  clearBackup();
  resetFavorites();
  blocks.set([]);
  min.value = '0';
  max.value = '21';
  find.value = '';
  select('#order').selectedIndex = 0;
  render();
}
button('#reset').onclick = () => { reset(); forgetRange(); add.focus(); };
button('#print').onclick = () => window.print();
window.addEventListener('pagehide', () => {
  get<HTMLDialogElement>('#editor').close();
  reset();
});
function reject(message: string, control: HTMLElement) {
  discard(message);
  control.focus();
}
generate.onclick = () => {
  if (!subjects.length) return reject('먼저 과목을 추가하세요.', add);
  const minUnits = creditUnits(min.value), maxUnits = creditUnits(max.value);
  if (!Number.isSafeInteger(minUnits)) return reject('최소 학점을 0 이상의 0.5 단위로 입력하세요.', min);
  if (!Number.isSafeInteger(maxUnits)) return reject('최대 학점을 0 이상의 0.5 단위로 입력하세요.', max);
  if (minUnits > maxUnits) return reject('최대 학점은 최소 학점 이상이어야 합니다.', max);
  const list = subjects.map(forWorker);
  const empty = list.findIndex(c => !c.sections.length);
  if (empty >= 0) {
    find.value = '';
    filter();
    return reject(`${subjects[empty].name}에서 분반을 하나 이상 선택하세요.`, courses.children[empty].querySelectorAll('input')[1]);
  }
  const available = exclude(list, blocks.current());
  const blocked = available.find(c => !c.sections.length);
  if (blocked || !available.length) {
    const course = subjects.find(s => s.courseKey === blocked?.courseKey);
    get<HTMLDetailsElement>('#exclusions').open = true;
    return reject(`${course ? subjectName(course) + ' 필수 과목의' : '선택한'} 모든 분반이 제외 시간과 겹칩니다.`, button('#block-add'));
  }
  clearResults('조합을 계산하고 있습니다.');
  busy(true);
  cancel.focus();
  runner.start({ courses: available, minUnits, maxUnits }, reply => {
    busy(false);
    if (reply.type === 'error') {
      clearResults(reply.code === 'invalid' ? '입력한 분반과 학점을 확인해 주세요.' : '계산을 시작할 수 없습니다. Web Worker를 허용하는 브라우저에서 다시 시도하세요.');
    } else present(reply, subjects);
    get('#result-heading').focus();
  });
};
reset();
const forgetRange = setupRange(min, max, input('#remember-range'), get('#range-status'), discard);
get('#desk').hidden = false;
get('#unavailable').hidden = true;
