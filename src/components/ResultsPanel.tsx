import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type {
  CampFilter,
  LandFilter,
  LatLng,
  LoadStatus,
  PanelTab,
  Site,
  SortBy,
  SourceStatus,
} from '../types';
import { FilterBar } from './FilterBar';
import { SiteCard } from './SiteCard';
import { ChevronDownIcon, ChevronUpIcon, InfoIcon, RefreshIcon } from './Icons';
import { SOURCE_SHORT } from '../lib/format';

interface ResultsPanelProps {
  mode: 'sidebar' | 'sheet';
  sheetExpanded: boolean;
  onToggleSheet: () => void;
  tab: PanelTab;
  onTabChange: (tab: PanelTab) => void;
  status: LoadStatus;
  error: string;
  sites: Site[];
  visibleSites: Site[];
  exploreTotal: number;
  savedSites: Site[];
  savedIds: Set<string>;
  pins: Site[];
  onAddPin: () => void;
  sortBy: SortBy;
  onSortChange: (value: SortBy) => void;
  selectedId: string | null;
  landFilter: LandFilter;
  campFilter: CampFilter;
  filtersActive: boolean;
  onLandFilter: (value: LandFilter) => void;
  onCampFilter: (value: CampFilter) => void;
  onClearFilters: () => void;
  onOpenSite: (site: Site) => void;
  onToggleSave: (site: Site) => void;
  onShowMore: () => void;
  onRetry: () => void;
  onZoomIn: () => void;
  sources: SourceStatus[];
  userLocation: LatLng | null;
}

