import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BBox, CampFilter, GeocodeResult, LandFilter, LatLng, LoadStatus, MapLayer, PanelTab, Site, SortBy, SourceStatus } from './types';
import { AreaTooLargeError, fetchSites } from './lib/api';
import { bboxArea, distanceMiles, formatBBox, isFreeListed, sameBBox } from './lib/format';
import { isInUnitedStates, zoomForPlace } from './lib/geo';
import {
  hasSeenTip,
  loadMapLayer,
  loadPins,
  loadSavedSites,
  loadView,
  markTipSeen,
  saveMapLayer,
  savePins,
  saveSavedSites,
  saveView,
} from './lib/storage';
import { loadOfflineSites } from './lib/offline';
import { useMediaQuery } from './lib/useMediaQuery';
import { STATE_RULE_BY_CODE } from './data/stateRules';
import { findStateForPoint, statesInView } from './lib/states';
import { useStatesReady } from './lib/useStatesReady';
import { MapView, type MapHandle } from './components/MapView';
import { Brand } from './components/Brand';
import { SearchBar } from './components/SearchBar';
import { ResultsPanel } from './components/ResultsPanel';
import { DetailsPanel } from './components/DetailsPanel';
import { AddPinPanel } from './components/AddPinPanel';
import { PinPreview } from './components/PinPreview';
import { OfflinePanel } from './components/OfflinePanel';

