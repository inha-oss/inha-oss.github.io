import { defineConfig } from 'astro/config';
import { writeFile } from 'node:fs/promises';

const site = 'https://inha-oss.github.io';

export default defineConfig({
  site,
  integrations: [{
    name: 'public-sitemap',
    hooks: {
      async 'astro:build:done'({ pages, dir }) {
        const urls = pages.map(({ pathname }) => pathname.split('/').filter(Boolean).join('/'))
          .filter(path => path !== '404' && path !== '404.html' && !path.endsWith('.ics'))
          .map(path => `${site}/${path ? `${path}/` : ''}`).sort();
        const entries = urls.map(url => `  <url><loc>${url.replaceAll('&', '&amp;')}</loc></url>`);
        await writeFile(new URL('sitemap.xml', dir), [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...entries, '</urlset>', '',
        ].join('\n'));
        await writeFile(new URL('robots.txt', dir), `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`);
      },
    },
  }],
  output: 'static',
  trailingSlash: 'always',
  markdown: { syntaxHighlight: false },
  security: {
    csp: { directives: ["default-src 'self'", "connect-src 'none'", "object-src 'none'", "form-action 'none'", "base-uri 'none'"] },
  },
});
