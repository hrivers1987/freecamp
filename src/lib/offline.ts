import type { BBox, MapLayer, Site } from '../types';
import { MAP_LAYERS, tileUrl } from './mapLayers';
import { normalizeSite } from './storage';

export const TILE_CACHE = 'freecamp-tiles-v1';
export const PACKS_KEY = 'freecamp.offline.packs.v1';
export const OFFLINE_SITES_KEY = 'freecamp.offline.sites.v1';

/** Rough size per map tile in bytes, used for the download estimate. */
export const TILE_BYTES_ESTIMATE = 22000;
/** Keep each download small enough for a phone and for polite use of free tile servers. */
export const MAX_PACK_TILES = 300;

export interface OfflinePack {
  id: string;
  name: string;
  layer: MapLayer;
  bbox: [number, number, number, number];
  minZoom: number;
  maxZoom: number;
  tileUrls: string[];
  siteCount?: number;
  createdAt: string;
}

export interface OfflineSites {
  packId: string;
  bbox: [number, number, number, number];
  sites: Site[];
  savedAt: string;
}

export interface OfflinePlan {
  tileUrls: string[];
  minZoom: number;
  maxZoom: number;
  tooMany: boolean;
}

function lonToTile(lon: number, z: number): number {
  return Math.floor(((lon + 180) / 360) * 2 ** z);
}

function latToTile(lat: number, z: number): number {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z);
}

function clampTile(value: number, z: number): number {
  return Math.min(Math.max(value, 0), 2 ** z - 1);
}

function urlsForZoom(bbox: BBox, template: string, z: number): string[] {
  const xMin = clampTile(lonToTile(bbox.w, z), z);
  const xMax = clampTile(lonToTile(bbox.e, z), z);
  const yMin = clampTile(latToTile(bbox.n, z), z);
  const yMax = clampTile(latToTile(bbox.s, z), z);
  const urls: string[] = [];
  for (let x = xMin; x <= xMax; x += 1) {
    for (let y = yMin; y <= yMax; y += 1) {
      urls.push(tileUrl(template, z, x, y));
    }
  }
  return urls;
}

/**
 * Plan a pack for the map view. Starts at the current zoom and adds up to three closer
 * zooms, while the tile count stays under MAX_PACK_TILES.
 */
export function planOfflinePack(bbox: BBox, layer: MapLayer, startZoom: number): OfflinePlan {
  const config = MAP_LAYERS[layer];
  const firstZoom = Math.min(Math.max(Math.round(startZoom), 6), config.maxZoom);
  const templates = [config.url, ...(config.labelsUrls || [])];
  const tileUrls: string[] = [];
  let maxZoom = firstZoom;

  for (let z = firstZoom; z <= Math.min(firstZoom + 3, config.maxZoom); z += 1) {
    const zoomUrls: string[] = [];
    for (const template of templates) zoomUrls.push(...urlsForZoom(bbox, template, z));
    if (tileUrls.length + zoomUrls.length > MAX_PACK_TILES) break;
    tileUrls.push(...zoomUrls);
    maxZoom = z;
  }

  return {
    tileUrls,
    minZoom: firstZoom,
    maxZoom,
    tooMany: tileUrls.length === 0,
  };
}

export function estimatePackMegabytes(tileCount: number): number {
  return Math.max(0.1, (tileCount * TILE_BYTES_ESTIMATE) / (1024 * 1024));
}

/** Download tiles into Cache Storage. Opaque (no-cors) responses are fine for map images. */
export async function downloadPackTiles(
  urls: string[],
  onProgress: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<{ stored: number; failed: number }> {
  const cache = await caches.open(TILE_CACHE);
  let stored = 0;
  let failed = 0;
  let next = 0;
  // A CORS fetch gives a normal response, which the browser stores at its real size.
  // Opaque (no-cors) responses are padded heavily against the storage quota, so use them only as a backup.
  const storeTile = async (url: string, mode: 'cors' | 'no-cors'): Promise<boolean> => {
    const response = await fetch(url, { mode, cache: 'no-store', signal });
    if (mode === 'cors' && !response.ok) throw new Error(`HTTP ${response.status}`);
    await cache.put(url, response);
    return true;
  };
  const attemptsFor = async (url: string): Promise<boolean> => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (signal?.aborted) return false;
      try {
        return await storeTile(url, 'cors');
      } catch {
        if (signal?.aborted) return false;
        try {
          return await storeTile(url, 'no-cors');
        } catch {
          if (signal?.aborted) return false;
          // Busy tile servers sometimes drop a request. Wait a moment and try again.
          await new Promise((resolve) => setTimeout(resolve, 400 + attempt * 700));
        }
      }
    }
    return false;
  };
  const worker = async () => {
    while (next < urls.length) {
      if (signal?.aborted) return;
      const url = urls[next];
      next += 1;
      if (await attemptsFor(url)) stored += 1;
      else failed += 1;
      onProgress(stored + failed, urls.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, urls.length) }, () => worker()));
  return { stored, failed };
}

