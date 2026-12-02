import { defineConfig } from 'vite';

// Netlify exposes the live URL as process.env.URL during builds; Vercel as VERCEL_PROJECT_PRODUCTION_URL.
// Open Graph images must be absolute for WhatsApp previews.
const site = (process.env.SITE_URL || process.env.URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')).replace(/\/$/, '');

export default defineConfig({
  base: './',
  plugins: [{
    name: 'site-url',
    transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', site),
  }],
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 800,
  },
  server: { host: true, port: 5173 },
});
