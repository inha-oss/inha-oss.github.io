import { creditUnits } from '../../lib/timetable/validate';
import { button, get } from './dom';

const key = 'inha-oss:planner:credit-range:v1';
const previousKey = 'inha-sugang:credits';

export function decodeRange(raw: string | null): [number, number] | null {
  if (!raw) return null;
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(value) || value.length !== 2) return null;
  const [a, b] = value;
  return Number.isSafeInteger(a) && Number.isSafeInteger(b) && a >= 0 && a <= b ? [a, b] : null;
}

function previousRange(): [number, number] | null {
  const raw = localStorage.getItem(previousKey);
  if (!raw) return null;
  let value;
  try { value = JSON.parse(raw); } catch { return null; }
  if (!Number.isSafeInteger(value?.min) || !Number.isSafeInteger(value.max) ||
      value.min < 0 || value.max < 1 || value.min > value.max || !Number.isSafeInteger(value.max * 2)) return null;
  return [value.min, value.max];
}

export function setupRange(min: HTMLInputElement, max: HTMLInputElement, opt: HTMLInputElement, status: HTMLElement, discard: () => void) {
  const previous = get('#previous-range');
  const usePrevious = button('#use-previous');
  function offerPrevious() {
    previous.hidden = true;
    try {
      const range = previousRange();
      if (!range) return;
      previous.hidden = false;
      usePrevious.hidden = opt.checked;
      usePrevious.textContent = `이전 범위 불러오기 (${range[0]}~${range[1]}학점)`;
    } catch {
      status.textContent = '브라우저 저장소를 읽을 수 없습니다. 이 탭에서만 사용하세요.';
    }
  }
  usePrevious.onclick = () => {
    let range;
    try { range = previousRange(); }
    catch {
      status.textContent = '이전 범위를 읽을 수 없습니다.';
      return;
    }
    if (!range) return offerPrevious();
    discard();
    min.value = String(range[0]);
    max.value = String(range[1]);
    status.textContent = '이전 범위를 이번 탭에만 불러왔습니다. 저장하려면 학점 범위 기억을 선택하세요.';
  };
  button('#clear-previous').onclick = () => {
    try {
      localStorage.removeItem(previousKey);
      previous.hidden = true;
      status.textContent = '예전 생성기에 저장한 학점 범위만 지웠습니다.';
      opt.focus();
    } catch {
      status.textContent = '이전 범위를 지울 수 없습니다. 브라우저 설정을 확인하세요.';
    }
  };
  function restore() {
    opt.checked = false;
    status.textContent = '';
    try {
      const range = decodeRange(localStorage.getItem(key));
      if (!range) return;
      min.value = String(range[0] / 2);
      max.value = String(range[1] / 2);
      opt.checked = true;
      status.textContent = '저장해 둔 학점 범위를 불러왔습니다.';
    } catch {
      status.textContent = '브라우저 저장소를 읽을 수 없습니다. 이 탭에서만 사용하세요.';
    } finally {
      offerPrevious();
    }
  }
  function clear() {
    opt.checked = false;
    usePrevious.hidden = false;
    try {
      localStorage.removeItem(key);
      status.textContent = '이 기기에 저장한 학점 범위를 지웠습니다.';
    } catch {
      status.textContent = '삭제를 확인할 수 없습니다. 브라우저 설정에서 사이트 데이터를 지워 주세요.';
    }
  }
  function save() {
    if (!opt.checked) return;
    const a = creditUnits(min.value), b = creditUnits(max.value);
    if (!(a <= b)) {
      status.textContent = '유효한 학점 범위만 저장합니다. 이전에 저장한 값은 바뀌지 않았습니다.';
      return;
    }
    try {
      localStorage.setItem(key, JSON.stringify([a, b]));
      status.textContent = `학점 범위 ${a / 2}~${b / 2}만 이 브라우저에 저장했습니다.`;
    } catch {
      status.textContent = '저장하지 못했습니다. 이전 값이 남아 있을 수 있습니다. 선택을 해제하면 삭제를 시도합니다.';
    }
  }
  opt.addEventListener('change', () => {
    usePrevious.hidden = opt.checked;
    if (opt.checked) save();
    else clear();
  });
  min.addEventListener('change', save);
  max.addEventListener('change', save);
  window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
  window.addEventListener('storage', event => {
    if (event.key === null || event.key === previousKey) offerPrevious();
    if (event.key !== null && event.key !== key) return;
    if (!decodeRange(event.newValue)) {
      opt.checked = false;
      usePrevious.hidden = false;
      status.textContent = '다른 탭에서 저장을 해제했습니다. 현재 입력은 유지합니다.';
    }
  });
  restore();
  return clear;
}
