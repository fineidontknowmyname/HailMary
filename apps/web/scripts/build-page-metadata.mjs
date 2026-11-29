import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import catalog from '../../../packages/types/pageCatalog.cjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const source = await readFile(path.join(dist, 'index.html'), 'utf8');
const escape = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const clean = html => html.replace(/<title>.*?<\/title>/s, '').replace(/<(?:meta|link)\b[^>]*data-hailmary-meta[^>]*>/g, '');
let origin;
try {
  const configured = new URL(process.env.VITE_PUBLIC_SITE_URL || process.env.URL);
  if (['http:', 'https:'].includes(configured.protocol) && !configured.username && !configured.password) origin = configured.origin;
} catch { origin = undefined; }

function htmlFor({ title, description, privatePage, path: pathname }) {
  const fullTitle = `${title} | HailMary`;
  const values = { description, robots: privatePage ? 'noindex, nofollow' : 'index, follow', 'og:title': fullTitle, 'og:description': description, 'og:type': 'website', 'og:site_name': 'HailMary', 'twitter:card': 'summary', 'twitter:title': fullTitle, 'twitter:description': description };
  let head = `<title>${escape(fullTitle)}</title>\n` + Object.entries(values).map(([key, value]) => `<meta data-hailmary-meta ${key.startsWith('og:') ? 'property' : 'name'}="${key}" content="${escape(value)}">`).join('\n');
  if (origin && pathname && !privatePage) {
    const url = escape(new URL(pathname, origin).href);
    head += `\n<link data-hailmary-meta rel="canonical" href="${url}">\n<meta data-hailmary-meta property="og:url" content="${url}">`;
  }
  return clean(source).replace('</head>', `${head}\n</head>`);
}

for (const page of catalog.PAGES) {
  const target = page.path === '/' ? path.join(dist, 'index.html') : path.join(dist, page.path.slice(1), 'index.html');
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, htmlFor(page));
}
await writeFile(path.join(dist, '404.html'), htmlFor({ title: 'Page not found', description: 'This HailMary page could not be found. Return to the library or tutorials.', privatePage: true }));
await writeFile(path.join(dist, 'portfolio-entry.html'), htmlFor({ title: 'Public portfolio', description: 'View a published project portfolio on HailMary.', privatePage: true }));

const guides = [
  ['git-guide.html', 'Git & GitHub Guide', 'Learn Git workflows, branching, merging and collaboration.'],
  ['docker-guide.html', 'Docker Guide', 'Learn Docker images, containers, volumes and networking.'],
  ['mongodb-guide.html', 'MongoDB Guide', 'Learn MongoDB documents, queries, aggregation and indexing.'],
  ['pstman.html', 'Postman Guide', 'Practice HTTP requests, variables, authentication and sample API tests.'],
];
for (const [file, title, description] of guides) {
  const target = path.join(dist, 'tutorials', file);
  const original = await readFile(target, 'utf8');
  const metadata = htmlFor({ title, description, path: `/tutorials/${file}`, privatePage: false }).match(/<title>[\s\S]*?(?=<\/head>)/)[0];
  await writeFile(target, clean(original).replace('</head>', `${metadata}</head>`));
}
console.log(`Generated metadata for ${catalog.PAGES.length} application routes, four guides and two recovery shells.`);
