import { parseManuscript } from './manuscript.ts';
import { projectState } from './status.ts';

// Changing this list is a separate public-source and link review.
const sources = ['timetable', 'homepage'] as const;
export type Slug = typeof sources[number];

export function parseProject(filename: string, markdown: string, today: string) {
  const raw = parseManuscript(filename, markdown, today);
  const slug = sources.find(value => value === raw.slug);
  if (raw.kind !== 'project' || !slug) throw new Error(`공개 목록 불일치: ${filename}`);
  if (raw.repository !== 'https://github.com/inha-oss/inha-oss.github.io' ||
      (raw.service && (slug !== 'timetable' || raw.service !== 'https://inha-oss.github.io/tools/timetable/')) ||
      (raw.support && raw.support !== 'https://github.com/inha-oss/.github/blob/main/SUPPORT.md')) {
    throw new Error(`미확인 주소: ${filename}`);
  }
  return { ...raw, slug, state: projectState(raw, today) };
}
export type Project = ReturnType<typeof parseProject>;

export function buildCatalog(files: Record<string, string>, today: string) {
  const entries = new Map<Slug, Project>();
  for (const [path, content] of Object.entries(files)) {
    const project = parseProject(path.slice(path.lastIndexOf('/') + 1), content, today);
    if (entries.has(project.slug)) throw new Error(`주소 중복: ${project.slug}`);
    entries.set(project.slug, project);
  }
  return sources.map(slug => {
    const project = entries.get(slug);
    if (!project) throw new Error(`원고 누락: ${slug}`);
    return project;
  });
}
