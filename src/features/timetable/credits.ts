import { creditUnits } from '../../lib/timetable/validate';

const key = 'inha-oss:planner:credit-range:v1';

export function decodeRange(raw: string | null): [number, number] | null {
  if (!raw) return null;
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(value) || value.length !== 2) return null;
  const [a, b] = value;
  return Number.isSafeInteger(a) && Number.isSafeInteger(b) && a >= 0 && a <= b ? [a, b] : null;
}

export function setupRange(min: HTMLInputElement, max: HTMLInputElement, opt: HTMLInputElement, status: HTMLElement) {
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
    }
  }
  function clear() {
    opt.checked = false;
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
  opt.addEventListener('change', () => opt.checked ? save() : clear());
  min.addEventListener('change', save);
  max.addEventListener('change', save);
  window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
  window.addEventListener('storage', event => {
    if (event.key !== null && event.key !== key) return;
    if (!decodeRange(event.newValue)) {
      opt.checked = false;
      status.textContent = '다른 탭에서 저장을 해제했습니다. 현재 입력은 유지합니다.';
    }
  });
  restore();
  return clear;
}
