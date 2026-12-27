import type { BBox, GeocodeResult, SitesResponse } from '../types';

export class AreaTooLargeError extends Error {
  constructor() {
    super('This map view is too large. Zoom in to load campsites.');
    this.name = 'AreaTooLargeError';
  }
}

async function readError(response: Response, fallback: string): Promise<{ message: string; code?: string }> {
  try {
    const data = (await response.json()) as { error?: string; code?: string };
    return { message: data.error || fallback, code: data.code };
  } catch {
    return { message: fallback };
  }
}

export async function fetchSites(bbox: BBox, signal?: AbortSignal): Promise<SitesResponse> {
  const params = new URLSearchParams({
    bbox: [bbox.w, bbox.s, bbox.e, bbox.n].map((value) => value.toFixed(6)).join(','),
  });
  let response: Response;
  try {
    response = await fetch(`/api/sites?${params.toString()}`, { signal, headers: { Accept: 'application/json' } });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('You are offline. Campsites need a connection to load. Your saved sites still work.');
    }
    throw new Error(
      'Campsites could not load. You may be offline, or the connection failed. Connect to the internet, then try again. Your saved sites still work.',
    );
  }
  if (!response.ok) {
    const info = await readError(response, 'Could not load campsites. Try again.');
    if (info.code === 'AREA_TOO_LARGE' || response.status === 400) throw new AreaTooLargeError();
    throw new Error(info.message);
  }
  const data = (await response.json()) as SitesResponse;
  if (!data || !Array.isArray(data.sites) || !Array.isArray(data.sources)) {
    throw new Error('The campsite service sent an unexpected response.');
  }
  return data;
}

export async function fetchGeocode(query: string, signal?: AbortSignal): Promise<GeocodeResult[]> {
  const params = new URLSearchParams({ q: query });
  let response: Response;
  try {
    response = await fetch(`/api/geocode?${params.toString()}`, {
      signal,
      headers: { Accept: 'application/json' },
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('You are offline. Place search needs a connection. Enter coordinates instead.');
    }
    throw new Error('Place search could not connect. You may be offline. Enter coordinates instead, or try again.');
  }
  if (!response.ok) {
    const info = await readError(response, 'Place search is unavailable right now.');
    throw new Error(info.message);
  }
  const data = (await response.json()) as { results?: GeocodeResult[] };
  return Array.isArray(data.results) ? data.results : [];
}
