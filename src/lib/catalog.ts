import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import schema from '../content/public-content.schema.json';
import { projectState, type Status, type Availability } from './status';

// Changing this list is a separate public-source and link review.
const sources = {
  timetable: ['inha-sugang-timetable-generator', 'ISC'],
  notifier: ['inha-fcc-notifier', 'MIT'],
  appreciation: ['inha-professor-appreciation', null],
  login: ['inha-login-fetcher', 'MIT'],
  android: ['inha-univ-official-applicaiton', null],
} as const;
export type Slug = keyof typeof sources;
interface Metadata {
  kind: 'project'; slug: Slug; title: string; summary: string;
  checkedOn: string; reviewOn: string; status: Status; repository: string;
  service?: string; availability?: Availability; notice?: string; support?: string;
}
const ajv = new Ajv2020({ strictRequired: false });
addFormats(ajv);
const valid = ajv.compile<Metadata>(schema);

export function parseProject(filename: string, markdown: string, today: string) {
  const match = /^---\r?\n([\s\S]+?)\r?\n---\r?\n([\s\S]+)$/.exec(markdown);
  if (!match || !match[2].trim()) throw new Error(`본문 누락: ${filename}`);
  const raw: unknown = JSON.parse(match[1]);
  if (!valid(raw) || raw.kind !== 'project') throw new Error(`원고 형식 오류: ${filename}: ${ajv.errorsText(valid.errors)}`);
  if (!Object.hasOwn(sources, raw.slug) || filename !== `${raw.slug}.md`) throw new Error(`공개 목록 또는 파일명 불일치: ${filename}`);
  const [repo, license] = sources[raw.slug];
  const repository = `https://github.com/inha-oss/${repo}`;
  if (raw.repository !== repository ||
      (raw.service && (raw.slug !== 'timetable' || raw.service !== `https://inha-oss.github.io/${repo}/`)) ||
      (raw.support && raw.support !== 'https://github.com/inha-oss/.github/blob/main/SUPPORT.md')) {
    throw new Error(`미확인 주소: ${filename}`);
  }
  if (raw.checkedOn > today || raw.reviewOn <= raw.checkedOn) throw new Error(`검토일 오류: ${filename}`);
  return { ...raw, license, paragraphs: match[2].trim().split(/\r?\n\s*\r?\n/), state: projectState(raw, today) };
}
export type Project = ReturnType<typeof parseProject>;

export function buildCatalog(files: Record<string, string>, today: string) {
  const entries = new Map<Slug, Project>();
  for (const [path, content] of Object.entries(files)) {
    const project = parseProject(path.slice(path.lastIndexOf('/') + 1), content, today);
    if (entries.has(project.slug)) throw new Error(`주소 중복: ${project.slug}`);
    entries.set(project.slug, project);
  }
  return (Object.keys(sources) as Slug[]).map(slug => {
    const project = entries.get(slug);
    if (!project) throw new Error(`원고 누락: ${slug}`);
    return project;
  });
}
