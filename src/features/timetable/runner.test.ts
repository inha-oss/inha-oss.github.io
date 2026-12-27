import { expect, it, vi } from 'vitest';
import type { Job, Reply } from '../../lib/timetable/types';
import { Runner } from './runner';

it('취소와 완료 뒤의 지연 응답은 현재 결과를 바꾸지 않는다', () => {
  const workers: Worker[] = [];
  const runner = new Runner(() => {
    const worker = { terminate: vi.fn(), postMessage: vi.fn() } as unknown as Worker;
    workers.push(worker);
    return worker;
  });
  const receive = vi.fn();
  const input = { courses: [], minUnits:0, maxUnits:6 };
  runner.start(input, receive);
  runner.cancel();
  runner.start(input, receive);
  const [first, second] = workers;
  const reply = (worker: Worker) => {
    const { jobId } = vi.mocked(worker.postMessage).mock.calls[0][0] as Job;
    const result: Reply = { type:'limited', jobId, attempts:1_000_000, reason:'attempts', combinations:[], conflict:null };
    worker.onmessage!(new MessageEvent('message',{data:result}));
    worker.onmessageerror!(new MessageEvent('messageerror'));
    return result;
  };
  expect(first.terminate).toHaveBeenCalledOnce();
  const current = reply(second);
  reply(first);
  expect(receive.mock.calls).toEqual([[current]]);
  expect(second.terminate).toHaveBeenCalledOnce();
});
