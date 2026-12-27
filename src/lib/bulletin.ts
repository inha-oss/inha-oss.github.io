import { parseManuscript } from './manuscript.ts';

interface Review { publisher: string; url: string | null; available: boolean; sourceLabel?: string }
export type Section = 'news' | 'events';

function entry(section: string, filename: string, markdown: string, today: string, review: Review) {
  const raw = parseManuscript(filename, markdown, today);
  if (raw.kind === 'project' || section !== (raw.kind === 'news' ? 'news' : 'events')) {
    throw new Error(`원고 종류 불일치: ${filename}`);
  }
  if ((raw.source ?? null) !== review.url || !review.publisher.trim() || typeof review.available !== 'boolean') {
    throw new Error(`출처 불일치: ${filename}`);
  }
  if (raw.kind === 'news' && raw.publishedOn > today) throw new Error(`미래 발행일: ${filename}`);
  if ('startAt' in raw && !(Date.parse(raw.startAt) < Date.parse(raw.endAt))) throw new Error(`기간 오류: ${filename}`);
  if ('commemoratedOn' in raw && raw.commemoratedOn >= raw.checkedOn) throw new Error(`지난 기념일만 허용: ${filename}`);
  return {
    ...raw, publisher: review.publisher, available: review.available,
    source: review.available ? raw.source : undefined,
    sourceLabel: review.sourceLabel ?? `${review.publisher} 원문 보기`,
    date: raw.kind === 'news' ? raw.publishedOn : 'commemoratedOn' in raw ? raw.commemoratedOn : raw.startAt,
    href: `/${section}/${raw.slug}/`, expired: today > raw.reviewOn,
  };
}
export type Post = ReturnType<typeof entry>;

export function buildBulletin(files: Record<string, string>, reviews: Record<string, Review>, today: string) {
  const sections: Record<Section, Post[]> = { news: [], events: [] };
  const missing = new Set(Object.keys(reviews));
  for (const [path, markdown] of Object.entries(files)) {
    const [section, filename] = path.split('/').slice(-2);
    const key = `${section}/${filename.replace(/\.md$/, '')}`;
    if (!missing.delete(key)) throw new Error(`미등록 또는 중복 원고: ${path}`);
    const post = entry(section, filename, markdown, today, reviews[key]);
    sections[post.kind === 'news' ? 'news' : 'events'].push(post);
  }
  if (missing.size) throw new Error(`원고 누락: ${[...missing].join(', ')}`);
  for (const posts of Object.values(sections)) {
    posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  }
  return sections;
}