export function ResultsPanel({
  mode,
  sheetExpanded,
  onToggleSheet,
  tab,
  onTabChange,
  status,
  error,
  sites,
  visibleSites,
  exploreTotal,
  savedSites,
  savedIds,
  pins,
  onAddPin,
  sortBy,
  onSortChange,
  selectedId,
  landFilter,
  campFilter,
  filtersActive,
  onLandFilter,
  onCampFilter,
  onClearFilters,
  onOpenSite,
  onToggleSave,
  onShowMore,
  onRetry,
  onZoomIn,
  sources,
  userLocation,
}: ResultsPanelProps) {
  const isSheet = mode === 'sheet';
  const collapsed = isSheet && !sheetExpanded;
  const loading = status === 'loading';
  const loadingWithNoSites = loading && sites.length === 0;
  const isLoadingOverlay = loading && sites.length > 0;

  const exploreSites = visibleSites;
  const moreCount = Math.max(0, exploreTotal - exploreSites.length);

  const panelRef = useRef<HTMLElement | null>(null);
  const collapsedHeightRef = useRef(0);
  const suppressClickRef = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    startY: number;
    startHeight: number;
    collapsedPx: number;
    expandedPx: number;
    moved: boolean;
    lastY: number;
    lastT: number;
    velocity: number;
    onHandle: boolean;
  } | null>(null);
  const [dragging, setDragging] = useState(false);

  // Tell the map controls how tall the collapsed sheet is, so they sit above it.
  useEffect(() => {
    if (mode !== 'sheet') return undefined;
    const el = panelRef.current;
    if (!el) return undefined;
    const root = document.documentElement;
    const update = () => {
      if (sheetExpanded) return;
      const height = Math.round(el.getBoundingClientRect().height);
      if (height > 0) {
        collapsedHeightRef.current = height;
        root.style.setProperty('--sheet-h', `${height}px`);
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      root.style.removeProperty('--sheet-h');
    };
  }, [mode, sheetExpanded]);

  // Drag the sheet from the grabber or the header. It follows the finger from the
  // collapsed height all the way to the top of the screen.
  function handlePointerDown(event: PointerEvent<HTMLElement>) {
    if (!isSheet) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const target = event.target as HTMLElement;
    const onHandle = Boolean(target.closest('.sheet-handle'));
    if (!onHandle && !target.closest('.results-head')) return;
    if (!onHandle && target.closest('button, a, input, select, textarea, [role="tab"]')) return;
    const panel = panelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    const expandedPx = window.innerHeight;
    const collapsedPx =
      collapsedHeightRef.current > 0
        ? collapsedHeightRef.current
        : Math.min(rect.height, Math.round(window.innerHeight * 0.66));
    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startHeight: rect.height,
      collapsedPx,
      expandedPx,
      moved: false,
      lastY: event.clientY,
      lastT: performance.now(),
      velocity: 0,
      onHandle,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is optional; the tap still works without it.
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const panel = panelRef.current;
    if (!panel) return;
    const dy = event.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.abs(dy) < 5) return;
      drag.moved = true;
      setDragging(true);
    }
    event.preventDefault();
    const now = performance.now();
    const dt = now - drag.lastT;
    if (dt > 0) drag.velocity = (event.clientY - drag.lastY) / dt;
    drag.lastY = event.clientY;
    drag.lastT = now;
    const min = Math.min(drag.collapsedPx, drag.startHeight);
    const max = drag.expandedPx;
    const next = Math.max(min, Math.min(max, drag.startHeight - dy));
    panel.style.height = `${Math.round(next)}px`;
  }

  function handlePointerEnd(event: PointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    const panel = panelRef.current;
    const currentHeight = panel ? panel.getBoundingClientRect().height : 0;
    setDragging(false);
    if (!drag.moved) {
      if (drag.onHandle) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 400);
        onToggleSheet();
      }
      return;
    }
    if (panel) panel.style.height = '';
    const midpoint = (drag.collapsedPx + drag.expandedPx) / 2;
    let wantExpanded = sheetExpanded;
    if (Math.abs(drag.velocity) > 0.45) wantExpanded = drag.velocity < 0;
    else wantExpanded = currentHeight > midpoint;
    if (wantExpanded !== sheetExpanded) onToggleSheet();
  }

  function handleGrabberClick() {
    if (suppressClickRef.current) return;
    onToggleSheet();
  }

  function summary() {
    if (tab === 'pins') {
      const count = pins.length;
      return {
        title: `${count.toLocaleString('en-US')} ${count === 1 ? 'pin' : 'pins'} added by you`,
        sub: 'Kept on this device',
      };
    }
    if (tab === 'saved') {
      const count = savedSites.length;
      return {
        title: `${count.toLocaleString('en-US')} saved ${count === 1 ? 'site' : 'sites'}`,
        sub: 'Kept on this device',
      };
    }
    if (status === 'needs-zoom') {
      return { title: 'Zoom in to load campsites', sub: 'The map view is too large for one search' };
    }
    if (status === 'error') {
      return { title: 'Campsites unavailable', sub: 'The data sources could not be reached' };
    }
    if (loadingWithNoSites) {
      return { title: 'Loading campsites…', sub: 'Checking open data sources for this view' };
    }
    if (loading) {
      return { title: 'Updating campsites…', sub: 'Loading sites for the new map view' };
    }
    if (filtersActive) {
      return {
        title: `${exploreTotal.toLocaleString('en-US')} ${exploreTotal === 1 ? 'site' : 'sites'} match`,
        sub: `Of ${sites.length.toLocaleString('en-US')} found in this map view`,
      };
    }
    return {
      title: `${exploreTotal.toLocaleString('en-US')} ${exploreTotal === 1 ? 'site' : 'sites'}`,
      sub: 'Found in this map view',
    };
  }

  const info = summary();
  const failedSources = sources.filter((source) => !source.ok);

  function renderExploreBody() {
    if (status === 'needs-zoom') {
      return (
        <div className="state-card">
          <div className="state-icon"><SearchBig /></div>
          <h3>Zoom in to see campsites</h3>
          <p>This area is too large to load at once. Zoom in, or search for a place or coordinates.</p>
          <button type="button" className="btn btn--primary" onClick={onZoomIn}>Zoom in</button>
        </div>
      );
    }
    if (status === 'error') {
      return (
        <div className="state-card state-card--error">
          <div className="state-icon"><InfoIcon size={24} /></div>
          <h3>Could not load campsites</h3>
          <p>{error || 'The data sources could not be reached. Try again.'}</p>
          <button type="button" className="btn btn--primary" onClick={onRetry}>
            <RefreshIcon size={18} /> Try again
          </button>
        </div>
      );
    }
    if (loadingWithNoSites) {
      return (
        <div className="skeleton-list" aria-hidden="true">
          {[0, 1, 2, 3].map((item) => (
            <div className="skeleton-card" key={item}>
              <span className="skeleton-line skeleton-line--title" />
              <span className="skeleton-line skeleton-line--badges" />
              <span className="skeleton-line skeleton-line--meta" />
            </div>
          ))}
        </div>
      );
    }
    if (exploreSites.length === 0) {
      return (
        <div className="state-card">
          <div className="state-icon"><InfoIcon size={24} /></div>
          <h3>{filtersActive ? 'No sites match these filters' : 'No campsites found here'}</h3>
          <p>
            {filtersActive
              ? 'Try another land or camp type. You can also clear the filters to see every site in this view.'
              : 'Try panning the map, zooming out a little, or searching for another place.'}
          </p>
          {filtersActive && (
            <button type="button" className="btn btn--primary" onClick={onClearFilters}>
              Clear filters
            </button>
          )}
        </div>
      );
    }
    return (
      <>
        <div className="sort-row" role="group" aria-label="Sort campsites">
          <span className="sort-label">Sort</span>
          <button
            type="button"
            className={`chip${sortBy === 'nearest' ? ' chip--active' : ''}`}
            aria-pressed={sortBy === 'nearest'}
            onClick={() => onSortChange('nearest')}
          >
            Nearest
          </button>
          <button
            type="button"
            className={`chip${sortBy === 'name' ? ' chip--active' : ''}`}
            aria-pressed={sortBy === 'name'}
            onClick={() => onSortChange('name')}
          >
            Name
          </button>
        </div>
        <div className={`site-list${isLoadingOverlay ? ' site-list--loading' : ''}`} aria-busy={isLoadingOverlay}>
          {exploreSites.map((site) => (
            <SiteCard
              key={site.id}
              site={site}
              selected={site.id === selectedId}
              saved={savedIds.has(site.id)}
              userLocation={userLocation}
              onOpen={onOpenSite}
              onToggleSave={onToggleSave}
            />
          ))}
        </div>
        {moreCount > 0 && (
          <button type="button" className="show-more-btn" onClick={onShowMore}>
            Show {Math.min(moreCount, 60).toLocaleString('en-US')} more
            <span>{moreCount.toLocaleString('en-US')} remaining</span>
          </button>
        )}
      </>
    );
  }

  function renderSavedBody() {
    if (savedSites.length === 0) {
      return (
        <div className="state-card">
          <div className="state-icon"><InfoIcon size={24} /></div>
          <h3>No saved sites yet</h3>
          <p>Tap the heart on a campsite to add it to this short list. It stays in this browser on this device.</p>
          <button type="button" className="btn btn--primary" onClick={() => onTabChange('explore')}>
            Explore campsites
          </button>
        </div>
      );
    }
    return (
      <>
        <p className="saved-note">
          Saved in this browser. Details are a snapshot from the date you saved them.
        </p>
        <div className="site-list">
          {savedSites.map((site) => (
            <SiteCard
              key={site.id}
              site={site}
              selected={site.id === selectedId}
              saved
              userLocation={userLocation}
              onOpen={onOpenSite}
              onToggleSave={onToggleSave}
            />
          ))}
        </div>
      </>
    );
  }

  function renderPinsBody() {
    if (pins.length === 0) {
      return (
        <div className="state-card">
          <div className="state-icon"><InfoIcon size={24} /></div>
          <h3>No pins yet</h3>
          <p>
            Add a pin for a campsite that is not on the map. It stays in this browser on this device.
          </p>
          <button type="button" className="btn btn--primary" onClick={onAddPin}>
            Add a campsite
          </button>
        </div>
      );
    }
    return (
      <>
        <p className="saved-note">
          Pins you added. They stay in this browser on this device. Freecamp does not check these spots.
        </p>
        <div className="site-list">
          {pins.map((site) => (
            <SiteCard
              key={site.id}
              site={site}
              selected={site.id === selectedId}
              saved={savedIds.has(site.id)}
              userLocation={userLocation}
              onOpen={onOpenSite}
              onToggleSave={onToggleSave}
            />
          ))}
        </div>
        <button type="button" className="show-more-btn" onClick={onAddPin}>
          + Add another campsite
        </button>
      </>
    );
  }

  return (
    <section
      ref={panelRef}
      className={`results-panel results-panel--${mode}${sheetExpanded ? ' results-panel--expanded' : ''}${dragging ? ' results-panel--dragging' : ''}`}
      aria-label="Campsite results"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
    >
      {isSheet && (
        <button
          type="button"
          className="sheet-handle"
          onClick={handleGrabberClick}
          aria-expanded={sheetExpanded}
          aria-label={sheetExpanded ? 'Collapse campsite list' : 'Expand campsite list'}
        >
          <span className="sheet-grabber" />
        </button>
      )}

      <div className="results-head">
        <div className="results-head__row">
          <div className="results-title">
            <h2>{info.title}</h2>
            <p>{info.sub}</p>
          </div>
          {isSheet && (
            <button
              type="button"
              className="sheet-toggle"
              onClick={onToggleSheet}
              aria-expanded={sheetExpanded}
            >
              {sheetExpanded ? 'Hide list' : 'Show list'}
              {sheetExpanded ? <ChevronDownIcon size={18} /> : <ChevronUpIcon size={18} />}
            </button>
          )}
        </div>

        <div className="tabs" role="tablist" aria-label="Campsite lists">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'explore'}
            className={`tab${tab === 'explore' ? ' tab--active' : ''}`}
            onClick={() => onTabChange('explore')}
          >
            Explore
            {status === 'ready' && (
              <span className="tab__count">{exploreTotal.toLocaleString('en-US')}</span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'saved'}
            className={`tab${tab === 'saved' ? ' tab--active' : ''}`}
            onClick={() => onTabChange('saved')}
          >
            Saved
            <span className="tab__count">{savedSites.length.toLocaleString('en-US')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'pins'}
            className={`tab${tab === 'pins' ? ' tab--active' : ''}`}
            onClick={() => onTabChange('pins')}
          >
            My pins
            <span className="tab__count">{pins.length.toLocaleString('en-US')}</span>
          </button>
        </div>

        {!collapsed && tab === 'explore' && status === 'ready' && sources.length > 0 && (
          <div className="source-line" aria-label="Data sources">
            {sources.map((source) => (
              <span
                key={source.id}
                className={`source-pill${source.ok ? '' : ' source-pill--failed'}`}
                title={
                  source.ok
                    ? `${source.name}: ${source.keptCount} camping sites kept from ${source.rawCount} records`
                    : `${source.name}: unavailable (${source.error || 'no response'})`
                }
              >
                <span className="source-dot" />
                {SOURCE_SHORT[source.id] || source.name}
                {!source.ok && ' unavailable'}
              </span>
            ))}
          </div>
        )}
        {!collapsed && tab === 'explore' && status === 'ready' && failedSources.length > 0 && (
          <p className="partial-warning">
            {failedSources.map((source) => SOURCE_SHORT[source.id] || source.name).join(', ')} data did not load.
            Other sources are shown.
          </p>
        )}
        {isSheet && collapsed && (
          <p className="sheet-hint">
            {status === 'ready' ? `${info.title} here. ` : ''}Open the list to filter campsites or see saved sites.
          </p>
        )}
      </div>

      {!collapsed && (
        <>
          {tab === 'explore' && (
            <FilterBar
              landFilter={landFilter}
              campFilter={campFilter}
              onLandFilter={onLandFilter}
              onCampFilter={onCampFilter}
              onClear={onClearFilters}
            />
          )}

          <div className="results-scroll" role="tabpanel">
            {tab === 'explore' ? renderExploreBody() : tab === 'saved' ? renderSavedBody() : renderPinsBody()}

            <footer className="data-note">
              <InfoIcon size={17} />
              <p>
                <strong>Free sites only.</strong> Freecamp hides any campsite with a fee or without a free listing.
                Data can still be out of date, so check land rules and fire bans before you camp. Campsites come from
                OpenStreetMap, USDA Forest Service (including designated dispersed camping areas), BLM,
                Arizona State Parks & Trails, and Recreation.gov federal campground data.
              </p>
            </footer>
          </div>
        </>
      )}
    </section>
  );
}

function SearchBig() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.6-3.6M8 11h6M11 8v6" />
    </svg>
  );
}
