import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import schema from '../content/public-content.schema.json' with { type: 'json' };
import type { Status, Availability } from './status';

interface Base {
  slug: string; title: string; summary: string; checkedOn: string; reviewOn: string;
}
interface ProjectMeta extends Base {
  kind: 'project'; status: Status; repository: string;
  service?: string; availability?: Availability; notice?: string; support?: string;
}
interface News extends Base {
  kind: 'news'; origin: 'community' | 'external'; publishedOn: string; source?: string;
}
interface Event extends Base {
  kind: 'event'; startAt: string; endAt: string; cancelled: boolean; source?: string;
}
interface Commemoration extends Base {
  kind: 'event'; commemoratedOn: string; source: string;
}
const ajv = new Ajv2020({ strictRequired: false });
addFormats(ajv);
const valid = ajv.compile<ProjectMeta | News | Event | Commemoration>(schema);

export function parseManuscript(filename: string, markdown: string, today: string) {
  const match = /^---\r?\n([\s\S]+?)\r?\n---\r?\n([\s\S]+)$/.exec(markdown);
  if (!match || !match[2].trim()) throw new Error(`본문 누락: ${filename}`);
  const raw: unknown = JSON.parse(match[1]);
  if (!valid(raw)) throw new Error(`원고 형식 오류: ${filename}: ${ajv.errorsText(valid.errors)}`);
  if (filename !== `${raw.slug}.md`) throw new Error(`파일명 불일치: ${filename}`);
  if (raw.checkedOn > today || raw.reviewOn <= raw.checkedOn) throw new Error(`검토일 오류: ${filename}`);
  return { ...raw, paragraphs: match[2].trim().split(/\r?\n\s*\r?\n/) };
}
