import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BBox, CampFilter, GeocodeResult, LandFilter, LatLng, LoadStatus, MapLayer, PanelTab, Site, SourceStatus } from './types';
import { AreaTooLargeError, fetchSites } from './lib/api';
import { bboxArea, distanceMiles, formatBBox, sameBBox } from './lib/format';
import { isInUnitedStates, zoomForPlace } from './lib/geo';
import { loadMapLayer, loadPins, loadSavedSites, saveMapLayer, savePins, saveSavedSites } from './lib/storage';
import { useMediaQuery } from './lib/useMediaQuery';
import { MapView, type MapHandle } from './components/MapView';
import { Brand } from './components/Brand';
import { SearchBar } from './components/SearchBar';
import { ResultsPanel } from './components/ResultsPanel';
import { DetailsPanel } from './components/DetailsPanel';
import { AddPinPanel } from './components/AddPinPanel';

const INITIAL_CENTER: [number, number] = [34.25, -111.33];
const INITIAL_ZOOM = 8;
const INITIAL_AREA_LABEL = 'Payson & Tonto National Forest, Arizona';
const MAX_BBOX_AREA = 60;
const MAX_BBOX_SPAN = 16;
const PAGE_SIZE = 60;
const MOBILE_QUERY = '(max-width: 899px)';

function isAreaTooLarge(bbox: BBox): boolean {
  const width = bbox.e - bbox.w;
  const height = bbox.n - bbox.s;
  return bboxArea(bbox) > MAX_BBOX_AREA || width > MAX_BBOX_SPAN || height > MAX_BBOX_SPAN;
}

interface CoveragePillProps {
  label: string;
  status: LoadStatus;
  loadedBBox: BBox | null;
}

function CoveragePill({ label, status, loadedBBox }: CoveragePillProps) {
  let detail: string;
  if (status === 'needs-zoom') detail = 'Zoom in to load campsites';
  else if (status === 'error') detail = 'Campsites could not be loaded';
  else if (status === 'loading') detail = 'Loading campsites for this view…';
  else if (loadedBBox) detail = `Loaded area: ${formatBBox(loadedBBox)}`;
  else detail = 'Waiting for the map';

  return (
    <div className={`coverage coverage--${status}`} role="status" aria-live="polite">
      <div className="coverage__top">
        <span className="coverage__pin" aria-hidden="true" />
        <span className="coverage__label">{label}</span>
        {status === 'loading' && <span className="coverage__spinner" aria-hidden="true" />}
      </div>
      <div className="coverage__detail">{detail}</div>
    </div>
  );
}

