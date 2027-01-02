import type { BBox } from '../types';
import { STATE_RULE_BY_CODE, type StateRule } from '../data/stateRules';

type Point = [number, number];

interface RawGeometry {
  type: 'Polygon' | 'MultiPolygon';
  coordinates: Point[][] | Point[][][];
}

interface RawFeature {
  type: 'Feature';
  properties: { code: string; name: string };
  geometry: RawGeometry;
}

interface StateBox {
  w: number;
  s: number;
  e: number;
  n: number;
}

interface StateShape {
  code: string;
  name: string;
  /** One box per state, or two for Alaska (it crosses the antimeridian). */
  boxes: StateBox[];
  /** Each ring is a closed list of [lng, lat] pairs. The first ring is the outer ring. */
  polygons: Point[][][];
}

export interface StateHit {
  code: string;
  name: string;
  rule: StateRule;
}

function boxFor(points: Point[]): StateBox {
  let w = Infinity;
  let s = Infinity;
  let e = -Infinity;
  let n = -Infinity;
  for (const [lng, lat] of points) {
    if (lng < w) w = lng;
    if (lng > e) e = lng;
    if (lat < s) s = lat;
    if (lat > n) n = lat;
  }
  return { w, s, e, n };
}

function buildShapes(features: RawFeature[]): StateShape[] {
  return features
    .filter((feature) => feature.properties?.code in STATE_RULE_BY_CODE)
    .map((feature) => {
      const { code, name } = feature.properties;
      const polygons: Point[][][] =
        feature.geometry.type === 'Polygon'
          ? [feature.geometry.coordinates as Point[][]]
          : (feature.geometry.coordinates as Point[][][]);
      const points: Point[] = [];
      for (const polygon of polygons) {
        for (const ring of polygon) {
          for (const point of ring) points.push(point);
        }
      }
      const overall = boxFor(points);
      // Alaska includes islands on both sides of the antimeridian. Keep separate
      // longitude boxes for the east and west sides so it does not match every view.
      const boxes =
        overall.e - overall.w > 180
          ? [boxFor(points.filter(([lng]) => lng < 0)), boxFor(points.filter(([lng]) => lng >= 0))]
          : [overall];
      return { code, name, boxes, polygons };
    });
}

let stateShapes: StateShape[] | null = null;
let stateLoader: Promise<void> | null = null;

/** Load the state boundary data on demand. Call this before a lookup. */
export function loadStates(): Promise<void> {
  if (!stateLoader) {
    stateLoader = import('../data/us-states.json').then((mod) => {
      const geo = (mod.default ?? mod) as unknown as { features: RawFeature[] };
      stateShapes = buildShapes(geo.features);
    });
  }
  return stateLoader;
}

export function statesAreLoaded(): boolean {
  return stateShapes !== null;
}

function pointInRing(lng: number, lat: number, ring: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const crosses = yi > lat !== yj > lat;
    if (crosses && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function pointInPolygon(lng: number, lat: number, rings: Point[][]): boolean {
  if (!rings.length || !pointInRing(lng, lat, rings[0])) return false;
  for (let i = 1; i < rings.length; i += 1) {
    if (pointInRing(lng, lat, rings[i])) return false;
  }
  return true;
}

function makeHit(shape: StateShape): StateHit | null {
  const rule = STATE_RULE_BY_CODE[shape.code];
  return rule ? { code: shape.code, name: shape.name, rule } : null;
}

/** Find the state that contains a coordinate, using Census state boundary data. */
export function findStateForPoint(lat: number, lng: number): StateHit | null {
  if (!stateShapes) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null;
  }
  for (const shape of stateShapes) {
    const inBox = shape.boxes.some((box) => lng >= box.w && lng <= box.e && lat >= box.s && lat <= box.n);
    if (!inBox) continue;
    if (shape.polygons.some((polygon) => pointInPolygon(lng, lat, polygon))) return makeHit(shape);
  }
  return null;
}

/** States whose outlines are in or near a map view. The state at the center comes first. */
export function statesInView(bbox: BBox, limit = 4): StateHit[] {
  if (!stateShapes) return [];
  const center = findStateForPoint((bbox.s + bbox.n) / 2, (bbox.w + bbox.e) / 2);
  const candidates: { hit: StateHit; score: number }[] = [];

  for (const shape of stateShapes) {
    let overlap = 0;
    for (const box of shape.boxes) {
      const w = Math.max(box.w, bbox.w);
      const e = Math.min(box.e, bbox.e);
      const s = Math.max(box.s, bbox.s);
      const n = Math.min(box.n, bbox.n);
      if (e > w && n > s) overlap += (e - w) * (n - s);
    }
    if (overlap <= 0) continue;
    const hit = makeHit(shape);
    if (!hit) continue;
    candidates.push({ hit, score: center?.code === hit.code ? Number.POSITIVE_INFINITY : overlap });
  }

  candidates.sort((a, b) => b.score - a.score || a.hit.name.localeCompare(b.hit.name));

  const seen = new Set<string>();
  const ordered: StateHit[] = [];
  if (center) {
    ordered.push(center);
    seen.add(center.code);
  }
  for (const candidate of candidates) {
    if (seen.has(candidate.hit.code)) continue;
    ordered.push(candidate.hit);
    seen.add(candidate.hit.code);
    if (ordered.length >= limit) break;
  }
  return ordered;
}
