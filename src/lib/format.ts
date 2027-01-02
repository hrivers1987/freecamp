import type {
  BBox,
  CampFilter,
  CampType,
  LandFilter,
  LandType,
  LatLng,
  Site,
  SiteSource,
} from '../types';

export const LAND_COLORS: Record<LandType, string> = {
  blm: '#b45309',
  national_forest: '#1f6b45',
  other_public: '#0f766e',
  unknown: '#5b6470',
};

export const LAND_SHORT: Record<LandType, string> = {
  blm: 'BLM',
  national_forest: 'National Forest',
  other_public: 'Other public land',
  unknown: 'Land not listed',
};

export const LAND_LONG: Record<LandType, string> = {
  blm: 'BLM public land',
  national_forest: 'National Forest',
  other_public: 'Other public land',
  unknown: 'Land manager not listed',
};

export const CAMP_SHORT: Record<CampType, string> = {
  dispersed: 'Dispersed',
  primitive: 'Primitive / basic',
  campground: 'Campground / group',
  other: 'Type not listed',
};

export const LAND_FILTERS: { value: LandFilter; label: string }[] = [
  { value: 'all', label: 'All land' },
  { value: 'blm', label: 'BLM' },
  { value: 'national_forest', label: 'National Forest' },
  { value: 'other_public', label: 'Other public land' },
  { value: 'unknown', label: 'Land not listed' },
];

export const CAMP_FILTERS: { value: CampFilter; label: string }[] = [
  { value: 'all', label: 'All types' },
  { value: 'dispersed', label: 'Dispersed' },
  { value: 'primitive', label: 'Primitive / basic' },
  { value: 'campground', label: 'Campground' },
  { value: 'other', label: 'Type not listed' },
];

export const SOURCE_SHORT: Record<string, string> = {
  osm: 'OpenStreetMap',
  usfs: 'USFS',
  blm: 'BLM',
  fed: 'Recreation.gov',
  az: 'Arizona Parks',
  aa: 'American Adventurer',
};

// Freecamp only shows campsites listed as free. User-added pins always stay.
export function isFreeListed(site: Pick<Site, 'feeStatus' | 'custom'>): boolean {
  return site.custom === true || site.feeStatus === 'free';
}

export function formatCoords(lat: number, lng: number, digits = 5): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(digits)}° ${ns}, ${Math.abs(lng).toFixed(digits)}° ${ew}`;
}

export function formatLat(lat: number): string {
  return `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`;
}

export function formatLng(lng: number): string {
  return `${Math.abs(lng).toFixed(2)}°${lng >= 0 ? 'E' : 'W'}`;
}

export function formatBBox(bbox: BBox): string {
  return `${formatLat(bbox.s)}–${formatLat(bbox.n)} · ${formatLng(bbox.w)}–${formatLng(bbox.e)}`;
}

export function bboxArea(bbox: BBox): number {
  return Math.max(0, bbox.e - bbox.w) * Math.max(0, bbox.n - bbox.s);
}

export function boundsToBBox(bounds: {
  getWest(): number;
  getSouth(): number;
  getEast(): number;
  getNorth(): number;
}): BBox {
  return {
    w: bounds.getWest(),
    s: bounds.getSouth(),
    e: bounds.getEast(),
    n: bounds.getNorth(),
  };
}

export function sameBBox(a: BBox | null, b: BBox | null): boolean {
  if (!a || !b) return false;
  const tolerance = 0.00002;
  return (
    Math.abs(a.w - b.w) < tolerance &&
    Math.abs(a.s - b.s) < tolerance &&
    Math.abs(a.e - b.e) < tolerance &&
    Math.abs(a.n - b.n) < tolerance
  );
}

export function distanceMiles(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 3958.7613 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatElevation(feet: number): string {
  return `${Math.round(feet).toLocaleString('en-US')} ft`;
}

export function formatMiles(miles: number): string {
  if (miles < 0.1) return '<0.1 mi';
  if (miles < 10) return `${miles.toFixed(1)} mi`;
  return `${Math.round(miles).toLocaleString('en-US')} mi`;
}

export function directionsUrl(site: Pick<Site, 'lat' | 'lng'>): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${site.lat},${site.lng}`;
}

export function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function sourceLabel(source: SiteSource): string {
  if (source.id === 'osm') return `OpenStreetMap ${source.recordId}`;
  if (source.id === 'usfs') return `USDA Forest Service site ${source.recordId}`;
  if (source.id === 'blm') return `BLM facility ${source.recordId}`;
  if (source.id === 'az') return `Arizona Parks & Trails site ${source.recordId}`;
  if (source.id === 'aa') return `American Adventurer camp ${source.recordId}`;
  return `Recreation.gov facility ${source.recordId}`;
}

export function formatFetchedDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'an unknown date';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function countLabel(count: number, singular: string, plural = `${singular}s`): string {
  return `${count.toLocaleString('en-US')} ${count === 1 ? singular : plural}`;
}