export function loadPacks(): OfflinePack[] {
  try {
    const raw = window.localStorage.getItem(PACKS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (pack): pack is OfflinePack =>
        Boolean(pack) &&
        typeof (pack as OfflinePack).id === 'string' &&
        Array.isArray((pack as OfflinePack).tileUrls),
    );
  } catch {
    return [];
  }
}

export function savePacks(packs: OfflinePack[]): void {
  try {
    window.localStorage.setItem(PACKS_KEY, JSON.stringify(packs));
  } catch {
    // Ignore storage errors. The tiles stay in the cache either way.
  }
}

export async function deleteOrphanTiles(urls: string[], keepUrls: Set<string> = new Set()): Promise<void> {
  try {
    const cache = await caches.open(TILE_CACHE);
    // Tiles can be shared by overlapping offline maps. Keep any tile another pack still needs.
    const toDelete = urls.filter((url) => !keepUrls.has(url));
    await Promise.all(toDelete.map((url) => cache.delete(url, { ignoreVary: true })));
  } catch {
    // Nothing to remove.
  }
}

export async function deletePackTiles(pack: OfflinePack, keepUrls: Set<string> = new Set()): Promise<void> {
  await deleteOrphanTiles(pack.tileUrls, keepUrls);
}

interface StoredOfflineSites {
  packId?: string;
  bbox: [number, number, number, number];
  sites: Site[];
  savedAt: string;
}

function sameBBox(a: [number, number, number, number], b: [number, number, number, number]): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
}

function readOfflineSnapshots(): StoredOfflineSites[] {
  try {
    const raw = window.localStorage.getItem(OFFLINE_SITES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    // Older builds stored one snapshot object. Keep it working and move to one entry per pack.
    const list = Array.isArray(parsed) ? parsed : parsed && typeof parsed === 'object' ? [parsed] : [];
    const snapshots: StoredOfflineSites[] = [];
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Partial<StoredOfflineSites>;
      if (!Array.isArray(entry.sites)) continue;
      const bbox = entry.bbox;
      if (
        !Array.isArray(bbox) ||
        bbox.length !== 4 ||
        bbox.some((value) => typeof value !== 'number' || !Number.isFinite(value))
      ) {
        continue;
      }
      const sites = entry.sites
        .map(normalizeSite)
        .filter((site): site is Site => site !== null)
        .filter((site) => site.custom === true || site.feeStatus === 'free');
      if (sites.length === 0) continue;
      snapshots.push({
        packId: typeof entry.packId === 'string' ? entry.packId : '',
        bbox: bbox as [number, number, number, number],
        sites,
        savedAt: typeof entry.savedAt === 'string' ? entry.savedAt : '',
      });
    }
    return snapshots;
  } catch {
    return [];
  }
}

function writeOfflineSnapshots(snapshots: StoredOfflineSites[]): void {
  try {
    window.localStorage.setItem(OFFLINE_SITES_KEY, JSON.stringify(snapshots));
  } catch {
    // The tile download still works if the list cannot be stored.
  }
}

export function saveOfflineSites(
  sites: Site[],
  bbox: [number, number, number, number],
  packId: string,
): void {
  const snapshots = readOfflineSnapshots().filter(
    (item) => item.packId !== packId && !(item.packId === '' && sameBBox(item.bbox, bbox)),
  );
  snapshots.unshift({ packId, bbox, sites, savedAt: new Date().toISOString() });
  writeOfflineSnapshots(snapshots);
}

export function removeOfflineSites(packId: string, bbox?: [number, number, number, number]): void {
  const snapshots = readOfflineSnapshots().filter(
    (item) =>
      item.packId !== packId &&
      !(item.packId === '' && bbox && sameBBox(item.bbox, bbox)),
  );
  writeOfflineSnapshots(snapshots);
}

export function clearOfflineSites(): void {
  try {
    window.localStorage.removeItem(OFFLINE_SITES_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function loadOfflineSites(): OfflineSites[] {
  return readOfflineSnapshots().map((item) => ({
    ...item,
    packId: item.packId || '',
  }));
}

export async function countCachedTiles(): Promise<number> {
  try {
    if (!('caches' in window)) return 0;
    const cache = await caches.open(TILE_CACHE);
    return (await cache.keys()).length;
  } catch {
    return 0;
  }
}

export function formatPackDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
