import { koreanDate } from '../../lib/status';
import { parseCatalog, CatalogError, type Offering, type Catalog } from '../../lib/timetable/catalog';
import { createSearch, type Match } from '../../lib/timetable/search';
import { button, get, input, node, select } from './dom';
import { creditRange, describe, normalize, type Subject } from './model';

const pageSize = 6;
const demo: Catalog = {
  term: '가상 학기', date: '2026-12-27', source: 'INHA OSS 연습용 · 실제 개설 강의 아님',
  courses: [
    { code:'LAB101', name:'자료구조', creditUnits:6, sections:[
      { name:'001', listings:[{departments:['컴퓨터공학과'],categories:['전공필수']}], sessions:[{kind:'fixed',day:1,start:2,end:3},{kind:'fixed',day:3,start:2,end:3}] },
      { name:'002', listings:[{departments:['컴퓨터공학과'],categories:['전공선택']}], sessions:[{kind:'fixed',day:2,start:4,end:6}] },
    ] },
    { code:'LAB201', name:'데이터 시각화', creditUnits:6, sections:[
      { name:'001', listings:[{departments:['디자인학과'],categories:['전공필수']}], sessions:[{kind:'fixed',day:1,start:3,end:5}] },
      { name:'002', listings:[{departments:['컴퓨터공학과'],categories:['전공선택']}], sessions:[{kind:'fixed',day:5,start:5,end:7}] },
    ] },
    { code:'LAB302', name:'오픈소스 실습', creditUnits:3, sections:[
      { name:'001', listings:[{departments:['소프트웨어학과'],categories:['교양선택']}], sessions:[{kind:'fixed',day:6,start:1,end:2},{kind:'async'}] },
    ] },
  ],
};

async function readFiles(files: FileList) {
  const list = Array.from(files);
  if (list.length > 6 || list.reduce((sum,f) => sum + f.size, 0) > 8 * 1024 * 1024) {
    throw new CatalogError('한 번에 6개, 합계 8 MiB까지 열 수 있습니다.');
  }
  const decoder = new TextDecoder('utf-8', {fatal:true});
  const contents = [];
  for (const file of list) contents.push({name:file.name, text:decoder.decode(await file.arrayBuffer())});
  return contents;
}

