export type LandType = 'blm' | 'national_forest' | 'other_public' | 'unknown';
export type CampType = 'dispersed' | 'primitive' | 'campground' | 'other';
export type SourceId = 'osm' | 'usfs' | 'blm' | 'fed' | 'az' | 'aa';
export type LandFilter = 'all' | LandType;
export type CampFilter = 'all' | CampType;
export type PanelTab = 'explore' | 'saved' | 'pins' | 'rules';
export type MapLayer = 'map' | 'satellite' | 'terrain';
export type SortBy = 'nearest' | 'name';
export type LoadStatus = 'loading' | 'ready' | 'error' | 'needs-zoom';

export interface SiteSource {
  id: SourceId;
  name: string;
  recordId: string;
  url: string;
  datasetUrl: string;
}

export interface Site {
  id: string;
  name: string;
  lat: number;
  lng: number;
  elevationFt?: number;
  landType: LandType;
  landLabel: string;
  agency: string;
  campType: CampType;
  campLabel: string;
  feeStatus: 'free' | 'not_listed';
  feeText: string;
  description: string;
  accessNotes: string[];
  amenities: string[];
  restrictions: string[];
  officialUrl: string;
  websiteUrl: string;
  sources: SiteSource[];
  fetchedAt: string;
  custom?: boolean;
}

export interface BBox {
  w: number;
  s: number;
  e: number;
  n: number;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface SourceStatus {
  id: SourceId;
  name: string;
  ok: boolean;
  rawCount: number;
  keptCount: number;
  error?: string;
}

export interface SitesResponse {
  sites: Site[];
  sources: SourceStatus[];
  bbox: [number, number, number, number];
  fetchedAt: string;
}

export interface GeocodeResult {
  id: string;
  name: string;
  displayName: string;
  lat: number;
  lon: number;
  type: string;
  addresstype: string;
  category: string;
  bbox: [number, number, number, number] | null;
}
