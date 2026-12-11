import { Search } from 'lucide-react';
import type { Intel } from '@hailmary/types';
import { facetOptions, type DiscoveryFilters, type Facet } from '../lib/discovery';
interface FilterBarProps { resources: Intel[]; filters: DiscoveryFilters; onChange: (facet: keyof DiscoveryFilters, value: string | null) => void; onReset: () => void; }
export function FilterBar({ resources, filters, onChange, onReset }: FilterBarProps) {
  return <div className="resource-filterbar">
    <div className="resource-filter-search"><label htmlFor="resource-filter-search" className="reference-label block mb-2">Search title, description, source, tags or topics</label><Search className="resource-search-icon" aria-hidden="true" />
      <input id="resource-filter-search" type="search" aria-keyshortcuts="Control+K Meta+K" value={filters.search} onChange={event => onChange('search',event.target.value)} className="reference-input" placeholder="Search resources" />
    </div>
    {(['type','depth','domain','language','level'] as Facet[]).map(facet => <fieldset className="resource-filter-group" key={facet}>
      <legend className="reference-label">{facet === 'type' ? 'Format' : facet}</legend>
      <div className="resource-filter-chips"><button type="button" className="reference-chip" aria-pressed={!filters[facet]} onClick={() => onChange(facet,null)}>All</button>
        {facetOptions(resources,filters,facet).map(option => <button type="button" key={option.value} className="reference-chip" aria-pressed={filters[facet] === option.value} disabled={option.count === 0 && filters[facet] !== option.value} onClick={() => onChange(facet,option.value)}>{option.label} ({option.count})</button>)}
      </div>
    </fieldset>)}
    <button type="button" className="reference-outline p-3" disabled={!Object.values(filters).some(Boolean)} onClick={onReset}>Clear filters and search</button>
  </div>;
}
