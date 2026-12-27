import type { CampFilter, LandFilter } from '../types';
import { CAMP_FILTERS, LAND_FILTERS } from '../lib/format';

interface FilterBarProps {
  landFilter: LandFilter;
  campFilter: CampFilter;
  onLandFilter: (value: LandFilter) => void;
  onCampFilter: (value: CampFilter) => void;
  onClear: () => void;
}

export function FilterBar({
  landFilter,
  campFilter,
  onLandFilter,
  onCampFilter,
  onClear,
}: FilterBarProps) {
  const activeCount = (landFilter !== 'all' ? 1 : 0) + (campFilter !== 'all' ? 1 : 0);
  const active = activeCount > 0;

  return (
    <div className="filters">
      <div className="filter-group" role="group" aria-label="Filter by land type">
        <div className="filter-label-row">
          <span className="filter-label">
            Land
            {active && (
              <span className="filter-count">
                {activeCount} {activeCount === 1 ? 'filter' : 'filters'}
              </span>
            )}
          </span>
          {active && (
            <button type="button" className="text-btn filter-clear" onClick={onClear}>
              Clear filters
            </button>
          )}
        </div>
        <div className="chip-row">
          {LAND_FILTERS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`chip${landFilter === option.value ? ' chip--active' : ''}`}
              aria-pressed={landFilter === option.value}
              onClick={() => onLandFilter(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-group" role="group" aria-label="Filter by camp type">
        <div className="filter-label-row">
          <span className="filter-label">Camp type</span>
        </div>
        <div className="chip-row">
          {CAMP_FILTERS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`chip${campFilter === option.value ? ' chip--active' : ''}`}
              aria-pressed={campFilter === option.value}
              onClick={() => onCampFilter(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