export function setupCatalog(current: () => Subject[], add: (course: Offering, selected: Set<string>, term: string) => void) {
  const panel = get<HTMLDetailsElement>('#catalog');
  const dialog = get<HTMLDialogElement>('#importer');
  const form = get<HTMLFormElement>('#load-catalog');
  const terms = select('#terms');
  const category = select('#category');
  const query = input('#query'), dept = input('#department');
  const list = get('#offerings');
  const message = get('#selection');
  const catalogs = new Map<string, Catalog>();
  let search: ReturnType<typeof createSearch> | undefined;
  let matches: Match[] = [];
  let offset = 0;
  let version = 0;

  function refresh() {
    const subjects = current();
    const term = subjects.find(c => c.term)?.term;
    const locked = !!term && catalogs.size > 0;
    terms.disabled = button('#open-import').disabled = locked;
    button('#try-search').disabled = locked || (!!term && term !== demo.term);
    get('#locked').hidden = !locked;
    message.textContent = '';
    for (const row of list.children) {
      const code = row.getAttribute('data-code');
      const selected = subjects.some(c => c.code === code);
      const title = row.getAttribute('data-title');
      const duplicate = subjects.some(c => !c.code && normalize(c.name) === title);
      const action = button('button', row);
      action.disabled = selected || duplicate || subjects.length >= 64;
      action.textContent = selected ? '추가됨' : duplicate ? '직접 입력됨' : subjects.length >= 64 ? '64과목 제한' : '추가';
      select('select',row).disabled = action.disabled;
    }
  }
  function display() {
    list.replaceChildren();
    const end = Math.min(offset + pageSize, matches.length);
    get('#found').textContent = matches.length ? `${matches.length}과목 중 ${offset + 1}–${end}번째` : '검색 결과가 없습니다. 검색어나 이수 구분을 바꿔 보세요.';
    get('#browse-pages').hidden = matches.length <= pageSize;
    button('#back-page').disabled = offset === 0;
    button('#forward-page').disabled = end === matches.length;
    for (let i = offset; i < end; i++) {
      const {course,sections} = matches[i];
      const row = node('li');
      row.dataset.code = course.code;
      row.dataset.title = normalize(course.name);
      const summary = node('div');
      const tags = new Set<string>();
      for (const section of sections) for (const listing of section.listings) {
        for (const name of listing.departments) tags.add(name);
        for (const name of listing.categories) tags.add(name);
      }
      summary.append(node('strong', `${course.name} · ${creditRange({creditUnits:course.creditUnits,sections}).label}`),
        node('p', [course.code,...tags].join(' · ')));
      const choice = node('select');
      choice.setAttribute('aria-label', `${course.code} 분반 선택`);
      if (sections.length > 1) choice.add(new Option(`검색된 ${sections.length}개 분반 비교`, ''));
      for (const section of sections) {
        const credits = (section.creditUnits ?? course.creditUnits) / 2;
        const categories = new Set(section.listings.flatMap(l => l.categories));
        choice.add(new Option([`${section.name}분반`,...categories,`${credits}학점`,section.sessions.map(describe).join(' / ')].join(' · '),section.name));
      }
      const action = node('button');
      action.onclick = () => {
        add(course, new Set(choice.value ? [choice.value] : sections.map(s => s.name)), terms.value);
        message.textContent = `${course.name} 과목을 추가했습니다. 내 과목에서 분반을 조정하세요.`;
      };
      row.append(summary,choice,action);
      list.append(row);
    }
    refresh();
  }
  function filter() {
    matches = search!(query.value, dept.value, category.value);
    offset = 0;
    display();
  }
  function clear() {
    query.value = dept.value = category.value = '';
    filter();
    query.focus();
  }
  function activate(catalog: Catalog) {
    if (!catalogs.has(catalog.term)) terms.add(new Option(catalog.term, catalog.term));
    catalogs.set(catalog.term, catalog);
    terms.value = catalog.term;
    search = createSearch(catalog.courses);
    const labels = new Set<string>();
    for (const course of catalog.courses) for (const section of course.sections) {
      for (const listing of section.listings) for (const name of listing.categories) labels.add(name);
    }
    category.replaceChildren(new Option(labels.size ? '전체' : '구분 정보 없음',''));
    for (const name of [...labels].sort((a,b) => a.localeCompare(b,'ko'))) category.add(new Option(name,name));
    category.disabled = !labels.size;
    get('#term-label').textContent = `${catalog.term} · ${catalog.courses.length}과목 · ${catalog.date} 기준`;
    get('#source').textContent = `${catalog.source} · ${catalog.term} · 기준일 ${catalog.date}`;
    get('#browser').hidden = false;
    get('#term-box').hidden = catalogs.size < 2;
    clear();
  }
  terms.onchange = () => activate(catalogs.get(terms.value)!);
  button('#try-search').onclick = () => activate(demo);
  button('#open-import').onclick = () => dialog.showModal();
  button('#close-import').onclick = () => dialog.close();
  dialog.onclose = () => {
    version++;
    form.reset();
    get('#load-error').textContent = '';
    button('#read-files').disabled = false;
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const ticket = ++version;
    const term = `${input('#year').value}학년도 ${select('#term').value}`;
    const meta = { term, source:input('#publisher').value, date:input('#as-of').value };
    button('#read-files').disabled = true;
    get('#load-error').textContent = '파일을 확인하고 있습니다.';
    try {
      const files = await readFiles(input('#files').files!);
      if (ticket !== version || !dialog.open) return;
      const catalog = parseCatalog(files, meta, koreanDate());
      const restored = current().find(c => c.term)?.term;
      if (restored && restored !== term) throw new CatalogError(`복원한 과목과 같은 ${restored} 자료만 추가할 수 있습니다.`);
      const previous = catalogs.get(term);
      if (previous && previous.date > catalog.date) throw new CatalogError('현재 학기 자료보다 오래된 파일입니다. 기존 목록을 유지합니다.');
      dialog.close();
      activate(catalog);
    } catch (error) {
      if (ticket !== version) return;
      if (!(error instanceof CatalogError || error instanceof SyntaxError || error instanceof TypeError || error instanceof DOMException)) throw error;
      get('#load-error').textContent = error instanceof CatalogError ? error.message : '파일을 열 수 없습니다. UTF-8 인코딩과 JSON 형식을 확인하세요.';
      button('#read-files').disabled = false;
    }
  };
  query.oninput = dept.oninput = filter;
  category.onchange = filter;
  button('#clear-query').onclick = clear;
  button('#forward-page').onclick = () => { offset += pageSize; display(); };
  button('#back-page').onclick = () => { offset -= pageSize; display(); };
  function reset() {
    version++;
    dialog.close();
    form.reset();
    panel.open = false;
    catalogs.clear();
    matches = [];
    search = undefined;
    query.value = dept.value = '';
    terms.replaceChildren();
    category.replaceChildren();
    list.replaceChildren();
    get('#found').textContent = get('#source').textContent = '';
    get('#term-box').hidden = get('#browser').hidden = true;
    get('#term-label').textContent = '내 기기에서 열기';
  }
  return {refresh,reset};
}
