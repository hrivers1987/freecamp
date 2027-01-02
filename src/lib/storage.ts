import type { CampFilter, LandFilter, MapLayer, Site, SiteSource, SortBy } from '../types';

export const SAVED_KEY = 'freecamp.saved.v1';
export const PINS_KEY = 'freecamp.pins.v1';
export const LAYER_KEY = 'freecamp.layer.v1';
export const VIEW_KEY = 'freecamp.view.v1';
export const TIP_KEY = 'freecamp.tip.v1';

export interface SavedView {
  lat: number;
  lng: number;
  zoom: number;
  landFilter: LandFilter;
  campFilter: CampFilter;
  sortBy?: SortBy;
  areaLabel?: string;
}
const LAND_TYPES = new Set(['blm', 'national_forest', 'other_public', 'unknown']);
const CAMP_TYPES = new Set(['dispersed', 'primitive', 'campground', 'other']);

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function normalizeSource(value: unknown): SiteSource | null {
  if (!value || typeof value !== 'object') return null;
  const source = value as Record<string, unknown>;
  if (typeof source.id !== 'string' || !['osm', 'usfs', 'blm', 'fed', 'az', 'aa'].includes(source.id)) return null;
  return {
    id: source.id as SiteSource['id'],
    name: typeof source.name === 'string' ? source.name : 'Data source',
    recordId: typeof source.recordId === 'string' ? source.recordId : '',
    url: typeof source.url === 'string' ? source.url : '',
    datasetUrl: typeof source.datasetUrl === 'string' ? source.datasetUrl : '',
  };
}

export function normalizeSite(value: unknown): Site | null {
  if (!value || typeof value !== 'object') return null;
  const site = value as Record<string, unknown>;
  if (typeof site.id !== 'string' || !site.id) return null;
  if (typeof site.name !== 'string' || !site.name) return null;
  if (typeof site.lat !== 'number' || !Number.isFinite(site.lat)) return null;
  if (typeof site.lng !== 'number' || !Number.isFinite(site.lng)) return null;
  const sources = Array.isArray(site.sources)
    ? site.sources.map(normalizeSource).filter((source): source is SiteSource => source !== null)
    : [];
  const landType = typeof site.landType === 'string' && LAND_TYPES.has(site.landType) ? site.landType : 'unknown';
  const campType = typeof site.campType === 'string' && CAMP_TYPES.has(site.campType) ? site.campType : 'other';
  return {
    id: site.id,
    name: site.name,
    lat: site.lat,
    lng: site.lng,
    ...(typeof site.elevationFt === 'number' && Number.isFinite(site.elevationFt)
      ? { elevationFt: site.elevationFt }
      : {}),
    landType: landType as Site['landType'],
    landLabel: typeof site.landLabel === 'string' ? site.landLabel : 'Land manager not listed',
    agency: typeof site.agency === 'string' ? site.agency : 'Not listed in source',
    campType: campType as Site['campType'],
    campLabel: typeof site.campLabel === 'string' ? site.campLabel : 'Camp type not listed',
    feeStatus: site.feeStatus === 'free' ? 'free' : 'not_listed',
    feeText: typeof site.feeText === 'string' ? site.feeText : 'Fee not listed in source',
    description: typeof site.description === 'string' ? site.description : '',
    accessNotes: stringList(site.accessNotes),
    amenities: stringList(site.amenities),
    restrictions: stringList(site.restrictions),
    officialUrl: typeof site.officialUrl === 'string' ? site.officialUrl : '',
    websiteUrl: typeof site.websiteUrl === 'string' ? site.websiteUrl : '',
    sources,
    fetchedAt: typeof site.fetchedAt === 'string' ? site.fetchedAt : new Date().toISOString(),
    ...(site.custom === true ? { custom: true } : {}),
  };
}

