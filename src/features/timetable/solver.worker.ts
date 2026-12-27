import type { Job, Reply } from '../../lib/timetable/types';
import { invalidField } from '../../lib/timetable/validate';
import { solve } from '../../lib/timetable/solve';

self.onmessage = ({ data }: MessageEvent<Job>) => {
  let reply: Reply;
  try {
    const field = invalidField(data);
    reply = field ? { type: 'error', code: 'invalid', jobId: data.jobId, field } : solve(data);
  } catch {
    reply = { type: 'error', code: 'compute', jobId: data.jobId };
  }
  self.postMessage(reply);
};
