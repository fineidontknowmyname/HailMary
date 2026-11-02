import { Search } from 'lucide-react';

interface FilterBarProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedType: string | null;
  setSelectedType: (type: string | null) => void;
  selectedDepth: string | null;
  setSelectedDepth: (depth: string | null) => void;
}

const types = ['course', 'doc', 'video', 'practice', 'project', 'opensource'];
const depths = ['surface', 'guided', 'deep', 'foundational'];

export function FilterBar({
  searchQuery,
  setSearchQuery,
  selectedType,
  setSelectedType,
  selectedDepth,
  setSelectedDepth,
}: FilterBarProps) {
  return (
    <div className="resource-filterbar">
      <div className="resource-filter-search">
        <label className="sr-only" htmlFor="resource-filter-search">Search resources</label>
        <Search className="resource-search-icon" aria-hidden="true" />
        <input
          id="resource-filter-search"
          type="search"
          placeholder="Search resources (titles, tags, descriptions)…"
          value={searchQuery}
          onChange={event => setSearchQuery(event.target.value)}
          className="reference-input"
        />
      </div>
      <div className="resource-filter-group">
        <h3 className="reference-label">[ FORMAT ]</h3>
        <div className="resource-filter-chips">
          <button type="button" className="reference-chip" aria-pressed={!selectedType} onClick={() => setSelectedType(null)}>All</button>
          {types.map(type => (
            <button
              type="button"
              key={type}
              className="reference-chip"
              aria-pressed={selectedType === type}
              onClick={() => setSelectedType(type)}
            >
              {type}
            </button>
          ))}
        </div>
      </div>
      <div className="resource-filter-group">
        <h3 className="reference-label">[ DEPTH ]</h3>
        <div className="resource-filter-chips">
          <button type="button" className="reference-chip" aria-pressed={!selectedDepth} onClick={() => setSelectedDepth(null)}>All</button>
          {depths.map(depth => (
            <button
              type="button"
              key={depth}
              className="reference-chip"
              aria-pressed={selectedDepth === depth}
              onClick={() => setSelectedDepth(depth)}
            >
              {depth}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
