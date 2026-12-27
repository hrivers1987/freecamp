import type { MapLayer, Site, SiteSource } from '../types';

export const SAVED_KEY = 'freecamp.saved.v1';
export const PINS_KEY = 'freecamp.pins.v1';
export const LAYER_KEY = 'freecamp.layer.v1';
const LAND_TYPES = new Set(['blm', 'national_forest', 'other_public', 'unknown']);
const CAMP_TYPES = new Set(['dispersed', 'primitive', 'campground', 'other']);

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function normalizeSource(value: unknown): SiteSource | null {
  if (!value || typeof value !== 'object') return null;
  const source = value as Record<string, unknown>;
  if (typeof source.id !== 'string' || !['osm', 'usfs', 'blm'].includes(source.id)) return null;
  return {
    id: source.id as SiteSource['id'],
    name: typeof source.name === 'string' ? source.name : 'Data source',
    recordId: typeof source.recordId === 'string' ? source.recordId : '',
    url: typeof source.url === 'string' ? source.url : '',
    datasetUrl: typeof source.datasetUrl === 'string' ? source.datasetUrl : '',
  };
}

function normalizeSite(value: unknown): Site | null {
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

export function saveSavedSites(sites: Site[]): void {
  try {
    window.localStorage.setItem(SAVED_KEY, JSON.stringify(sites));
  } catch {
    // Storage can be full or blocked (for example in private mode). The list still works for this visit.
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

function saveSiteList(key: string, sites: Site[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(sites));
  } catch {
    // Storage can be full or blocked (for example in private mode). The list still works for this visit.
  }
}

export function loadPins(): Site[] {
  return loadSiteList(PINS_KEY).map((site) => ({ ...site, custom: true }));
}

export function savePins(sites: Site[]): void {
  saveSiteList(PINS_KEY, sites);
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
