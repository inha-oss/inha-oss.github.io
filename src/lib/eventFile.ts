import type { Post } from './bulletin';
import { escapeText, fold } from './ical';

export function canExport(post: Post): post is Extract<Post, { startAt: string }> {
  return 'startAt' in post && !post.cancelled && post.available && !post.expired;
}

const utc = (date: Date) => date.toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';

export function eventFile(post: Extract<Post, { startAt: string }>, site: URL, now = new Date()) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//inha-oss//Community Events//KO',
    'BEGIN:VEVENT', `UID:event-${post.slug}@${site.hostname}`, `DTSTAMP:${utc(now)}`,
    `DTSTART:${utc(new Date(post.startAt))}`, `DTEND:${utc(new Date(post.endAt))}`,
    `SUMMARY:${escapeText(post.title)}`, `URL:${new URL(post.href, site)}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].map(fold).join('');
}
