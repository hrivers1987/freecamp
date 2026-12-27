import type { GeocodeResult } from '../types';

export interface ParsedCoordinates {
  lat: number;
  lng: number;
}

/**
 * Accepts "38.5736, -109.5462", "38.5736 -109.5462", "38.5736N 109.5462W",
 * and optional degree signs. It does not guess place names.
 */
export function parseCoordinates(input: string): ParsedCoordinates | null {
  const text = input.trim();
  if (!text) return null;
  const pattern =
    /^\s*(-?\d{1,2}(?:\.\d+)?)\s*°?\s*([NS])?\s*(?:,|\s)\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])?\s*$/i;
  const match = text.match(pattern);
  if (!match) return null;
  let lat = Number(match[1]);
  let lng = Number(match[3]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const latHemisphere = match[2]?.toUpperCase();
  const lngHemisphere = match[4]?.toUpperCase();
  if (latHemisphere === 'S') lat = -Math.abs(lat);
  if (latHemisphere === 'N') lat = Math.abs(lat);
  if (lngHemisphere === 'W') lng = -Math.abs(lng);
  if (lngHemisphere === 'E') lng = Math.abs(lng);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

export function isInUnitedStates(lat: number, lng: number): boolean {
  const inLower48 = lat >= 24 && lat <= 50.5 && lng >= -125.5 && lng <= -66.5;
  const inAlaska = lat >= 50.5 && lat <= 72.5 && ((lng >= -180 && lng <= -128) || (lng >= 170 && lng <= 180));
  const inHawaii = lat >= 18 && lat <= 23.5 && lng >= -161.5 && lng <= -154;
  const inPuertoRico = lat >= 17.5 && lat <= 18.7 && lng >= -67.9 && lng <= -65.1;
  return inLower48 || inAlaska || inHawaii || inPuertoRico;
}

export function zoomForPlace(result: GeocodeResult): number {
  const addresstype = (result.addresstype || result.type || '').toLowerCase();
  if (addresstype === 'country') return 8;
  if (addresstype === 'state' || addresstype === 'territory') return 8;
  if (
    addresstype === 'national_park' ||
    addresstype === 'protected_area' ||
    addresstype === 'forest' ||
    /national forest|national park|national recreation|wilderness|public lands?/i.test(result.name)
  ) {
    return 9;
  }
  if (result.bbox) {
    const width = Math.abs(result.bbox[2] - result.bbox[0]);
    const height = Math.abs(result.bbox[3] - result.bbox[1]);
    if (width * height > 40) return 8;
    if (width * height > 6) return 9;
  }
  return 10;
}
