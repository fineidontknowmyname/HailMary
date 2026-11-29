import type { Intel } from '@hailmary/types';
import { RESOURCE_TYPES, DEPTH_LEVELS, normalizeResourceType, normalizeDepth } from '@hailmary/types/resourceTaxonomy.cjs';
import { resourceDestination } from './resourceAccess';
export interface DiscoveryFilters { search: string; type: string | null; depth: string | null; domain: string | null; language: string | null; level: string | null; }
export type Facet = Exclude<keyof DiscoveryFilters, 'search'>;
const unknown = '__unknown__';
const clean = (value: unknown) => typeof value === 'string' && value.trim() ? value.trim().toLowerCase() : unknown;
export function facetValues(item: Intel, facet: Facet): string[] {
  if (facet === 'type') return [normalizeResourceType(item.type) || unknown];
  if (facet === 'depth') return [normalizeDepth(item.depth) || unknown];
  if (facet === 'level') return [clean(item.difficulty)];
  const values = facet === 'domain' ? item.domains : item.curation?.languages;
  return Array.isArray(values) && values.some(value => typeof value === 'string' && value.trim()) ? [...new Set(values.map(clean).filter(value => value !== unknown))] : [unknown];
}
export function filterResources(items: Intel[], filters: DiscoveryFilters, exclude?: Facet) {
  const words = filters.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter(item => {
    const haystack = [item.title, item.description, item.source, ...(item.tags || []), ...(item.domains || []), ...(Array.isArray(item.curation?.languages) ? item.curation.languages : [])].filter(value => typeof value === 'string').join(' ').toLowerCase();
    return words.every(word => haystack.includes(word)) && (['type','depth','domain','language','level'] as Facet[]).every(facet => facet === exclude || !filters[facet] || facetValues(item,facet).includes(filters[facet]!));
  });
}
export function facetOptions(items: Intel[], filters: DiscoveryFilters, facet: Facet) {
  const canonical: readonly string[] = facet === 'type' ? RESOURCE_TYPES : facet === 'depth' ? DEPTH_LEVELS : [];
  const keys = [...new Set([...canonical, ...items.flatMap(item => facetValues(item,facet)), ...(filters[facet] ? [filters[facet]!] : [])])];
  const matching = filterResources(items, filters, facet);
  return keys.map(value => ({ value, label: value === unknown ? 'Unknown' : canonical.length && !canonical.includes(value) ? `Legacy: ${value}` : value === 'doc' ? 'Documentation' : value === 'opensource' ? 'Open source' : value, count: matching.filter(item => facetValues(item,facet).includes(value)).length }));
}
export function reviewedResource(item: Intel) {
  const date = Date.parse(item.curation?.reviewed_at || '');
  return Number.isFinite(date) && date <= Date.now() && !!resourceDestination(item.curation?.review_source_url);
}
export function featuredResource(items: Intel[]) {
  const available = items.filter(item => resourceDestination(item.link));
  const sort = (a: Intel,b: Intel) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
  const editorial = available.filter(item => reviewedResource(item) && Number.isInteger(item.curation?.featured_rank) && item.curation!.featured_rank! > 0).sort((a,b) => a.curation!.featured_rank! - b.curation!.featured_rank! || sort(a,b));
  if (editorial.length) return { resource: editorial[0], reason: 'Editorial selection: reviewed resources ordered by curator rank, then title and ID.' };
  return { resource: available.sort(sort)[0] || null, reason: 'Catalog spotlight: valid links ordered by title, then ID. Not a recommendation or a claim of quality.' };
}
