import reviews from '../content/publications.json';
import { buildBulletin } from './bulletin';
import { koreanDate } from './status';

const files = import.meta.glob<string>('../content/{news,events}/*.md', {
  eager: true, query: '?raw', import: 'default',
});
export const updates = buildBulletin(files, reviews, koreanDate());
export const updatesHref = updates.news.length ? '/news/' : updates.events.length ? '/events/' : null;
