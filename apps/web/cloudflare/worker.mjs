import catalog from '../../../packages/types/pageCatalog.cjs';
import { securityHeaders } from './security-headers.mjs';

const privateRoutes = new Set(['/learn/build', '/learn/review', '/learn/sql-legacy']);
const programmeRoute = /^\/learn\/enrollments\/[^/]+(?:\/lessons\/[^/]+(?:\/tasks\/[^/]+)?)?$/i;

// The asset service handles existing files and generated page HTML without invoking this Worker.
// Only unmatched navigation routes arrive here. Preserve the browser's original URL, including auth/query state.
export function routeFallback(pathname) {
  const path = catalog.normalizedPath(pathname);
  if (privateRoutes.has(path.toLowerCase()) || programmeRoute.test(path)) return { shell: '/learn', status: 200 };
  if (catalog.portfolioHandle(path)) return { shell: '/portfolio-entry', status: 200 };
  return { shell: '/404', status: 404 };
}

export default {
  async fetch(request, env) {
    if (!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405, headers: { ...securityHeaders, Allow:'GET, HEAD', 'Cache-Control':'no-store' } });
    const url = new URL(request.url);
    const { shell, status } = routeFallback(url.pathname);
    // Missing JS/CSS/images should not receive a SPA document. Keep their resource failure explicit.
    const htmlRequest = request.headers.get('Accept')?.includes('text/html') || request.headers.get('Sec-Fetch-Mode') === 'navigate';
    if (status === 404 && !htmlRequest) return new Response('Not found', { status:404, headers: { ...securityHeaders, 'Cache-Control':'no-store', 'Content-Type':'text/plain; charset=utf-8' } });
    url.pathname = shell;
    url.search = '';
    const asset = await env.ASSETS.fetch(new Request(url, { method:request.method, headers:{ Accept:'text/html' } }));
    if (!asset.ok) return new Response('Site temporarily unavailable', { status:503, headers:{ ...securityHeaders, 'Cache-Control':'no-store' } });
    const headers = new Headers(asset.headers);
    for (const [key,value] of Object.entries(securityHeaders)) headers.set(key,value);
    headers.set('Cache-Control','no-store');
    return new Response(request.method === 'HEAD' ? null : asset.body, { status, headers });
  }
};
