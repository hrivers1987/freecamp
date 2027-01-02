import { useEffect, useRef, useState } from 'react';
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
import { StateRulesPanel } from './StateRulesPanel';
import { ChevronDownIcon, ChevronUpIcon, InfoIcon, RefreshIcon } from './Icons';
import { SOURCE_SHORT } from '../lib/format';
import { STATE_RULE_BY_CODE, STATE_RULES_CHECKED } from '../data/stateRules';

interface ResultsPanelProps {
  mode: 'sidebar' | 'sheet';
  sheetExpanded: boolean;
  hidden?: boolean;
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
  rulesStateCode: string;
  viewStateCodes: string[];
  autoRulesStateCode: string | null;
  onRulesStateChange: (code: string | null) => void;
}

export function ResultsPanel({
  mode,
  sheetExpanded,
  hidden = false,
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
  rulesStateCode,
  viewStateCodes,
  autoRulesStateCode,
  onRulesStateChange,
}: ResultsPanelProps) {
  const isSheet = mode === 'sheet';
  const collapsed = isSheet && !sheetExpanded;
  const loading = status === 'loading';
  const loadingWithNoSites = loading && sites.length === 0;
  const isLoadingOverlay = loading && sites.length > 0;

  const exploreSites = visibleSites;
  const moreCount = Math.max(0, exploreTotal - exploreSites.length);

  const panelRef = useRef<HTMLElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const savedScrollRef = useRef(0);
  const collapsedHeightRef = useRef(0);
  const suppressClickRef = useRef(false);
  const sheetExpandedRef = useRef(sheetExpanded);
  sheetExpandedRef.current = sheetExpanded;
  const onToggleSheetRef = useRef(onToggleSheet);
  onToggleSheetRef.current = onToggleSheet;
  const [dragging, setDragging] = useState(false);

  // Opening details hides this panel. Save and restore the list scroll position across that trip.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (hidden) {
      savedScrollRef.current = el.scrollTop;
    } else {
      el.scrollTop = savedScrollRef.current;
    }
  }, [hidden]);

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
  // collapsed height all the way to the top of the screen. Touch uses native touch
  // events with preventDefault so iOS Safari cannot take over the gesture, and
  // listeners sit on the window so the drag keeps working if the finger leaves the bar.
  useEffect(() => {
    if (!isSheet) return undefined;
    const panel = panelRef.current;
    if (!panel) return undefined;

    type Drag = {
      kind: 'touch' | 'pointer';
      pointerId?: number;
      startY: number;
      startHeight: number;
      collapsedPx: number;
      expandedPx: number;
      moved: boolean;
      lastY: number;
      lastT: number;
      velocity: number;
      onHandle: boolean;
    };
    let drag: Drag | null = null;

    const start = (
      clientY: number,
      target: HTMLElement,
      kind: 'touch' | 'pointer',
      pointerId?: number,
    ) => {
      const onHandle = Boolean(target.closest('.sheet-handle'));
      if (!onHandle && !target.closest('.results-head')) return false;
      if (!onHandle && target.closest('button, a, input, select, textarea, [role="tab"]')) return false;
      const rect = panel.getBoundingClientRect();
      drag = {
        kind,
        pointerId,
        startY: clientY,
        startHeight: rect.height,
        collapsedPx:
          collapsedHeightRef.current > 0
            ? collapsedHeightRef.current
            : Math.min(rect.height, Math.round(window.innerHeight * 0.66)),
        expandedPx: window.innerHeight,
        moved: false,
        lastY: clientY,
        lastT: performance.now(),
        velocity: 0,
        onHandle,
      };
      return true;
    };

    const move = (clientY: number) => {
      if (!drag) return false;
      const dy = clientY - drag.startY;
      if (!drag.moved) {
        if (Math.abs(dy) < 4) return true;
        drag.moved = true;
        setDragging(true);
      }
      const now = performance.now();
      const dt = now - drag.lastT;
      if (dt > 0) drag.velocity = (clientY - drag.lastY) / dt;
      drag.lastY = clientY;
      drag.lastT = now;
      const min = Math.min(drag.collapsedPx, drag.startHeight);
      const max = drag.expandedPx;
      const next = Math.max(min, Math.min(max, drag.startHeight - dy));
      panel.style.height = `${Math.round(next)}px`;
      return true;
    };

    const end = () => {
      if (!drag) return;
      const finished = drag;
      drag = null;
      const currentHeight = panel.getBoundingClientRect().height;
      setDragging(false);
      if (!finished.moved) {
        if (finished.onHandle) {
          suppressClickRef.current = true;
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 400);
          onToggleSheetRef.current();
        }
        return;
      }
      panel.style.height = '';
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 400);
      const midpoint = (finished.collapsedPx + finished.expandedPx) / 2;
      let wantExpanded = sheetExpandedRef.current;
      if (Math.abs(finished.velocity) > 0.45) wantExpanded = finished.velocity < 0;
      else wantExpanded = currentHeight > midpoint;
      if (wantExpanded !== sheetExpandedRef.current) onToggleSheetRef.current();
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      start(touch.clientY, event.target as HTMLElement, 'touch');
    };
    const onTouchMove = (event: TouchEvent) => {
      if (!drag || drag.kind !== 'touch') return;
      const touch = event.touches[0];
      if (!touch) return;
      if (move(touch.clientY) && event.cancelable) event.preventDefault();
    };
    const onTouchEnd = () => {
      if (drag && drag.kind === 'touch') end();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (start(event.clientY, event.target as HTMLElement, 'pointer', event.pointerId)) {
        try {
          panel.setPointerCapture(event.pointerId);
        } catch {
          // Window listeners still follow the pointer without capture.
        }
      }
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!drag || drag.kind !== 'pointer' || drag.pointerId !== event.pointerId) return;
      if (move(event.clientY) && event.cancelable) event.preventDefault();
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!drag || drag.kind !== 'pointer' || drag.pointerId !== event.pointerId) return;
      end();
    };

    panel.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchEnd);
    panel.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      panel.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      panel.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [isSheet]);

  function handleGrabberClick() {
    if (suppressClickRef.current) return;
    onToggleSheet();
  }

  function summary() {
    if (tab === 'rules') {
      const ruleName = STATE_RULE_BY_CODE[rulesStateCode]?.name;
      return {
        title: ruleName ? `${ruleName} state rules` : 'State camping rules',
        sub: 'Free camping, permits, and stay limits on state land',
      };
    }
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
      className={`results-panel results-panel--${mode}${sheetExpanded ? ' results-panel--expanded' : ''}${dragging ? ' results-panel--dragging' : ''}${hidden ? ' results-panel--hidden' : ''}`}
      aria-label="Campsite results"
      aria-hidden={hidden || undefined}
      inert={hidden || undefined}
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

        <div className="tabs" role="tablist" aria-label="Freecamp panels">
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
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'rules'}
            className={`tab${tab === 'rules' ? ' tab--active' : ''}`}
            onClick={() => onTabChange('rules')}
          >
            State rules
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
            {tab === 'rules'
              ? 'Open to see free camping, permit, and stay rules by state.'
              : `${status === 'ready' ? `${info.title} here. ` : ''}Open the list to filter campsites or see saved sites.`}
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

          <div className="results-scroll" role="tabpanel" ref={scrollRef}>
            {tab === 'explore' ? (
              renderExploreBody()
            ) : tab === 'saved' ? (
              renderSavedBody()
            ) : tab === 'pins' ? (
              renderPinsBody()
            ) : (
              <StateRulesPanel
                selectedCode={rulesStateCode}
                autoCode={autoRulesStateCode}
                viewCodes={viewStateCodes}
                onSelectState={onRulesStateChange}
              />
            )}

            <footer className="data-note">
              <InfoIcon size={17} />
              {tab === 'rules' ? (
                <p>
                  <strong>Rules checked {STATE_RULES_CHECKED}.</strong> This guide is a summary, not a legal document.
                  Fees, permits, closures, and stay limits change. Confirm with the state agency and the site manager
                  before you camp.
                </p>
              ) : (
                <p>
                  <strong>Free sites only.</strong> Freecamp hides any campsite with a fee or without a free listing.
                  Data can still be out of date, so check land rules and fire bans before you camp. Campsites come from
                  OpenStreetMap, USDA Forest Service, BLM (including no-fee campsite points), Arizona State Parks &
                  Trails, Recreation.gov federal campground data, and American Adventurer (davelalande.com, ODbL).
                </p>
              )}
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
