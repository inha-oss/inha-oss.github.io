import { backup, BackupError, fileLimit, parsePlan, type Plan } from './backup';
import { button, get, input, node } from './dom';

export function download(blob: Blob, name: string) {
  const link = node('a');
  link.download = name;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function setupBackup(read: () => Plan, replace: (plan: Plan) => void) {
  const file = input('#backup-file');
  const status = get('#backup-status');
  const dialog = get<HTMLDialogElement>('#restore-dialog');
  const summary = get('#restore-summary');
  const apply = button('#restore-apply');
  let version = 0;
  function clearPreview() {
    summary.textContent = '';
    apply.onclick = null;
  }
  function clear() {
    version++;
    file.value = '';
    status.textContent = '';
    clearPreview();
  }
  // A queued close event from the previous preview must not cancel the next file read.
  dialog.onclose = () => { if (!dialog.open) clearPreview(); };
  button('#restore-cancel').onclick = () => dialog.close();
  button('#save-plan').onclick = () => {
    clear();
    try {
      download(backup(read()),'timetable-backup.json');
      status.textContent = '백업 파일에는 내 과목과 시간 조건이 담깁니다. 공용 기기에서는 사용 후 파일을 지우세요.';
    } catch (cause) {
      if (!(cause instanceof BackupError)) throw cause;
      status.textContent = cause.message;
    }
  };
  button('#load-plan').onclick = () => file.click();
  file.onchange = async () => {
    const selected = file.files?.[0];
    if (!selected) return;
    clear();
    const ticket = version;
    try {
      if (selected.size > fileLimit) throw new BackupError('백업은 8 MiB까지 열 수 있습니다.');
      const bytes = await selected.arrayBuffer();
      if (ticket !== version) return;
      const plan = parsePlan(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
      const term = plan.subjects.find(c => c.term)?.term;
      summary.textContent = `${term ? term + ' · ' : ''}${plan.subjects.length}과목 · ${plan.minUnits/2}–${plan.maxUnits/2}학점 · 제외 시간 ${plan.blocks.length}개`;
      apply.onclick = () => {
        dialog.close();
        replace(plan);
        button('#generate').focus();
      };
      dialog.showModal();
    } catch (cause) {
      if (ticket !== version) return;
      if (!(cause instanceof BackupError || cause instanceof SyntaxError || cause instanceof TypeError || cause instanceof DOMException)) throw cause;
      status.textContent = cause instanceof BackupError ? cause.message : 'UTF-8 JSON 백업 파일을 확인하세요. 기존 입력은 유지됩니다.';
    }
  };
  return () => { dialog.close(); clear(); };
}