function MapMessage({
  kind,
  error,
  onZoomIn,
  onRetry,
}: {
  kind: 'needs-zoom' | 'error';
  error: string;
  onZoomIn: () => void;
  onRetry: () => void;
}) {
  return (
    <div className={`map-message${kind === 'error' ? ' map-message--error' : ''}`} role="status">
      <h2>{kind === 'needs-zoom' ? 'Zoom in to load campsites' : 'Could not load campsites'}</h2>
      <p>
        {kind === 'needs-zoom'
          ? 'This map view is too large. Zoom in, or search for a place or coordinates.'
          : error || 'The data sources could not be reached. Try again.'}
      </p>
      {kind === 'needs-zoom' ? (
        <button type="button" className="btn btn--primary" onClick={onZoomIn}>
          Zoom in
        </button>
      ) : (
        <button type="button" className="btn btn--primary" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export default function App() {
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const mapRef = useRef<MapHandle>(null);

  const [saved, setSaved] = useState<Site[]>(() => loadSavedSites());
  const [pins, setPins] = useState<Site[]>(() => loadPins());
  const [mapLayer, setMapLayer] = useState<MapLayer>(() => loadMapLayer());
  const [addMode, setAddMode] = useState(false);
  const [pendingPin, setPendingPin] = useState<LatLng | null>(null);
  const [sites, setSites] = useState<Site[]>([]);
  const [sources, setSources] = useState<SourceStatus[]>([]);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [error, setError] = useState('');
  const [bbox, setBbox] = useState<BBox | null>(null);
  const [loadedBBox, setLoadedBBox] = useState<BBox | null>(null);
  const [areaLabel, setAreaLabel] = useState(INITIAL_AREA_LABEL);
  const [searchMarker, setSearchMarker] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [landFilter, setLandFilter] = useState<LandFilter>('all');
  const [campFilter, setCampFilter] = useState<CampFilter>('all');
  const [tab, setTab] = useState<PanelTab>('explore');
  const [selected, setSelected] = useState<Site | null>(null);
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);
  const [toast, setToast] = useState('');

  /* ----------------------------- saved list ----------------------------- */

  useEffect(() => {
    saveSavedSites(saved);
  }, [saved]);

  useEffect(() => {
    savePins(pins);
  }, [pins]);

  useEffect(() => {
    saveMapLayer(mapLayer);
  }, [mapLayer]);

  const savedIds = useMemo(() => new Set(saved.map((site) => site.id)), [saved]);

  /* -------------------------- map layer and pins ------------------------ */

  const changeMapLayer = useCallback((layer: MapLayer) => {
    setMapLayer(layer);
  }, []);

  const toggleAddMode = useCallback(() => {
    setAddMode((value) => {
      if (!value) setSelected(null);
      return !value;
    });
  }, []);

  const cancelPendingPin = useCallback(() => setPendingPin(null), []);

  const handleMapPick = useCallback((point: LatLng) => {
    setAddMode(false);
    setPendingPin(point);
  }, []);

  const savePin = useCallback(
    (name: string, notes: string) => {
      if (!pendingPin) return;
      const site: Site = {
        id: `pin-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        name,
        lat: pendingPin.lat,
        lng: pendingPin.lng,
        landType: 'unknown',
        landLabel: 'Added by you',
        agency: 'Added by you',
        campType: 'other',
        campLabel: 'Your pin',
        feeStatus: 'not_listed',
        feeText: 'Not listed',
        description: notes,
        accessNotes: [],
        amenities: [],
        restrictions: [],
        officialUrl: '',
        websiteUrl: '',
        sources: [],
        fetchedAt: new Date().toISOString(),
        custom: true,
      };
      setPins((previous) => [site, ...previous]);
      setPendingPin(null);
      setSelected(site);
      setToast(`Pin saved: ${site.name}`);
    },
    [pendingPin],
  );

  const deletePin = useCallback(
    (site: Site) => {
      setPins((previous) => previous.filter((item) => item.id !== site.id));
      setSelected((previous) => (previous?.id === site.id ? null : previous));
      setToast(`Removed ${site.name}`);
    },
    [],
  );

  const toggleSave = useCallback(
    (site: Site) => {
      const exists = saved.some((item) => item.id === site.id);
      if (exists) {
        setSaved(saved.filter((item) => item.id !== site.id));
        setToast(`Removed ${site.name} from saved`);
      } else {
        setSaved([site, ...saved]);
        setToast(`Saved ${site.name}`);
      }
    },
    [saved],
  );

  /* ------------------------------- toast -------------------------------- */

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  /* --------------------------- load campsites --------------------------- */

  useEffect(() => {
    if (!bbox) return undefined;

    if (isAreaTooLarge(bbox)) {
      setStatus('needs-zoom');
      setError('');
      setSites([]);
      setSources([]);
      setLoadedBBox(null);
      return undefined;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setStatus('loading');
      setError('');
      fetchSites(bbox, controller.signal)
        .then((data) => {
          if (controller.signal.aborted) return;
          setSites(data.sites);
          setSources(data.sources);
          setLoadedBBox({ w: data.bbox[0], s: data.bbox[1], e: data.bbox[2], n: data.bbox[3] });
          setStatus('ready');
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted || (err as Error).name === 'AbortError') return;
          if (err instanceof AreaTooLargeError) {
            setStatus('needs-zoom');
            setError('');
            setSites([]);
            setSources([]);
            setLoadedBBox(null);
            return;
          }
          setStatus('error');
          setError((err as Error).message || 'Could not load campsites. Try again.');
          setSites([]);
          setSources([]);
          setLoadedBBox(null);
        });
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [bbox, reloadKey]);

  /* ------------------------- map and search actions --------------------- */

  const handleBoundsChange = useCallback((next: BBox) => {
    setBbox((previous) => (sameBBox(previous, next) ? previous : next));
  }, []);

  const handleUserMove = useCallback(() => {
    setAreaLabel('Current map view');
    setSearchMarker(null);
  }, []);

  const closeDetails = useCallback(() => setSelected(null), []);

  const pickPlace = useCallback((result: GeocodeResult) => {
    setSelected(null);
    setTab('explore');
    setSheetExpanded(false);
    setSearchMarker({ lat: result.lat, lng: result.lon, label: result.name });
    setAreaLabel(`Near ${result.name}`);
    mapRef.current?.flyTo(result.lat, result.lon, zoomForPlace(result));
  }, []);

  const pickCoordinates = useCallback((lat: number, lng: number) => {
    setSelected(null);
    setTab('explore');
    setSheetExpanded(false);
    setSearchMarker({ lat, lng, label: 'Searched coordinates' });
    setAreaLabel('Near searched coordinates');
    mapRef.current?.flyTo(lat, lng, 10);
  }, []);

  const nearMe = useCallback(() => {
    if (geoBusy) return;
    if (!('geolocation' in navigator)) {
      setToast('This browser cannot share your location. Search for a place instead.');
      return;
    }
    setGeoBusy(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeoBusy(false);
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        if (!isInUnitedStates(lat, lng)) {
          setToast('You appear to be outside the United States. Freecamp covers US campsites.');
          return;
        }
        setUserLocation({ lat, lng });
        setSelected(null);
        setTab('explore');
        setSheetExpanded(false);
        setSearchMarker({ lat, lng, label: 'Your location' });
        setAreaLabel('Near your location');
        mapRef.current?.flyTo(lat, lng, 10);
        setToast('Showing campsites nearest to you first');
      },
      (geoError) => {
        setGeoBusy(false);
        if (geoError.code === geoError.PERMISSION_DENIED) {
          setToast('Location permission was denied. Allow it in your browser, or search for a place.');
        } else if (geoError.code === geoError.POSITION_UNAVAILABLE) {
          setToast('Your location is not available right now. Search for a place instead.');
        } else if (geoError.code === geoError.TIMEOUT) {
          setToast('The location request timed out. Try again.');
        } else {
          setToast('Could not get your location. Search for a place instead.');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 },
    );
  }, [geoBusy]);

  const retryLoad = useCallback(() => {
    setError('');
    if (sites.length === 0) setStatus('loading');
    setReloadKey((value) => value + 1);
  }, [sites.length]);

  const zoomIn = useCallback(() => {
    mapRef.current?.zoomIn();
  }, []);

  /* ------------------------- filtering and lists ------------------------ */

  const filtersActive = landFilter !== 'all' || campFilter !== 'all';

  const filteredSites = useMemo(
    () =>
      sites.filter(
        (site) =>
          (landFilter === 'all' || site.landType === landFilter) &&
          (campFilter === 'all' || site.campType === campFilter),
      ),
    [sites, landFilter, campFilter],
  );

  const orderedSites = useMemo(() => {
    if (!userLocation) return filteredSites;
    return [...filteredSites].sort(
      (a, b) =>
        distanceMiles(userLocation, { lat: a.lat, lng: a.lng }) -
        distanceMiles(userLocation, { lat: b.lat, lng: b.lng }),
    );
  }, [filteredSites, userLocation]);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [sites, landFilter, campFilter, userLocation, tab]);

  const visibleSites = useMemo(() => orderedSites.slice(0, visibleLimit), [orderedSites, visibleLimit]);

  const selectedForPanel = useMemo(() => {
    if (!selected) return null;
    return (
      sites.find((site) => site.id === selected.id) ??
      pins.find((site) => site.id === selected.id) ??
      saved.find((site) => site.id === selected.id) ??
      selected
    );
  }, [selected, sites, pins, saved]);

  const selectedId = selectedForPanel?.id ?? null;

  const openFromList = useCallback(
    (site: Site) => {
      setSelected(site);
      if (isMobile) setSheetExpanded(false);
      const isLoaded = sites.some((item) => item.id === site.id);
      if (!isLoaded) {
        setAreaLabel(`Near ${site.name}`);
        setSearchMarker({ lat: site.lat, lng: site.lng, label: site.name });
      }
      mapRef.current?.flyToSite(site);
    },
    [isMobile, sites],
  );

  const openFromMap = useCallback((site: Site) => {
    setSelected(site);
  }, []);

  const changeTab = useCallback(
    (next: PanelTab) => {
      setTab(next);
      if (isMobile) setSheetExpanded(true);
    },
    [isMobile],
  );

  const clearFilters = useCallback(() => {
    setLandFilter('all');
    setCampFilter('all');
  }, []);

  const showMore = useCallback(() => setVisibleLimit((value) => value + PAGE_SIZE), []);

  const toggleSheet = useCallback(() => setSheetExpanded((value) => !value), []);

  /* ------------------------------- render ------------------------------- */

  const mapElement = (
    <MapView
      ref={mapRef}
      sites={filteredSites}
      customPins={pins}
      selectedSiteId={selectedId}
      searchMarker={searchMarker}
      pendingPin={pendingPin}
      addMode={addMode}
      mapLayer={mapLayer}
      onMapLayerChange={changeMapLayer}
      onToggleAddMode={toggleAddMode}
      onMapPick={handleMapPick}
      onSelectSite={openFromMap}
      onBoundsChange={handleBoundsChange}
      onUserMove={handleUserMove}
      initialCenter={INITIAL_CENTER}
      initialZoom={INITIAL_ZOOM}
    />
  );

  const resultsPanelProps = {
    tab,
    onTabChange: changeTab,
    status,
    error,
    sites,
    visibleSites,
    exploreTotal: filteredSites.length,
    savedSites: saved,
    savedIds,
    pins,
    onAddPin: toggleAddMode,
    selectedId,
    landFilter,
    campFilter,
    filtersActive,
    onLandFilter: setLandFilter,
    onCampFilter: setCampFilter,
    onClearFilters: clearFilters,
    onOpenSite: openFromList,
    onToggleSave: toggleSave,
    onShowMore: showMore,
    onRetry: retryLoad,
    onZoomIn: zoomIn,
    sources,
    userLocation,
  };

  const showMapMessage = status === 'needs-zoom' || (status === 'error' && sites.length === 0);

  return (
    <>
      {isMobile ? (
        <div className="app app--mobile">
          <main className="map-pane">
            {mapElement}
            <div className="mobile-top">
              <div className="mobile-top__card">
                <Brand compact />
                <SearchBar
                  onPickPlace={pickPlace}
                  onPickCoordinates={pickCoordinates}
                  onNearMe={nearMe}
                  geoBusy={geoBusy}
                />
              </div>
              <CoveragePill label={areaLabel} status={status} loadedBBox={loadedBBox} />
            </div>
            {showMapMessage && (
              <MapMessage
                kind={status === 'needs-zoom' ? 'needs-zoom' : 'error'}
                error={error}
                onZoomIn={zoomIn}
                onRetry={retryLoad}
              />
            )}
          </main>

          {!selectedForPanel && (
            <ResultsPanel
              {...resultsPanelProps}
              mode="sheet"
              sheetExpanded={sheetExpanded}
              onToggleSheet={toggleSheet}
            />
          )}
        </div>
      ) : (
        <div className="app app--desktop">
          <aside className="sidebar" aria-label="Search and campsite list">
            <div className="sidebar-head">
              <Brand />
              <SearchBar
                onPickPlace={pickPlace}
                onPickCoordinates={pickCoordinates}
                onNearMe={nearMe}
                geoBusy={geoBusy}
              />
            </div>
            <ResultsPanel
              {...resultsPanelProps}
              mode="sidebar"
              sheetExpanded={false}
              onToggleSheet={toggleSheet}
            />
          </aside>
          <main className="map-pane">
            {mapElement}
            <CoveragePill label={areaLabel} status={status} loadedBBox={loadedBBox} />
            {showMapMessage && (
              <MapMessage
                kind={status === 'needs-zoom' ? 'needs-zoom' : 'error'}
                error={error}
                onZoomIn={zoomIn}
                onRetry={retryLoad}
              />
            )}
          </main>
        </div>
      )}

      {selectedForPanel && (
        <DetailsPanel
          site={selectedForPanel}
          saved={savedIds.has(selectedForPanel.id)}
          onClose={closeDetails}
          onToggleSave={toggleSave}
          onDeletePin={deletePin}
        />
      )}

      {pendingPin && (
        <AddPinPanel point={pendingPin} onSave={savePin} onCancel={cancelPendingPin} />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </>
  );
}
