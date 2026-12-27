import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://inha-oss.github.io',
  output: 'static',
  trailingSlash: 'always',
  markdown: { syntaxHighlight: false },
  security: {
    csp: { directives: ["default-src 'self'", "connect-src 'none'", "object-src 'none'", "form-action 'none'", "base-uri 'none'"] },
  },
});
