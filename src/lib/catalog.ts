import { parseManuscript } from './manuscript.ts';
import { projectState } from './status.ts';

// Changing this list is a separate public-source and link review.
const sources = {
  timetable: ['inha-sugang-timetable-generator', 'ISC'],
  notifier: ['inha-fcc-notifier', 'MIT'],
  appreciation: ['inha-professor-appreciation', null],
  login: ['inha-login-fetcher', 'MIT'],
  android: ['inha-univ-official-applicaiton', null],
} as const;
export type Slug = keyof typeof sources;

export function parseProject(filename: string, markdown: string, today: string) {
  const raw = parseManuscript(filename, markdown, today);
  if (raw.kind !== 'project' || !Object.hasOwn(sources, raw.slug)) throw new Error(`공개 목록 불일치: ${filename}`);
  const slug = raw.slug as Slug;
  const [repo, license] = sources[slug];
  const repository = `https://github.com/inha-oss/${repo}`;
  if (raw.repository !== repository ||
      (raw.service && (raw.slug !== 'timetable' || raw.service !== `https://inha-oss.github.io/${repo}/`)) ||
      (raw.support && raw.support !== 'https://github.com/inha-oss/.github/blob/main/SUPPORT.md')) {
    throw new Error(`미확인 주소: ${filename}`);
  }
  return { ...raw, slug, license, state: projectState(raw, today) };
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
