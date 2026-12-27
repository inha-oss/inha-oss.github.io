import { buildCatalog } from './catalog';
import { koreanDate } from './status';

const files = import.meta.glob<string>('../content/projects/*.md', {
  eager: true, query: '?raw', import: 'default',
});
export const projects = buildCatalog(files, koreanDate());
