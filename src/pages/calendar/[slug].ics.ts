import type { APIRoute } from 'astro';
import { updates } from '../../lib/updates';
import { canExport, eventFile } from '../../lib/eventFile';

export function getStaticPaths() {
  return updates.events.filter(canExport).map(post => ({ params: { slug: post.slug }, props: { post } }));
}

export const GET: APIRoute = ({ props, site }) => new Response(eventFile(props.post, site!), {
  headers: { 'Content-Type': 'text/calendar; charset=utf-8' },
});
