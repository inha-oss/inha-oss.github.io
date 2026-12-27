import type { Job, Reply } from '../../lib/timetable/types';

export class Runner {
  private sequence = 0;
  private active?: Worker;
  constructor(private create: () => Worker) {}

  cancel() {
    ++this.sequence;
    this.active?.terminate();
    this.active = undefined;
  }

  start(input: Omit<Job, 'jobId' | 'type'>, receive: (reply: Reply) => void) {
    this.cancel();
    const jobId = this.sequence;
    const finish = (reply: Reply) => {
      if (this.sequence !== jobId || reply.jobId !== jobId) return;
      this.cancel();
      receive(reply);
    };
    const failed = () => finish({ type: 'error', jobId, code: 'compute' });
    try {
      const worker = this.active = this.create();
      worker.onmessage = (event: MessageEvent<Reply>) => finish(event.data);
      worker.onerror = event => { event.preventDefault(); failed(); };
      worker.onmessageerror = failed;
      worker.postMessage({ type: 'solve', jobId, ...input } satisfies Job);
    } catch (error) {
      if (!(error instanceof DOMException || error instanceof TypeError || error instanceof ReferenceError)) throw error;
      failed();
    }
  }
}
