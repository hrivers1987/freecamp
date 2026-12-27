import { useEffect, useRef } from 'react';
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
  const filtersRef = useRef<HTMLDivElement | null>(null);

  // On phones the chip rows scroll sideways. Keep the selected chip in view when it changes or a saved filter loads.
  useEffect(() => {
    const container = filtersRef.current;
    if (!container) return;
    container.querySelectorAll<HTMLElement>('.chip-row .chip--active').forEach((chip) => {
      const row = chip.parentElement;
      if (!row) return;
      const chipRect = chip.getBoundingClientRect();
      const rowRect = row.getBoundingClientRect();
      if (chipRect.left < rowRect.left || chipRect.right > rowRect.right) {
        const delta = chipRect.left + chipRect.width / 2 - (rowRect.left + rowRect.width / 2);
        row.scrollTo({ left: Math.max(0, row.scrollLeft + delta), behavior: 'auto' });
      }
    });
  }, [landFilter, campFilter]);

  return (
    <div className="filters" ref={filtersRef}>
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