export function loadSavedSites(): Site[] {
  try {
    const raw = window.localStorage.getItem(SAVED_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const sites = parsed
      .map(normalizeSite)
      .filter((site): site is Site => site !== null)
      .filter((site) => site.custom === true || site.feeStatus === 'free');
    const seen = new Set<string>();
    return sites.filter((site) => {
      if (seen.has(site.id)) return false;
      seen.add(site.id);
      return true;
    });
  } catch {
    return [];
  }
}

export function saveSavedSites(sites: Site[]): boolean {
  try {
    window.localStorage.setItem(SAVED_KEY, JSON.stringify(sites));
    return true;
  } catch {
    // Storage can be full or blocked (for example in private mode). The list still works for this visit.
    return false;
  }
}

function loadSiteList(key: string): Site[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const sites = parsed.map(normalizeSite).filter((site): site is Site => site !== null);
    const seen = new Set<string>();
    return sites.filter((site) => {
      if (seen.has(site.id)) return false;
      seen.add(site.id);
      return true;
    });
  } catch {
    return [];
  }
}

function saveSiteList(key: string, sites: Site[]): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(sites));
    return true;
  } catch {
    // Storage can be full or blocked (for example in private mode). The list still works for this visit.
    return false;
  }
}

export function loadPins(): Site[] {
  return loadSiteList(PINS_KEY).map((site) => ({ ...site, custom: true }));
}

export function savePins(sites: Site[]): boolean {
  return saveSiteList(PINS_KEY, sites);
}

export function loadMapLayer(): MapLayer {
  try {
    const raw = window.localStorage.getItem(LAYER_KEY);
    if (raw === 'satellite' || raw === 'terrain' || raw === 'map') return raw;
  } catch {
    // Ignore storage errors and use the default layer.
  }
  return 'map';
}

export function saveMapLayer(layer: MapLayer): void {
  try {
    window.localStorage.setItem(LAYER_KEY, layer);
  } catch {
    // Ignore storage errors.
  }
}

export function loadView(): SavedView | null {
  try {
    const raw = window.localStorage.getItem(VIEW_KEY);
    if (!raw) return null;
    const view = JSON.parse(raw) as Partial<SavedView>;
    if (typeof view.lat !== 'number' || typeof view.lng !== 'number' || typeof view.zoom !== 'number') return null;
    if (!Number.isFinite(view.lat) || !Number.isFinite(view.lng) || !Number.isFinite(view.zoom)) return null;
    // A damaged saved view must not leave the map on a blank part of the world or an invalid zoom.
    if (view.lat < -90 || view.lat > 90 || view.lng < -180 || view.lng > 180) return null;
    if (view.zoom < 4 || view.zoom > 18) return null;
    const landFilter =
      view.landFilter === 'all' || (typeof view.landFilter === 'string' && LAND_TYPES.has(view.landFilter))
        ? (view.landFilter as LandFilter)
        : 'all';
    const campFilter =
      view.campFilter === 'all' || (typeof view.campFilter === 'string' && CAMP_TYPES.has(view.campFilter))
        ? (view.campFilter as CampFilter)
        : 'all';
    return {
      lat: view.lat,
      lng: view.lng,
      zoom: view.zoom,
      landFilter,
      campFilter,
      sortBy: view.sortBy === 'name' ? 'name' : 'nearest',
      areaLabel: typeof view.areaLabel === 'string' ? view.areaLabel : '',
    };
  } catch {
    return null;
  }
}

export function saveView(view: SavedView): void {
  try {
    window.localStorage.setItem(VIEW_KEY, JSON.stringify(view));
  } catch {
    // Ignore storage errors.
  }
}

export function hasSeenTip(): boolean {
  try {
    return window.localStorage.getItem(TIP_KEY) === 'seen';
  } catch {
    return true;
  }
}

export function markTipSeen(): void {
  try {
    window.localStorage.setItem(TIP_KEY, 'seen');
  } catch {
    // Ignore storage errors.
  }
}
