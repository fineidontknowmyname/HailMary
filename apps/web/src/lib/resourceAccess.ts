export function resourceDestination(value: unknown, origin = window.location.origin) {
  if (typeof value !== 'string' || !value.trim() || value.length > 4096 || Array.from(value).some(character => character.charCodeAt(0) <= 32 || character.charCodeAt(0) === 127 || character === '\\')) return null;
  if (!/^https?:\/\//i.test(value) && (!value.startsWith('/') || value.startsWith('//'))) return null;
  try {
    const url = new URL(value, origin);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || !url.hostname) return null;
    return { href: url.href, external: url.origin !== origin, host: url.host };
  } catch { return null; }
}
export function trackingDestination(resourceId: string, filters: { search: string; type: string | null; depth: string | null; domain?: string | null; language?: string | null; level?: string | null }) {
  const params = new URLSearchParams();
  params.set('study', resourceId);
  if (filters.search) params.set('q', filters.search);
  if (filters.type) params.set('type', filters.type);
  if (filters.depth) params.set('depth', filters.depth);
  for (const key of ['domain','language','level'] as const) if (filters[key]) params.set(key, filters[key]!);
  return `/?${params.toString()}`;
}