const INITIAL_CENTER: [number, number] = [34.25, -111.33];
const INITIAL_ZOOM = 8;
const INITIAL_AREA_LABEL = 'Payson & Tonto National Forest, Arizona';
const MAX_BBOX_AREA = 60;
const MAX_BBOX_SPAN = 16;
const PAGE_SIZE = 60;
/** Shown in the rules tab before the map or boundary data is ready (the map starts in Utah). */
const FALLBACK_STATE_CODE = 'UT';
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
  const initialViewRef = useRef(loadView());
  const initialView = initialViewRef.current;
  const viewCenterRef = useRef({
    lat: initialView?.lat ?? INITIAL_CENTER[0],
    lng: initialView?.lng ?? INITIAL_CENTER[1],
    zoom: initialView?.zoom ?? INITIAL_ZOOM,
  });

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
  const [areaLabel, setAreaLabel] = useState(
    initialView ? initialView.areaLabel || 'Last viewed area' : INITIAL_AREA_LABEL,
  );
  const [searchMarker, setSearchMarker] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [landFilter, setLandFilter] = useState<LandFilter>(initialView?.landFilter ?? 'all');
  const [campFilter, setCampFilter] = useState<CampFilter>(initialView?.campFilter ?? 'all');
  const [sortBy, setSortBy] = useState<SortBy>(initialView?.sortBy ?? 'nearest');
  const [tab, setTab] = useState<PanelTab>('explore');
  const [selected, setSelected] = useState<Site | null>(null);
  const [previewSite, setPreviewSite] = useState<Site | null>(null);
  const [editingPin, setEditingPin] = useState<Site | null>(null);
  const [offlineOpen, setOfflineOpen] = useState(false);
  const [online, setOnline] = useState(true);
  const [usingOfflineData, setUsingOfflineData] = useState(false);
  const [showTip, setShowTip] = useState(() => !hasSeenTip());
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [rulesState, setRulesState] = useState<string | null>(null);

  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const toastKeyRef = useRef(0);
  const showToast = useCallback((text: string) => {
    toastKeyRef.current += 1;
    setToast({ text, key: toastKeyRef.current });
  }, []);
  const savedHydratedRef = useRef(false);
  const pinsHydratedRef = useRef(false);
  const storageWarning = 'Phone storage is blocked or full. Changes will be lost when you close the app.';

  /* ----------------------------- saved list ----------------------------- */

  useEffect(() => {
    if (!savedHydratedRef.current) {
      savedHydratedRef.current = true;
      return;
    }
    if (!saveSavedSites(saved)) showToast(storageWarning);
  }, [saved, showToast, storageWarning]);

  useEffect(() => {
    if (!pinsHydratedRef.current) {
      pinsHydratedRef.current = true;
      return;
    }
    if (!savePins(pins)) showToast(storageWarning);
  }, [pins, showToast, storageWarning]);

  useEffect(() => {
    saveMapLayer(mapLayer);
  }, [mapLayer]);

  const filtersRef = useRef({ landFilter, campFilter, sortBy, areaLabel });
  filtersRef.current = { landFilter, campFilter, sortBy, areaLabel };

  const saveCurrentView = useCallback(() => {
    saveView({ ...viewCenterRef.current, ...filtersRef.current });
  }, []);

  useEffect(() => {
    saveCurrentView();
  }, [landFilter, campFilter, sortBy, areaLabel, saveCurrentView]);

  const handleViewChange = useCallback(
    (lat: number, lng: number, zoom: number) => {
      viewCenterRef.current = { lat, lng, zoom };
      saveCurrentView();
    },
    [saveCurrentView],
  );

  useEffect(() => {
    setOnline(typeof navigator === 'undefined' ? true : navigator.onLine);
    const goOnline = () => {
      setOnline(true);
      // Reconnect: reload the live campsites if the map was showing an offline pack or an error.
      setReloadKey((value) => value + 1);
    };
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const dismissTip = useCallback(() => {
    markTipSeen();
    setShowTip(false);
  }, []);

  const savedIds = useMemo(() => new Set(saved.map((site) => site.id)), [saved]);

  /* -------------------------- map layer and pins ------------------------ */

  const changeMapLayer = useCallback((layer: MapLayer) => {
    setMapLayer(layer);
  }, []);

  const toggleAddMode = useCallback(() => {
    setAddMode((value) => {
      if (!value) {
        setSelected(null);
        setPreviewSite(null);
        // The list covers the map on phones, so close it before asking for a map tap.
        setSheetExpanded(false);
      }
      return !value;
    });
  }, []);

  // The list buttons must turn add mode on, even when add mode was already left on from the map.
  const startAddPin = useCallback(() => {
    setAddMode(true);
    setSelected(null);
    setPreviewSite(null);
    setSheetExpanded(false);
  }, []);

  const cancelPendingPin = useCallback(() => setPendingPin(null), []);

  const handleMapPick = useCallback((point: LatLng) => {
    setAddMode(false);
    setPendingPin(point);
  }, []);

  const movePin = useCallback((site: Site, point: LatLng) => {
    setPins((previous) =>
      previous.map((item) => (item.id === site.id ? { ...item, lat: point.lat, lng: point.lng } : item)),
    );
    setSaved((previous) =>
      previous.map((item) => (item.id === site.id ? { ...item, lat: point.lat, lng: point.lng } : item)),
    );
    setPreviewSite((previous) =>
      previous && previous.id === site.id ? { ...previous, lat: point.lat, lng: point.lng } : previous,
    );
    showToast(`Moved ${site.name}`);
  }, [showToast]);

  const savePin = useCallback(
    (name: string, notes: string) => {
      if (editingPin) {
        const targetId = editingPin.id;
        setPins((previous) =>
          previous.map((item) => (item.id === targetId ? { ...item, name, description: notes } : item)),
        );
        setSaved((previous) =>
          previous.map((item) => (item.id === targetId ? { ...item, name, description: notes } : item)),
        );
        setEditingPin(null);
        showToast('Pin updated');
        return;
      }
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
      showToast(`Pin saved: ${site.name}`);
    },
    [pendingPin, editingPin, showToast],
  );

  const deletePin = useCallback(
    (site: Site) => {
      setPins((previous) => previous.filter((item) => item.id !== site.id));
      setSaved((previous) => previous.filter((item) => item.id !== site.id));
      setSelected((previous) => (previous?.id === site.id ? null : previous));
      showToast(`Removed ${site.name}`);
    },
    [showToast],
  );
  /* ----------------------------- state rules ---------------------------- */

  const statesReady = useStatesReady(tab === 'rules' || selected !== null);

  const autoRulesState = useMemo(() => {
    if (!bbox || !statesReady) return null;
    const hit = findStateForPoint((bbox.s + bbox.n) / 2, (bbox.w + bbox.e) / 2);
    return hit && STATE_RULE_BY_CODE[hit.code] ? hit.code : null;
  }, [bbox, statesReady]);

  const viewStateCodes = useMemo(
    () => (bbox && statesReady ? statesInView(bbox, 4).map((state) => state.code) : []),
    [bbox, statesReady],
  );

  const rulesStateCode = useMemo(() => {
    if (rulesState && STATE_RULE_BY_CODE[rulesState]) return rulesState;
    return autoRulesState ?? viewStateCodes[0] ?? FALLBACK_STATE_CODE;
  }, [rulesState, autoRulesState, viewStateCodes]);

  const toggleSave = useCallback(
    (site: Site) => {
      const exists = saved.some((item) => item.id === site.id);
      if (exists) {
        setSaved(saved.filter((item) => item.id !== site.id));
        showToast(`Removed ${site.name} from saved`);
      } else {
        setSaved([site, ...saved]);
        showToast(`Saved ${site.name}`);
      }
    },
    [saved, showToast],
  );

  /* ------------------------------- toast -------------------------------- */

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Close a pin preview card when the mobile list opens over the map.
  useEffect(() => {
    if (sheetExpanded) setPreviewSite(null);
  }, [sheetExpanded]);

  /* --------------------------- load campsites --------------------------- */

  useEffect(() => {
    if (!bbox) return undefined;

    if (isAreaTooLarge(bbox)) {
      setStatus('needs-zoom');
      setError('');
      setSites([]);
      setSources([]);
      setLoadedBBox(null);
      setUsingOfflineData(false);
      return undefined;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setStatus('loading');
      setError('');
      fetchSites(bbox, controller.signal)
        .then((data) => {
          if (controller.signal.aborted) return;
          setSites(data.sites.filter(isFreeListed));
          setSources(data.sources);
          setLoadedBBox({ w: data.bbox[0], s: data.bbox[1], e: data.bbox[2], n: data.bbox[3] });
          setStatus('ready');
          setUsingOfflineData(false);
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted || (err as Error).name === 'AbortError') return;
          if (err instanceof AreaTooLargeError) {
            setStatus('needs-zoom');
            setError('');
            setSites([]);
            setSources([]);
            setLoadedBBox(null);
            setUsingOfflineData(false);
            return;
          }
          // No connection, or the server could not be reached: use every saved offline pack that overlaps this view.
          const offlineData = loadOfflineSites();
          const overlapping = offlineData.filter(
            (snapshot) =>
              bbox.w <= snapshot.bbox[2] &&
              bbox.e >= snapshot.bbox[0] &&
              bbox.s <= snapshot.bbox[3] &&
              bbox.n >= snapshot.bbox[1],
          );
          if (overlapping.length > 0) {
            const byId = new Map<string, Site>();
            for (const snapshot of overlapping) {
              for (const site of snapshot.sites) {
                if (
                  !isFreeListed(site) ||
                  site.lat < bbox.s ||
                  site.lat > bbox.n ||
                  site.lng < bbox.w ||
                  site.lng > bbox.e
                ) {
                  continue;
                }
                if (!byId.has(site.id)) byId.set(site.id, site);
              }
            }
            const mergedBBox = overlapping.reduce(
              (acc, snapshot) => ({
                w: Math.min(acc.w, snapshot.bbox[0]),
                s: Math.min(acc.s, snapshot.bbox[1]),
                e: Math.max(acc.e, snapshot.bbox[2]),
                n: Math.max(acc.n, snapshot.bbox[3]),
              }),
              {
                w: overlapping[0].bbox[0],
                s: overlapping[0].bbox[1],
                e: overlapping[0].bbox[2],
                n: overlapping[0].bbox[3],
              },
            );
            setSites([...byId.values()]);
            setSources([]);
            setLoadedBBox(mergedBBox);
            setStatus('ready');
            setError('');
            setUsingOfflineData(true);
            return;
          }
          setStatus('error');
          setError((err as Error).message || 'Could not load campsites. Try again.');
          setSites([]);
          setSources([]);
          setLoadedBBox(null);
          setUsingOfflineData(false);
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
    setPreviewSite(null);
  }, []);

  const closeDetails = useCallback(() => setSelected(null), []);

  const pickPlace = useCallback((result: GeocodeResult) => {
    setSelected(null);
    setPreviewSite(null);
    setAddMode(false);
    setUserLocation(null);
    setTab('explore');
    setSheetExpanded(false);
    setSearchMarker({ lat: result.lat, lng: result.lon, label: result.name });
    setAreaLabel(`Near ${result.name}`);
    mapRef.current?.flyTo(result.lat, result.lon, zoomForPlace(result));
  }, []);

  const pickCoordinates = useCallback((lat: number, lng: number) => {
    setSelected(null);
    setPreviewSite(null);
    setAddMode(false);
    setUserLocation(null);
    setTab('explore');
    setSheetExpanded(false);
    setSearchMarker({ lat, lng, label: 'Searched coordinates' });
    setAreaLabel('Near searched coordinates');
    mapRef.current?.flyTo(lat, lng, 10);
  }, []);

  const nearMe = useCallback(() => {
    if (geoBusy) return;
    // Tapping Near me leaves add mode and the pin preview, even if location is slow or refused.
    setAddMode(false);
    setPreviewSite(null);
    if (!('geolocation' in navigator)) {
      showToast('This browser cannot share your location. Search for a place instead.');
      return;
    }
    setGeoBusy(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeoBusy(false);
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        if (!isInUnitedStates(lat, lng)) {
          showToast('You appear to be outside the United States. Freecamp covers US campsites.');
          return;
        }
        setUserLocation({ lat, lng });
        setSelected(null);
        setPreviewSite(null);
        setAddMode(false);
        setSortBy('nearest');
        setTab('explore');
        setSheetExpanded(false);
        setSearchMarker({ lat, lng, label: 'Your location' });
        setAreaLabel('Near your location');
        mapRef.current?.flyTo(lat, lng, 10);
        showToast('Showing campsites nearest to you first');
      },
      (geoError) => {
        setGeoBusy(false);
        if (geoError.code === geoError.PERMISSION_DENIED) {
          showToast('Location permission was denied. Allow it in your phone settings or browser, or search for a place.');
        } else if (geoError.code === geoError.POSITION_UNAVAILABLE) {
          showToast('Your location is not available right now. Search for a place instead.');
        } else if (geoError.code === geoError.TIMEOUT) {
          showToast('The location request timed out. Try again.');
        } else {
          showToast('Could not get your location. Search for a place instead.');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 },
    );
  }, [geoBusy, showToast]);

  const retryLoad = useCallback(() => {
    setError('');
    if (sites.length === 0) setStatus('loading');
    setReloadKey((value) => value + 1);
  }, [sites.length]);

  const zoomIn = useCallback(() => {
    // One tap must leave the too-large view even on a tall phone screen.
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
    const list = [...filteredSites];
    if (sortBy === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
      return list;
    }
    const reference: LatLng =
      userLocation ??
      (bbox
        ? { lat: (bbox.s + bbox.n) / 2, lng: (bbox.w + bbox.e) / 2 }
        : { lat: INITIAL_CENTER[0], lng: INITIAL_CENTER[1] });
    list.sort(
      (a, b) =>
        distanceMiles(reference, { lat: a.lat, lng: a.lng }) -
        distanceMiles(reference, { lat: b.lat, lng: b.lng }),
    );
    return list;
  }, [filteredSites, userLocation, bbox, sortBy]);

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
      setPreviewSite(null);
      setSelected(site);
      const isLoaded = sites.some((item) => item.id === site.id);
      if (!isLoaded) {
        setAreaLabel(site.custom ? 'Near your pin' : `Near ${site.name}`);
        // Your own pin already has a pin on the map. Do not put a search dot under it.
        setSearchMarker(site.custom ? null : { lat: site.lat, lng: site.lng, label: site.name });
      }
      mapRef.current?.flyToSite(site);
    },
    [sites],
  );

  // A tap on a map pin opens a small preview card first, with quick actions.
  const openFromMap = useCallback((site: Site) => {
    setSelected(null);
    setPreviewSite(site);
    mapRef.current?.flyToSite(site);
  }, []);

  const openDetailsFromPreview = useCallback((site: Site) => {
    setPreviewSite(null);
    setSelected(site);
  }, []);

  const closePreview = useCallback(() => setPreviewSite(null), []);

  const changeTab = useCallback(
    (next: PanelTab) => {
      setPreviewSite(null);
      if (next === 'rules' && tab !== 'rules') setRulesState(null);
      setTab(next);
      if (isMobile) setSheetExpanded(true);
    },
    [isMobile, tab],
  );

  const openStateRules = useCallback(
    (code: string) => {
      setRulesState(code);
      setSelected(null);
      setTab('rules');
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
      selectedSiteId={selectedId ?? previewSite?.id ?? null}
      searchMarker={searchMarker}
      pendingPin={pendingPin}
      addMode={addMode}
      mapLayer={mapLayer}
      onMapLayerChange={changeMapLayer}
      onToggleAddMode={toggleAddMode}
      onOpenOffline={() => {
        setAddMode(false);
        setOfflineOpen(true);
      }}
      onMapPick={handleMapPick}
      onMapClick={closePreview}
      onSelectSite={openFromMap}
      onMovePin={movePin}
      onBoundsChange={handleBoundsChange}
      onViewChange={handleViewChange}
      onUserMove={handleUserMove}
      initialCenter={[viewCenterRef.current.lat, viewCenterRef.current.lng]}
      initialZoom={viewCenterRef.current.zoom}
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
    onAddPin: startAddPin,
    sortBy,
    onSortChange: setSortBy,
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
    rulesStateCode,
    viewStateCodes,
    autoRulesStateCode: autoRulesState,
    onRulesStateChange: setRulesState,
  };

  const showMapMessage = status === 'needs-zoom' || (status === 'error' && sites.length === 0);
  const modalOpen = Boolean(selectedForPanel || pendingPin || editingPin || offlineOpen);
  const showFirstTip =
    showTip && online && !selectedForPanel && !sheetExpanded && !previewSite && !offlineOpen && !pendingPin && !editingPin;
  const offlineText = online
    ? 'Offline map in use. Saved sites and your pins still work.'
    : 'Offline. Saved sites and your pins still work.';

  return (
    <>
      <div className="app-root" inert={modalOpen || undefined} aria-hidden={modalOpen || undefined}>
        {isMobile ? (
          <div
            className={`app app--mobile${previewSite ? ' app--previewing' : ''}${showFirstTip ? ' app--tipping' : ''}${sheetExpanded ? ' app--sheet-expanded' : ''}`}
          >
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
                    offline={!online}
                  />
                  {(!online || usingOfflineData) && !selectedForPanel && (
                    <div className="offline-badge offline-badge--mobile" role="status">
                      {offlineText}
                    </div>
                  )}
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

            <ResultsPanel
              {...resultsPanelProps}
              mode="sheet"
              sheetExpanded={sheetExpanded}
              hidden={Boolean(selectedForPanel)}
              onToggleSheet={toggleSheet}
            />
          </div>
        ) : (
          <div className={`app app--desktop${previewSite ? ' app--previewing' : ''}`}>
            <aside className="sidebar" aria-label="Search and campsite list">
              <div className="sidebar-head">
                <Brand />
                <SearchBar
                  onPickPlace={pickPlace}
                  onPickCoordinates={pickCoordinates}
                  onNearMe={nearMe}
                  geoBusy={geoBusy}
                  offline={!online}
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
      </div>

      {selectedForPanel && (
        <DetailsPanel
          site={selectedForPanel}
          saved={savedIds.has(selectedForPanel.id)}
          inert={Boolean(pendingPin || editingPin)}
          onClose={closeDetails}
          onToggleSave={toggleSave}
          onDeletePin={deletePin}
          onEditPin={(site) => setEditingPin(site)}
          onOpenStateRules={openStateRules}
        />
      )}

      {previewSite && !selectedForPanel && (
        <PinPreview
          site={previewSite}
          saved={savedIds.has(previewSite.id)}
          userLocation={userLocation}
          onSave={toggleSave}
          onDetails={openDetailsFromPreview}
          onClose={closePreview}
        />
      )}

      {pendingPin && (
        <AddPinPanel point={pendingPin} onSave={savePin} onCancel={cancelPendingPin} />
      )}

      {editingPin && (
        <AddPinPanel
          point={{ lat: editingPin.lat, lng: editingPin.lng }}
          initialName={editingPin.name}
          initialNotes={editingPin.description}
          heading="Edit pin"
          submitLabel="Save changes"
          onSave={savePin}
          onCancel={() => setEditingPin(null)}
        />
      )}

      {offlineOpen && (
        <OfflinePanel
          bbox={bbox}
          zoom={viewCenterRef.current.zoom}
          layer={mapLayer}
          sites={status === 'ready' ? sites : []}
          sitesLoading={status === 'loading'}
          areaLabel={areaLabel}
          online={online}
          onClose={() => setOfflineOpen(false)}
          onAllPacksRemoved={() => setReloadKey((value) => value + 1)}
        />
      )}

      {showFirstTip && (
        <div className="first-tip" role="status">
          <p>
            Tap a pin for details. Use the buttons on the map to change the map type, add your own campsite,
            or save the map for offline use.
          </p>
          <button type="button" className="btn btn--primary" onClick={dismissTip}>
            Got it
          </button>
        </div>
      )}

      {!isMobile && (!online || usingOfflineData) && !selectedForPanel && (
        <div className="offline-badge offline-badge--desktop" role="status">
          {offlineText}
        </div>
      )}

      {toast && (
        <div
          className={`toast${isMobile ? ' toast--mobile' : ''}${sheetExpanded ? ' toast--expanded' : ''}${previewSite ? ' toast--preview' : ''}`}
          role="status"
          aria-live="polite"
          data-key={toast.key}
        >
          {toast.text}
        </div>
      )}
    </>
  );
}
